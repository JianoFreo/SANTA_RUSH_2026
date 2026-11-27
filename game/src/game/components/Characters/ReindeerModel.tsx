import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { GOLD, useMat, type MotionRef } from "./motion";

interface Props {
  motion?: MotionRef;
  color?: string;
  resting?: boolean;
  harness?: boolean;
  /** Legs gallop in the air (sleigh team). */
  flying?: boolean;
  seed?: number;
}

const LEGS: Array<[number, number]> = [
  [-0.22, 0.5],
  [0.22, 0.5],
  [-0.22, -0.5],
  [0.22, -0.5],
];

function Antler({ side, material }: { side: number; material: ReturnType<typeof useMat> }) {
  return (
    <group position={[side * 0.12, 0.2, -0.05]} rotation={[-0.3, 0, -side * 0.5]}>
      <mesh position={[0, 0.25, 0]} material={material}>
        <cylinderGeometry args={[0.025, 0.035, 0.5, 5]} />
      </mesh>
      <mesh position={[side * 0.08, 0.3, 0.06]} rotation={[0.6, 0, -side * 0.8]} material={material}>
        <cylinderGeometry args={[0.02, 0.025, 0.24, 5]} />
      </mesh>
      <mesh position={[0, 0.48, 0.05]} rotation={[0.7, 0, 0]} material={material}>
        <cylinderGeometry args={[0.018, 0.022, 0.2, 5]} />
      </mesh>
    </group>
  );
}

export default function ReindeerModel({ motion, color = "#8b5a3c", resting = false, harness = false, flying = false, seed = 0 }: Props) {
  const root = useRef<Group>(null);
  const legs = useRef<Array<Group | null>>([]);
  const head = useRef<Group>(null);

  const fur = useMat(color, { roughness: 0.9 });
  const belly = useMat("#d8c3a5", { roughness: 0.95 });
  const antler = useMat("#e3d3b5");
  const dark = useMat("#1a1412");
  const strap = useMat("#a8242c");
  const gold = useMat(GOLD, { roughness: 0.3 });

  useFrame((state) => {
    const t = state.clock.elapsedTime + seed;
    const speed = flying ? 6 : (motion?.current.speed ?? 0);
    const sw = Math.min(1, speed / 2);
    legs.current.forEach((leg, i) => {
      if (!leg) return;
      if (resting) {
        leg.rotation.x = i < 2 ? -1.4 : 1.4;
        return;
      }
      const pair = i === 0 || i === 3 ? 0 : Math.PI;
      leg.rotation.x = Math.sin(t * (flying ? 8 : 9) + pair) * (flying ? 0.8 : 0.6) * sw;
    });
    if (root.current) root.current.position.y = resting ? -0.55 : Math.abs(Math.sin(t * 9)) * 0.05 * sw;
    if (head.current) {
      const talking = motion?.current.talking ?? false;
      head.current.rotation.x = resting ? 0.35 + Math.sin(t * 0.8) * 0.05 : talking ? Math.sin(t * 5) * 0.12 : Math.sin(t * 0.9) * 0.06;
    }
  });

  return (
    <group ref={root}>
      {/* body */}
      <mesh position={[0, 1.05, 0]} rotation={[Math.PI / 2, 0, 0]} material={fur} castShadow>
        <capsuleGeometry args={[0.36, 0.85, 6, 12]} />
      </mesh>
      <mesh position={[0, 0.88, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.85, 1, 0.6]} material={belly}>
        <capsuleGeometry args={[0.3, 0.7, 6, 10]} />
      </mesh>
      <mesh position={[0, 1.2, -0.78]} material={belly}>
        <sphereGeometry args={[0.12, 8, 8]} />
      </mesh>

      {/* legs */}
      {LEGS.map(([x, z], i) => (
        <group key={i} ref={(el) => void (legs.current[i] = el)} position={[x, 0.85, z]}>
          <mesh position={[0, -0.38, 0]} material={fur} castShadow>
            <cylinderGeometry args={[0.07, 0.055, 0.75, 6]} />
          </mesh>
          <mesh position={[0, -0.78, 0.02]} material={dark}>
            <boxGeometry args={[0.11, 0.08, 0.14]} />
          </mesh>
        </group>
      ))}

      {/* neck + head */}
      <mesh position={[0, 1.42, 0.62]} rotation={[0.6, 0, 0]} material={fur} castShadow>
        <cylinderGeometry args={[0.15, 0.22, 0.65, 8]} />
      </mesh>
      <group ref={head} position={[0, 1.75, 0.85]}>
        <mesh material={fur} castShadow>
          <sphereGeometry args={[0.22, 12, 10]} />
        </mesh>
        <mesh position={[0, -0.06, 0.2]} rotation={[Math.PI / 2 - 0.2, 0, 0]} material={fur}>
          <cylinderGeometry args={[0.1, 0.15, 0.3, 8]} />
        </mesh>
        <mesh position={[0, -0.1, 0.36]} material={dark}>
          <sphereGeometry args={[0.065, 8, 8]} />
        </mesh>
        {[-0.11, 0.11].map((x) => (
          <mesh key={x} position={[x, 0.05, 0.16]} material={dark}>
            <sphereGeometry args={[0.03, 6, 6]} />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`ear${s}`} position={[s * 0.2, 0.08, -0.05]} rotation={[0, 0, -s * 1.1]} material={fur}>
            <coneGeometry args={[0.05, 0.18, 5]} />
          </mesh>
        ))}
        <Antler side={-1} material={antler} />
        <Antler side={1} material={antler} />
      </group>

      {harness && (
        <group>
          <mesh position={[0, 1.05, 0.25]} rotation={[Math.PI / 2, 0, 0]} material={strap}>
            <torusGeometry args={[0.37, 0.05, 6, 16]} />
          </mesh>
          <mesh position={[0, 1.42, 0.62]} rotation={[0.6 + Math.PI / 2, 0, 0]} material={strap}>
            <torusGeometry args={[0.19, 0.04, 6, 14]} />
          </mesh>
          {[-0.2, 0, 0.2].map((x) => (
            <mesh key={x} position={[x, 1.22, 0.78]} material={gold}>
              <sphereGeometry args={[0.05, 8, 8]} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}
