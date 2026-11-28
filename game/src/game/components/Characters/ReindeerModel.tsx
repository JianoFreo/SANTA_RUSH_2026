import { Suspense } from "react";
import GltfCharacter from "./models/GltfCharacter";
import { useModelPresent } from "./models/availability";
import { useMemo, useRef } from "react";
import { useMotion } from "./motion";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { MotionRef } from "./motion";
import Sculpt from "./sculpt/Sculpt";
import Eyes from "./Eyes";

interface Props {
  motion?: MotionRef;
  color?: string;
  resting?: boolean;
  harness?: boolean;
  /** Legs gallop in the air (sleigh team). */
  flying?: boolean;
  seed?: number;
}

/** Knee pivots for the four lower legs: [x, z]. */
const LEGS: Array<[number, number]> = [
  [-0.22, 0.48],
  [0.22, 0.48],
  [-0.22, -0.48],
  [0.22, -0.48],
];

/** Uses public/models/reindeer.glb when present, else the sculpt. */
export default function ReindeerModel(props: Props) {
  const real = useModelPresent("reindeer");
  const own = useMotion();
  const fallback = <SculptedReindeer {...props} />;
  if (!real) return fallback;
  // the sleigh team "walks" in the air; resting deer simply stand still in the stable
  own.current.speed = props.flying ? 4 : 0;
  return (
    <Suspense fallback={fallback}>
      <GltfCharacter slot="reindeer" motion={props.motion ?? own} seed={props.seed} />
    </Suspense>
  );
}

function SculptedReindeer({ motion, color = "#8b5a3c", resting = false, harness = false, flying = false, seed = 0 }: Props) {
  const root = useRef<Group>(null);
  const legs = useRef<Array<Group | null>>([]);
  const head = useRef<Group>(null);
  const tint = useMemo(() => ({ hair: color }), [color]);

  useFrame((state) => {
    const t = state.clock.elapsedTime + seed;
    const speed = flying ? 6 : (motion?.current.speed ?? 0);
    const sw = Math.min(1, speed / 2);
    legs.current.forEach((leg, i) => {
      if (!leg) return;
      if (resting) {
        leg.rotation.x = i < 2 ? -1.45 : 1.45;
        return;
      }
      const pair = i === 0 || i === 3 ? 0 : Math.PI;
      leg.rotation.x = Math.sin(t * (flying ? 8 : 9) + pair) * (flying ? 0.8 : 0.55) * sw;
    });
    if (root.current) root.current.position.y = resting ? -0.6 : Math.abs(Math.sin(t * 9)) * 0.04 * sw;
    if (head.current) {
      const talking = motion?.current.talking ?? false;
      head.current.rotation.x = resting ? 0.35 + Math.sin(t * 0.8) * 0.05 : talking ? Math.sin(t * 5) * 0.12 : Math.sin(t * 0.9) * 0.06;
    }
  });

  return (
    <group ref={root}>
      <Sculpt id="reindeerBody" tint={tint} />
      {harness && <Sculpt id="reindeerHarness" />}
      {LEGS.map(([x, z], i) => (
        <group key={i} ref={(el) => void (legs.current[i] = el)} position={[x, 0.82, z]}>
          <Sculpt id="reindeerLeg" tint={tint} scale={x < 0 ? [-1, 1, 1] : 1} />
        </group>
      ))}
      <group ref={head} position={[0, 1.75, 0.85]}>
        <Sculpt id="reindeerHead" tint={tint} />
        <Eyes spread={0.24} size={0.035} position={[0, 0.06, 0.13]} iris="#3a2414" lid={color} />
      </group>
    </group>
  );
}
