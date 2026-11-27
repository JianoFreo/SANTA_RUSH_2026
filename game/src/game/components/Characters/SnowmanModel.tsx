import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshStandardMaterial, type Group } from "three";
import { cloth, snowCover } from "../World/surfaces";
import type { MotionRef } from "./motion";
import { fluff, lathe } from "./shapes";

const CARROT: Array<[number, number]> = [
  [0.075, 0],
  [0.07, 0.08],
  [0.055, 0.2],
  [0.035, 0.32],
  [0.012, 0.42],
  [0.001, 0.44],
];
const TOP_HAT: Array<[number, number]> = [
  [0.001, 0],
  [0.46, 0],
  [0.47, 0.03],
  [0.29, 0.045],
  [0.28, 0.1],
  [0.3, 0.55],
  [0.31, 0.6],
  [0.001, 0.6],
];

export default function SnowmanModel({ motion }: { motion: MotionRef }) {
  const head = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const m = useMemo(
    () => ({
      snow: snowCover(),
      coal: new MeshStandardMaterial({ color: "#151515", roughness: 0.95 }),
      carrot: new MeshStandardMaterial({ color: "#e8741c", roughness: 0.65 }),
      scarf: cloth("#b3242c", { fuzzy: true }),
      stick: new MeshStandardMaterial({ color: "#4f3420", roughness: 1 }),
      felt: cloth("#1b1b1f"),
      band: cloth("#1f6b3e"),
    }),
    [],
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const talking = motion.current.talking;
    if (head.current) {
      head.current.rotation.z = talking ? Math.sin(t * 5) * 0.08 : Math.sin(t * 0.6) * 0.03;
      head.current.position.y = 2.45 + (talking ? Math.abs(Math.sin(t * 6)) * 0.04 : 0);
    }
    if (armR.current) armR.current.rotation.z = -0.9 + (talking ? Math.sin(t * 4) * 0.35 : Math.sin(t) * 0.05);
  });

  // lumpy, hand-packed snow rather than perfect spheres
  return (
    <group>
      <mesh geometry={fluff(61, 0.09, 1.6)} material={m.snow} position={[0, 0.7, 0]} scale={[0.88, 0.8, 0.88]} castShadow receiveShadow />
      <mesh geometry={fluff(62, 0.08, 1.7)} material={m.snow} position={[0, 1.72, 0]} scale={0.62} castShadow receiveShadow />
      {[1.55, 1.8, 2.05].map((y, i) => (
        <mesh key={y} geometry={fluff(70 + i, 0.3, 4, 2)} position={[0, y, 0.6 - i * 0.02]} material={m.coal} scale={0.065} />
      ))}
      <mesh position={[0, 2.18, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.scarf} castShadow>
        <torusGeometry args={[0.38, 0.1, 12, 32]} />
      </mesh>
      <mesh position={[0.25, 1.9, 0.34]} rotation={[0.2, 0, 0.2]} material={m.scarf} castShadow>
        <boxGeometry args={[0.18, 0.55, 0.07]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group
          key={s}
          ref={s === 1 ? armR : undefined}
          position={[s * 0.55, 1.85, 0]}
          rotation={[0, 0, -s * 0.9]}
        >
          <mesh position={[0, 0.45, 0]} material={m.stick} castShadow>
            <cylinderGeometry args={[0.022, 0.04, 0.9, 6]} />
          </mesh>
          <mesh position={[s * 0.08, 0.72, 0]} rotation={[0, 0, -s * 0.7]} material={m.stick}>
            <cylinderGeometry args={[0.012, 0.02, 0.28, 5]} />
          </mesh>
          <mesh position={[-s * 0.06, 0.62, 0]} rotation={[0, 0, s * 0.6]} material={m.stick}>
            <cylinderGeometry args={[0.01, 0.016, 0.2, 5]} />
          </mesh>
        </group>
      ))}
      <group ref={head} position={[0, 2.45, 0]}>
        <mesh geometry={fluff(63, 0.07, 1.8)} material={m.snow} scale={0.42} castShadow />
        <mesh geometry={lathe(CARROT, 14)} material={m.carrot} position={[0, -0.02, 0.36]} rotation={[Math.PI / 2 - 0.1, 0, 0]} />
        {[-0.14, 0.14].map((x) => (
          <mesh key={x} geometry={fluff(80, 0.25, 4, 2)} position={[x, 0.12, 0.37]} material={m.coal} scale={0.05} />
        ))}
        {[-0.18, -0.09, 0, 0.09, 0.18].map((x, i) => (
          <mesh
            key={`m${x}`}
            geometry={fluff(90 + i, 0.3, 4, 2)}
            position={[x, -0.1 - Math.cos((i - 2) * 0.6) * 0.04, 0.37]}
            material={m.coal}
            scale={0.028}
          />
        ))}
        <group position={[0, 0.33, 0]} rotation={[0.08, 0, -0.12]}>
          <mesh geometry={lathe(TOP_HAT, 32)} material={m.felt} castShadow />
          <mesh position={[0, 0.14, 0]} material={m.band}>
            <cylinderGeometry args={[0.288, 0.29, 0.09, 32, 1, true]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
