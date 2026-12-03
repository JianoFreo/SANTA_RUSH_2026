// Gifts dropped from the sleigh fall with its momentum and gravity. One that falls
// into an open chimney is a delivery; one that hits a roof or the street is a miss
// (no gift is lost on a miss). The sight ring shows where a gift dropped right now
// would land, and turns green when that's a chimney.
import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshBasicMaterial, RingGeometry, type Group, type Mesh } from "three";
import type { GiftDrop, Runtime } from "../../../../interface/Game";
import type { CityHouse } from "../../../../interface/World";
import type { CityIndex } from "../../../../utils/city";
import { GiftBox } from "../../World/WorldCanvas/Landmarks/Toys";

const GRAVITY = 9.8;
const POOL = 6;
/** Gifts other Santas dropped (shown falling, scored on their side). */
const REMOTE_POOL = 12;
const NONE = new Set<string>();

/** The sleigh's velocity right now (what a dropped gift inherits). */
export function sleighVelocity(rt: Runtime) {
  const f = rt.flight;
  const horiz = Math.cos(f.pitch) * f.speed;
  return { vx: Math.sin(f.heading) * horiz, vy: f.vy, vz: Math.cos(f.heading) * horiz };
}

interface Props {
  runtime: RefObject<Runtime>;
  index: CityIndex;
  delivered: Set<string>;
  /** Show the aiming ring (delivery nights, in the air). */
  sight: boolean;
  onHit: (house: CityHouse, point: { x: number; y: number; z: number }) => void;
  onMiss: () => void;
}

export default function GiftDrops({ runtime, index, delivered, sight, onHit, onMiss }: Props) {
  const gifts = useRef<Array<Group | null>>([]);
  const others = useRef<Array<Group | null>>([]);
  const ring = useRef<Mesh>(null);
  const ringMat = useMemo(() => new MeshBasicMaterial({ color: "#ffd24d", transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }), []);
  const ringGeo = useMemo(() => {
    const g = new RingGeometry(1.4, 1.9, 40);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const rt = runtime.current;

    // ---------------------------------------------------------- falling gifts
    const alive: GiftDrop[] = [];
    for (const d of rt.drops) {
      d.vy -= GRAVITY * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      const house = index.chimneyCatch(d.x, d.y, d.z, delivered);
      if (house) {
        onHit(house, { x: house.chimney.x, y: house.chimney.top + 0.5, z: house.chimney.z });
        continue;
      }
      if (d.y <= index.floorAt(d.x, d.z)) {
        onMiss();
        continue;
      }
      alive.push(d);
    }
    rt.drops = alive;
    gifts.current.forEach((g, i) => {
      if (!g) return;
      const d = alive[i];
      g.visible = !!d;
      if (d) {
        g.position.set(d.x, d.y, d.z);
        g.rotation.set(state.clock.elapsedTime * 3 + i, state.clock.elapsedTime * 2, 0);
      }
    });

    // ------------------------------------- other Santas' gifts (just for show)
    const theirs: GiftDrop[] = [];
    for (const d of rt.remoteDrops) {
      d.vy -= GRAVITY * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      if (index.chimneyCatch(d.x, d.y, d.z, NONE) || d.y <= index.floorAt(d.x, d.z)) continue;
      theirs.push(d);
    }
    rt.remoteDrops = theirs;
    others.current.forEach((g, i) => {
      if (!g) return;
      const d = theirs[i];
      g.visible = !!d;
      if (d) {
        g.position.set(d.x, d.y, d.z);
        g.rotation.set(state.clock.elapsedTime * 3 + i, state.clock.elapsedTime * 2, 0);
      }
    });

    // ------------------------------------------------------------ aiming sight
    const r = ring.current;
    if (!r) return;
    if (!sight || rt.flight.onGround) {
      r.visible = false;
      return;
    }
    const f = rt.flight;
    let { vx, vy, vz } = sleighVelocity(rt);
    let x = f.x;
    let y = f.y - 1;
    let z = f.z;
    let hit = false;
    let landed = false;
    for (let step = 0; step < 200; step++) {
      vy -= GRAVITY * 0.04;
      x += vx * 0.04;
      y += vy * 0.04;
      z += vz * 0.04;
      if (index.chimneyCatch(x, y, z, delivered)) {
        hit = true;
        landed = true;
        break;
      }
      const floor = index.floorAt(x, z);
      if (y <= floor) {
        y = floor;
        landed = true;
        break;
      }
    }
    r.visible = landed;
    r.position.set(x, y + 0.15, z);
    ringMat.color.set(hit ? "#5fd39a" : "#ffd24d");
    r.scale.setScalar(hit ? 1.25 : 1);
  });

  return (
    <group>
      {Array.from({ length: POOL }, (_, i) => (
        <group key={i} ref={(el) => void (gifts.current[i] = el)} visible={false}>
          <GiftBox scale={1.6} color={["#c23b67", "#3c7fd8", "#3cb878"][i % 3]} position={[0, -0.32, 0]} />
        </group>
      ))}
      {Array.from({ length: REMOTE_POOL }, (_, i) => (
        <group key={`r${i}`} ref={(el) => void (others.current[i] = el)} visible={false}>
          <GiftBox scale={1.6} color={["#d98c2b", "#8a5cd1", "#2bb3b8"][i % 3]} position={[0, -0.32, 0]} />
        </group>
      ))}
      <mesh ref={ring} geometry={ringGeo} material={ringMat} visible={false} />
    </group>
  );
}
