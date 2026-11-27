// One villager: a small state machine (work / wander / idle / greet) on top of the
// shared collision grid. Writes its position into runtime.villagers so the player
// controller and the minimap can find it without React re-renders.
import { useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { Runtime } from "../../../../../interface/Game";
import type { Villager } from "../../../../../interface/World";
import { resolveCollisions, type ColliderGrid } from "../../../../../utils/collision";
import { groundAt, isOnIce, LAKE } from "../../../../../utils/terrain";
import { mulberry32 } from "../../../../../utils/random";
import type { QuestPhase } from "../../../../dialogue";
import ElfModel from "../../../Characters/ElfModel";
import ReindeerModel from "../../../Characters/ReindeerModel";
import SnowmanModel from "../../../Characters/SnowmanModel";
import MrsClausModel from "../../../Characters/MrsClausModel";
import { useMotion } from "../../../Characters/motion";
import QuestMarker from "./QuestMarker";
import NameTag from "./NameTag";

interface Props {
  villager: Villager;
  index: number;
  station: { x: number; z: number } | null;
  phase: QuestPhase;
  runtime: RefObject<Runtime>;
  grid: ColliderGrid;
  talking: boolean;
}

const GREET_RADIUS = 4.5;
const TAG_RADIUS = 14;

const BODY_RADIUS: Record<Villager["kind"], number> = { elf: 0.4, "mrs-claus": 0.55, reindeer: 0.8, snowman: 0.9 };
const WALK_SPEED: Record<Villager["kind"], number> = { elf: 1.7, "mrs-claus": 1.2, reindeer: 1.4, snowman: 0 };
const MODEL_HEIGHT: Record<Villager["kind"], number> = { elf: 1.9, "mrs-claus": 2.4, reindeer: 2.9, snowman: 3.6 };

function angleLerp(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export default function VillagerAgent({ villager, index, station, phase, runtime, grid, talking }: Props) {
  const group = useRef<Group>(null);
  const motion = useMotion();
  const rand = useMemo(() => mulberry32(index * 7919 + 13), [index]);
  const [showTag, setShowTag] = useState(false);

  const brain = useRef({
    x: villager.home.x,
    z: villager.home.z,
    heading: station ? Math.atan2(station.x - villager.home.x, station.z - villager.home.z) : rand() * Math.PI * 2,
    target: null as { x: number; z: number } | null,
    waitUntil: 1 + rand() * 3,
    lastProgress: 0,
    lastPos: { x: villager.home.x, z: villager.home.z },
  });

  const radius = BODY_RADIUS[villager.kind];
  const speed = WALK_SPEED[villager.kind];
  const skater = villager.villager_id === "V-SLEET";

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const b = brain.current;
    const p = runtime.current.player;
    const dPlayer = Math.hypot(p.x - b.x, p.z - b.z);
    const m = motion.current;
    let moveSpeed = 0;
    let desiredHeading = b.heading;

    if (talking || dPlayer < GREET_RADIUS) {
      // stop and look at Santa
      desiredHeading = Math.atan2(p.x - b.x, p.z - b.z);
      m.working = false;
    } else if (station) {
      desiredHeading = Math.atan2(station.x - b.x, station.z - b.z);
      // work in 5 s bursts with a 2 s break, staggered per elf
      m.working = (t + index * 1.7) % 7 < 5;
    } else if (speed > 0 && villager.wander_radius > 0) {
      m.working = false;
      if (!b.target && t > b.waitUntil) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * villager.wander_radius;
        b.target = { x: villager.home.x + Math.cos(a) * r, z: villager.home.z + Math.sin(a) * r };
        if (skater && !isOnIce(b.target.x, b.target.z)) {
          b.target = { x: LAKE.x + Math.cos(a) * r * 0.8, z: LAKE.z + Math.sin(a) * r * 0.8 };
        }
        b.lastProgress = t;
        b.lastPos = { x: b.x, z: b.z };
      }
      if (b.target) {
        const dx = b.target.x - b.x;
        const dz = b.target.z - b.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.4) {
          b.target = null;
          b.waitUntil = t + 2 + rand() * 4;
        } else {
          moveSpeed = skater ? speed * 1.8 : speed;
          desiredHeading = Math.atan2(dx, dz);
          const step = Math.min(d, moveSpeed * dt);
          b.x += (dx / d) * step;
          b.z += (dz / d) * step;
          // give up on targets we are stuck against
          if (t - b.lastProgress > 2.5) {
            if (Math.hypot(b.x - b.lastPos.x, b.z - b.lastPos.z) < 0.6) {
              b.target = null;
              b.waitUntil = t + 0.5;
            }
            b.lastProgress = t;
            b.lastPos = { x: b.x, z: b.z };
          }
        }
      }
    }

    // keep out of buildings, trees and Santa
    if (speed > 0) {
      resolveCollisions(b, radius, grid, [{ kind: "circle", x: p.x, z: p.z, r: 0.55 }]);
    }

    b.heading = angleLerp(b.heading, desiredHeading, Math.min(1, dt * 6));
    m.speed = moveSpeed;
    m.talking = talking;

    const y = groundAt(b.x, b.z);
    if (group.current) {
      group.current.position.set(b.x, y, b.z);
      group.current.rotation.y = b.heading;
      // far beyond the fog: skip drawing the sculpted model entirely
      group.current.visible = dPlayer < 95;
    }
    runtime.current.villagers.set(villager.villager_id, { x: b.x, z: b.z, heading: b.heading });

    const near = dPlayer < TAG_RADIUS;
    if (near !== showTag) setShowTag(near);
  });

  const model = (() => {
    switch (villager.kind) {
      case "reindeer":
        return <ReindeerModel motion={motion} color={villager.color} harness />;
      case "snowman":
        return <SnowmanModel motion={motion} />;
      case "mrs-claus":
        return <MrsClausModel motion={motion} color={villager.color} />;
      default:
        return (
          <ElfModel
            color={villager.color}
            motion={motion}
            seed={index * 1.37}
            look={(index % 3) as 0 | 1 | 2}
            build={index % 4 === 1 ? 1 : 0}
            height={0.9 + ((index * 13) % 5) * 0.045}
          />
        );
    }
  })();

  return (
    <group ref={group}>
      {model}
      <QuestMarker phase={phase} height={MODEL_HEIGHT[villager.kind]} />
      {showTag && <NameTag name={villager.name} title={villager.title} height={MODEL_HEIGHT[villager.kind] + 0.6} />}
    </group>
  );
}
