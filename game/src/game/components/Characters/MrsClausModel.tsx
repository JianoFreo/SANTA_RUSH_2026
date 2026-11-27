import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { SKIN, SNOW_WHITE, useMat, type MotionRef } from "./motion";

export default function MrsClausModel({ color, motion }: { color: string; motion: MotionRef }) {
  const body = useRef<Group>(null);
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const head = useRef<Group>(null);

  const dress = useMat(color);
  const white = useMat(SNOW_WHITE, { roughness: 0.95 });
  const skin = useMat(SKIN);
  const hair = useMat("#d9d9de", { roughness: 1 });
  const dark = useMat("#1a1a1a");
  const glass = useMat("#c9a84a", { roughness: 0.3 });
  const cheek = useMat("#ec9c90");

  useFrame((state) => {
    const m = motion.current;
    const t = state.clock.elapsedTime;
    const sw = Math.min(1, m.speed / 1.4);
    const phase = t * 7;
    if (armL.current) armL.current.rotation.x = -Math.sin(phase) * 0.4 * sw;
    if (armR.current) armR.current.rotation.x = Math.sin(phase) * 0.4 * sw + (m.talking ? -0.7 + Math.sin(t * 3) * 0.2 : 0);
    if (body.current) {
      body.current.position.y = Math.abs(Math.sin(phase)) * 0.03 * sw;
      body.current.rotation.z = Math.sin(phase) * 0.03 * sw;
    }
    if (head.current) head.current.rotation.x = m.talking ? Math.sin(t * 5) * 0.06 : 0;
  });

  return (
    <group ref={body}>
      <mesh position={[0, 0.55, 0]} material={dress} castShadow>
        <coneGeometry args={[0.6, 1.15, 14]} />
      </mesh>
      <mesh position={[0, 0.08, 0]} material={white}>
        <cylinderGeometry args={[0.6, 0.62, 0.12, 16]} />
      </mesh>
      <mesh position={[0, 0.55, 0.3]} rotation={[-0.45, 0, 0]} material={white}>
        <boxGeometry args={[0.45, 0.8, 0.03]} />
      </mesh>
      <mesh position={[0, 1.18, 0]} material={dress} castShadow>
        <cylinderGeometry args={[0.24, 0.3, 0.45, 12]} />
      </mesh>
      <mesh position={[0, 1.42, 0]} rotation={[Math.PI / 2, 0, 0]} material={white}>
        <torusGeometry args={[0.18, 0.06, 6, 14]} />
      </mesh>
      {[
        [armL, -0.32],
        [armR, 0.32],
      ].map(([ref, x], i) => (
        <group key={i} ref={ref as typeof armL} position={[x as number, 1.36, 0]} rotation={[0, 0, (x as number) * 0.4]}>
          <mesh position={[0, -0.22, 0]} material={dress}>
            <cylinderGeometry args={[0.07, 0.09, 0.45, 8]} />
          </mesh>
          <mesh position={[0, -0.46, 0]} material={white}>
            <cylinderGeometry args={[0.09, 0.09, 0.06, 8]} />
          </mesh>
          <mesh position={[0, -0.53, 0]} material={skin}>
            <sphereGeometry args={[0.07, 8, 8]} />
          </mesh>
        </group>
      ))}
      <group ref={head} position={[0, 1.7, 0]}>
        <mesh material={skin} castShadow>
          <sphereGeometry args={[0.25, 14, 12]} />
        </mesh>
        <mesh position={[0, 0.08, -0.04]} scale={[1.05, 0.8, 1.05]} material={hair}>
          <sphereGeometry args={[0.26, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <mesh position={[0, 0.22, -0.18]} material={hair}>
          <sphereGeometry args={[0.13, 10, 8]} />
        </mesh>
        {[-0.09, 0.09].map((x) => (
          <group key={x}>
            <mesh position={[x, 0.03, 0.22]} material={dark}>
              <sphereGeometry args={[0.025, 6, 6]} />
            </mesh>
            <mesh position={[x, 0.03, 0.235]} material={glass}>
              <torusGeometry args={[0.06, 0.012, 5, 12]} />
            </mesh>
            <mesh position={[x * 1.6, -0.06, 0.19]} material={cheek}>
              <sphereGeometry args={[0.04, 6, 6]} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, -0.03, 0.25]} material={skin}>
          <sphereGeometry args={[0.04, 6, 6]} />
        </mesh>
      </group>
    </group>
  );
}
