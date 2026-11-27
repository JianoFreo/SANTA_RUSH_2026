import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { SNOW_WHITE, useMat, type MotionRef } from "./motion";

export default function SnowmanModel({ motion }: { motion: MotionRef }) {
  const head = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const snow = useMat(SNOW_WHITE, { roughness: 1 });
  const coal = useMat("#151515");
  const carrot = useMat("#f08a24");
  const scarf = useMat("#c23b3b");
  const stick = useMat("#5a3b22");
  const band = useMat("#2f8a4c");

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const talking = motion.current.talking;
    if (head.current) {
      head.current.rotation.z = talking ? Math.sin(t * 5) * 0.08 : Math.sin(t * 0.6) * 0.03;
      head.current.position.y = 2.45 + (talking ? Math.abs(Math.sin(t * 6)) * 0.04 : 0);
    }
    if (armR.current) armR.current.rotation.z = -0.9 + (talking ? Math.sin(t * 4) * 0.35 : Math.sin(t) * 0.05);
  });

  return (
    <group>
      <mesh position={[0, 0.7, 0]} material={snow} castShadow receiveShadow>
        <sphereGeometry args={[0.85, 18, 14]} />
      </mesh>
      <mesh position={[0, 1.75, 0]} material={snow} castShadow>
        <sphereGeometry args={[0.62, 16, 12]} />
      </mesh>
      {[1.55, 1.8, 2.05].map((y) => (
        <mesh key={y} position={[0, y, 0.58]} material={coal}>
          <sphereGeometry args={[0.06, 6, 6]} />
        </mesh>
      ))}
      <mesh position={[0, 2.18, 0]} rotation={[Math.PI / 2, 0, 0]} material={scarf}>
        <torusGeometry args={[0.38, 0.1, 8, 16]} />
      </mesh>
      <mesh position={[0.25, 1.92, 0.33]} rotation={[0.2, 0, 0.2]} material={scarf}>
        <boxGeometry args={[0.18, 0.5, 0.08]} />
      </mesh>
      <group position={[-0.55, 1.85, 0]} rotation={[0, 0, 0.9]}>
        <mesh position={[0, 0.45, 0]} material={stick}>
          <cylinderGeometry args={[0.03, 0.04, 0.9, 5]} />
        </mesh>
      </group>
      <group ref={armR} position={[0.55, 1.85, 0]} rotation={[0, 0, -0.9]}>
        <mesh position={[0, 0.45, 0]} material={stick}>
          <cylinderGeometry args={[0.03, 0.04, 0.9, 5]} />
        </mesh>
        <mesh position={[0.08, 0.75, 0]} rotation={[0, 0, -0.7]} material={stick}>
          <cylinderGeometry args={[0.02, 0.025, 0.25, 5]} />
        </mesh>
      </group>
      <group ref={head} position={[0, 2.45, 0]}>
        <mesh material={snow} castShadow>
          <sphereGeometry args={[0.42, 16, 12]} />
        </mesh>
        <mesh position={[0, 0, 0.5]} rotation={[Math.PI / 2, 0, 0]} material={carrot}>
          <coneGeometry args={[0.07, 0.4, 8]} />
        </mesh>
        {[-0.14, 0.14].map((x) => (
          <mesh key={x} position={[x, 0.12, 0.37]} material={coal}>
            <sphereGeometry args={[0.05, 6, 6]} />
          </mesh>
        ))}
        {[-0.18, -0.09, 0, 0.09, 0.18].map((x, i) => (
          <mesh key={`m${x}`} position={[x, -0.14 - Math.cos((i - 2) * 0.6) * 0.04 + 0.04, 0.37]} material={coal}>
            <sphereGeometry args={[0.03, 5, 5]} />
          </mesh>
        ))}
        <mesh position={[0, 0.38, 0]} material={coal} castShadow>
          <cylinderGeometry args={[0.45, 0.45, 0.05, 16]} />
        </mesh>
        <mesh position={[0, 0.65, 0]} material={coal} castShadow>
          <cylinderGeometry args={[0.28, 0.3, 0.55, 16]} />
        </mesh>
        <mesh position={[0, 0.45, 0]} material={band}>
          <cylinderGeometry args={[0.305, 0.305, 0.1, 16]} />
        </mesh>
      </group>
    </group>
  );
}
