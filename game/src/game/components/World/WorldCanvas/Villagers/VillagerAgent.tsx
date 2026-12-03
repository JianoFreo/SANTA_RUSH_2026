// One villager. Wanderers follow a route computed from the shared server clock
// (utils/villagerSchedule), so every player sees them in the same place. Writes its
// position into runtime.villagers so the player controller and the minimap can find it
// without React re-renders.
import { useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { Runtime } from "../../../../../interface/Game";
import type { Villager } from "../../../../../interface/World";
import type { ColliderGrid } from "../../../../../utils/collision";
import { groundAt } from "../../../../../utils/terrain";
import { makeSchedule } from "../../../../../utils/villagerSchedule";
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

  const radius = BODY_RADIUS[villager.kind];
  const speed = WALK_SPEED[villager.kind];
  const skater = villager.villager_id === "V-SLEET";
  const wanders = speed > 0 && villager.wander_radius > 0 && !station;
  // the route is a function of the shared server clock: same spot on every client
  const schedule = useMemo(
    () => (wanders ? makeSchedule({ villager, index, grid, radius, speed: skater ? speed * 1.8 : speed, skater }) : null),
    [wanders, villager, index, grid, radius, speed, skater],
  );

  const brain = useRef({
    x: villager.home.x,
    z: villager.home.z,
    heading: station ? Math.atan2(station.x - villager.home.x, station.z - villager.home.z) : rand() * Math.PI * 2,
    placed: false,
  });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = Date.now() / 1000 + runtime.current.serverOffset;
    const b = brain.current;
    let p: { x: number; z: number } = runtime.current.player;
    // another Santa is chatting with this villager: it stops and faces them on every screen
    let chatting = talking;
    if (!chatting) {
      for (const r of runtime.current.remotes.values()) {
        if (r.talk === villager.villager_id && r.scene === "village") {
          chatting = true;
          p = r.current;
          break;
        }
      }
    }
    const me = runtime.current.player;
    const dPlayer = Math.hypot(me.x - b.x, me.z - b.z);
    const m = motion.current;
    let moveSpeed = 0;
    let desiredHeading = b.heading;
    m.working = false;

    if (schedule) {
      const pose = schedule(t);
      if (chatting) {
        // hold still for the chat; afterwards it walks back onto its route
      } else {
        const dx = pose.x - b.x;
        const dz = pose.z - b.z;
        const gap = Math.hypot(dx, dz);
        if (!b.placed || gap > 8) {
          // first frame, or the tab slept: jump straight to where everyone else sees it
          b.x = pose.x;
          b.z = pose.z;
          b.placed = true;
        } else if (gap > 0.01) {
          // catch up (after a chat, or clock corrections) a bit faster than walking pace
          const step = Math.min(gap, Math.max(pose.moving ? speed : 0, gap * 2) * 1.5 * dt);
          b.x += (dx / gap) * step;
          b.z += (dz / gap) * step;
          if (gap > 0.3) desiredHeading = Math.atan2(dx, dz);
        }
        if (pose.moving || gap > 0.3) moveSpeed = skater ? speed * 1.8 : speed;
        if (pose.moving) desiredHeading = pose.heading ?? desiredHeading;
        else if (pose.heading !== null && gap <= 0.3) desiredHeading = pose.heading;
      }
    }

    // standing still near Santa (or talking): turn to face him. Only the heading is
    // local; the position always follows the shared schedule.
    if (chatting || (dPlayer < GREET_RADIUS && moveSpeed === 0)) {
      desiredHeading = Math.atan2(p.x - b.x, p.z - b.z);
    } else if (station) {
      desiredHeading = Math.atan2(station.x - b.x, station.z - b.z);
      // work in 5 s bursts with a 2 s break, staggered per elf (shared clock)
      m.working = (t + index * 1.7) % 7 < 5;
    }

    b.heading = angleLerp(b.heading, desiredHeading, Math.min(1, dt * 6));
    m.speed = moveSpeed;
    m.talking = chatting;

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
