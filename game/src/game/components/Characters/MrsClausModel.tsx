import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshStandardMaterial, type Group } from "three";
import { cloth, skin as skinMat } from "../World/surfaces";
import type { MotionRef } from "./motion";
import { fluff, furRing, lathe } from "./shapes";
import Eyes from "./Eyes";

const DRESS: Array<[number, number]> = [
  [0.001, 0.02],
  [0.6, 0.02],
  [0.62, 0.08],
  [0.55, 0.4],
  [0.43, 0.8],
  [0.32, 1.05],
  [0.3, 1.2],
  [0.33, 1.32],
  [0.26, 1.45],
  [0.12, 1.52],
  [0.001, 1.53],
];
const APRON: Array<[number, number]> = [
  [0.625, 0.12],
  [0.575, 0.4],
  [0.455, 0.78],
  [0.345, 1.0],
];

export default function MrsClausModel({ color, motion }: { color: string; motion: MotionRef }) {
  const body = useRef<Group>(null);
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const head = useRef<Group>(null);

  const m = useMemo(
    () => ({
      dress: cloth(color, { sheen: "#ff7080" }),
      apron: cloth("#f3efe6"),
      fur: cloth("#f6f3ee", { fuzzy: true }),
      skin: skinMat("#efc3a2"),
      cheek: skinMat("#e9998b"),
      hair: cloth("#dcdcdf", { fuzzy: true }),
      gold: new MeshStandardMaterial({ color: "#d8ad55", metalness: 1, roughness: 0.25 }),
    }),
    [color],
  );

  useFrame((state) => {
    const mo = motion.current;
    const t = state.clock.elapsedTime;
    const sw = Math.min(1, mo.speed / 1.4);
    const phase = t * 7;
    if (armL.current) armL.current.rotation.x = -Math.sin(phase) * 0.4 * sw;
    if (armR.current) armR.current.rotation.x = Math.sin(phase) * 0.4 * sw + (mo.talking ? -0.7 + Math.sin(t * 3) * 0.2 : 0);
    if (body.current) {
      body.current.position.y = Math.abs(Math.sin(phase)) * 0.03 * sw;
      body.current.rotation.z = Math.sin(phase) * 0.03 * sw;
    }
    if (head.current) head.current.rotation.x = mo.talking ? Math.sin(t * 5) * 0.06 : 0;
  });

  return (
    <group ref={body}>
      <mesh geometry={lathe(DRESS, 40)} material={m.dress} castShadow receiveShadow />
      <mesh geometry={furRing(0.6, 0.07, 51)} material={m.fur} position={[0, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]} />
      {/* apron: the front third of a lathe, slightly proud of the dress */}
      <mesh geometry={lathe(APRON, 16, -0.75, 1.5)} material={m.apron} castShadow />
      <mesh geometry={furRing(0.2, 0.065, 52)} material={m.fur} position={[0, 1.47, 0]} rotation={[Math.PI / 2, 0, 0]} />
      {[
        [armL, -0.32],
        [armR, 0.32],
      ].map(([ref, x], i) => (
        <group key={i} ref={ref as typeof armL} position={[x as number, 1.38, 0]} rotation={[0, 0, (x as number) * 0.45]}>
          <mesh position={[0, -0.22, 0]} material={m.dress} castShadow>
            <capsuleGeometry args={[0.075, 0.32, 4, 12]} />
          </mesh>
          <mesh geometry={furRing(0.08, 0.035, 53 + i)} material={m.fur} position={[0, -0.43, 0]} rotation={[Math.PI / 2, 0, 0]} />
          <mesh position={[0, -0.52, 0]} material={m.skin}>
            <sphereGeometry args={[0.065, 12, 10]} />
          </mesh>
        </group>
      ))}
      <group ref={head} position={[0, 1.74, 0]}>
        <mesh material={m.skin} castShadow>
          <sphereGeometry args={[0.24, 28, 20]} />
        </mesh>
        <Eyes spread={0.15} size={0.035} position={[0, 0.03, 0.2]} iris="#5a7aa0" />
        {/* round spectacles */}
        {[-1, 1].map((s) => (
          <mesh key={s} material={m.gold} position={[s * 0.075, 0.03, 0.235]}>
            <torusGeometry args={[0.055, 0.008, 6, 20]} />
          </mesh>
        ))}
        <mesh material={m.gold} position={[0, 0.04, 0.24]}>
          <boxGeometry args={[0.04, 0.008, 0.008]} />
        </mesh>
        <mesh material={m.cheek} position={[0, -0.03, 0.235]}>
          <sphereGeometry args={[0.035, 12, 10]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={`c${s}`} material={m.cheek} position={[s * 0.12, -0.06, 0.18]} scale={[1, 0.75, 0.6]}>
            <sphereGeometry args={[0.05, 10, 8]} />
          </mesh>
        ))}
        <mesh material={m.cheek} position={[0, -0.11, 0.2]} rotation={[0.2, 0, Math.PI]}>
          <torusGeometry args={[0.045, 0.009, 6, 12, Math.PI]} />
        </mesh>
        {/* silver hair, swept into a bun */}
        <mesh geometry={fluff(55, 0.18, 3.2)} material={m.hair} position={[0, 0.07, -0.04]} scale={[0.26, 0.21, 0.25]} castShadow />
        <mesh geometry={fluff(56, 0.25, 3.5)} material={m.hair} position={[0, 0.2, -0.2]} scale={0.12} castShadow />
      </group>
    </group>
  );
}
