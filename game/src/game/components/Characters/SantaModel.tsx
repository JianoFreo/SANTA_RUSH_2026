import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshPhysicalMaterial, MeshStandardMaterial, type Group } from "three";
import { cloth, skin as skinMat } from "../World/surfaces";
import type { MotionRef } from "./motion";
import { floppyHat, fluff, furRing, hatTip, lathe } from "./shapes";
import Eyes from "./Eyes";

interface Props {
  motion: MotionRef;
  /** 0..1, how full the sack is. */
  sackFill: number;
  seated?: boolean;
}

// silhouettes as [radius, y] profiles
const COAT: Array<[number, number]> = [
  [0.5, 0.78],
  [0.6, 0.86],
  [0.64, 1.05],
  [0.66, 1.22],
  [0.6, 1.45],
  [0.5, 1.66],
  [0.38, 1.8],
  [0.22, 1.88],
  [0.12, 1.92],
];
const BOOT: Array<[number, number]> = [
  [0.001, -0.14],
  [0.13, -0.14],
  [0.145, -0.08],
  [0.14, 0.05],
  [0.13, 0.2],
  [0.001, 0.2],
];
const SLEEVE: Array<[number, number]> = [
  [0.1, -0.56],
  [0.13, -0.5],
  [0.14, -0.25],
  [0.135, -0.05],
  [0.1, 0.05],
  [0.001, 0.08],
];
const SACK: Array<[number, number]> = [
  [0.001, -0.62],
  [0.35, -0.58],
  [0.6, -0.35],
  [0.66, 0],
  [0.58, 0.3],
  [0.36, 0.5],
  [0.16, 0.6],
  [0.12, 0.66],
  [0.2, 0.82],
  [0.001, 0.86],
];

export default function SantaModel({ motion, sackFill, seated = false }: Props) {
  const body = useRef<Group>(null);
  const legL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const head = useRef<Group>(null);
  const sack = useRef<Group>(null);

  const m = useMemo(
    () => ({
      coat: cloth("#9a0d18", { sheen: "#e0202e" }),
      fur: cloth("#f7f5f0", { fuzzy: true }),
      beard: cloth("#f4f2ee", { fuzzy: true }),
      skin: skinMat("#efbf9c"),
      cheek: skinMat("#e8988a"),
      leather: new MeshPhysicalMaterial({ color: "#16110e", roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
      gold: new MeshStandardMaterial({ color: "#e2b14a", metalness: 1, roughness: 0.22 }),
      burlap: cloth("#8a6a45", { fuzzy: true }),
      rope: cloth("#c9a86a"),
    }),
    [],
  );
  const hatH = 0.62;
  const hatBend = 0.55;

  useFrame((state, dt) => {
    const mo = motion.current;
    const t = state.clock.elapsedTime;
    const sw = Math.min(1.4, mo.speed / 6);
    const phase = t * (mo.speed > 9 ? 13 : 9.5);
    const legSwing = seated ? 0 : Math.sin(phase) * 0.75 * sw;
    if (legL.current && legR.current) {
      legL.current.rotation.x = seated ? -1.4 : mo.airborne ? -0.5 : legSwing;
      legR.current.rotation.x = seated ? -1.4 : mo.airborne ? 0.3 : -legSwing;
    }
    if (armL.current && armR.current) {
      const lift = mo.airborne ? -2.4 : seated ? -0.9 : 0;
      armL.current.rotation.x = lift - Math.sin(phase) * 0.65 * sw + (mo.talking ? Math.sin(t * 3) * 0.1 : 0);
      armR.current.rotation.x = lift + Math.sin(phase) * 0.65 * sw + (mo.talking ? -0.6 + Math.sin(t * 4) * 0.2 : 0);
    }
    if (body.current) {
      // idle breathing + walk bounce + lean into the run
      body.current.position.y = seated ? -0.35 : Math.abs(Math.sin(phase)) * 0.08 * sw + Math.sin(t * 1.8) * 0.012;
      body.current.rotation.x = seated ? 0 : Math.min(0.25, mo.speed * 0.015);
      body.current.scale.set(1 + Math.sin(t * 1.8) * 0.006, 1, 1 + Math.sin(t * 1.8) * 0.006);
    }
    if (head.current) {
      head.current.rotation.x = mo.talking ? Math.sin(t * 6) * 0.06 : Math.sin(t * 0.7) * 0.02;
      head.current.rotation.y = mo.talking ? 0 : Math.sin(t * 0.4) * 0.12 * (1 - sw);
    }
    if (sack.current) {
      const target = 0.55 + sackFill * 0.75;
      const s = sack.current.scale.x + (target - sack.current.scale.x) * Math.min(1, dt * 3);
      sack.current.scale.setScalar(s);
      sack.current.visible = !seated;
      sack.current.rotation.z = Math.sin(phase) * 0.06 * sw;
    }
  });

  return (
    <group ref={body}>
      {/* legs: trousers tucked into tall boots */}
      {[
        [legL, -0.22],
        [legR, 0.22],
      ].map(([ref, x], i) => (
        <group key={i} ref={ref as typeof legL} position={[x as number, 0.86, 0]}>
          <mesh position={[0, -0.26, 0]} material={m.coat} castShadow>
            <capsuleGeometry args={[0.14, 0.3, 6, 16]} />
          </mesh>
          <group position={[0, -0.72, 0.04]}>
            <mesh geometry={lathe(BOOT, 24)} material={m.leather} scale={[1, 1, 1.35]} castShadow />
            <mesh position={[0, -0.06, 0.12]} material={m.leather} scale={[1, 0.55, 1.4]} castShadow>
              <sphereGeometry args={[0.13, 16, 12]} />
            </mesh>
            <mesh geometry={furRing(0.15, 0.055, 3 + i)} material={m.fur} position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]} />
          </group>
        </group>
      ))}

      {/* coat */}
      <mesh geometry={lathe(COAT, 40)} material={m.coat} castShadow receiveShadow />
      <mesh geometry={furRing(0.53, 0.09, 7)} material={m.fur} position={[0, 0.8, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow />
      {/* fur placket down the front */}
      <mesh geometry={fluff(5, 0.25, 3)} material={m.fur} position={[0, 1.38, 0.6]} rotation={[0.18, 0, 0]} scale={[0.13, 0.55, 0.08]} />
      {/* belt + buckle */}
      <mesh position={[0, 1.13, 0]} material={m.leather} castShadow>
        <cylinderGeometry args={[0.665, 0.665, 0.14, 40]} />
      </mesh>
      <group position={[0, 1.13, 0.67]}>
        <mesh material={m.gold}>
          <torusGeometry args={[0.1, 0.022, 8, 4, Math.PI * 2]} />
        </mesh>
        <mesh material={m.gold} position={[0, 0, -0.005]}>
          <boxGeometry args={[0.03, 0.15, 0.02]} />
        </mesh>
      </group>
      {/* fur collar */}
      <mesh geometry={furRing(0.27, 0.09, 11)} material={m.fur} position={[0, 1.86, 0.02]} rotation={[Math.PI / 2 - 0.15, 0, 0]} />

      {/* arms */}
      {[
        [armL, -0.6],
        [armR, 0.6],
      ].map(([ref, x], i) => (
        <group key={i} ref={ref as typeof armL} position={[x as number, 1.68, 0]} rotation={[0, 0, (x as number) * 0.32]}>
          <mesh geometry={lathe(SLEEVE, 20)} material={m.coat} castShadow />
          <mesh geometry={furRing(0.13, 0.055, 13 + i)} material={m.fur} position={[0, -0.55, 0]} rotation={[Math.PI / 2, 0, 0]} />
          {/* gloved hand with a thumb */}
          <group position={[0, -0.68, 0.02]}>
            <mesh material={m.leather} scale={[0.95, 1.15, 0.75]} castShadow>
              <sphereGeometry args={[0.1, 16, 12]} />
            </mesh>
            <mesh material={m.leather} position={[(x as number) > 0 ? -0.07 : 0.07, 0.03, 0.05]} rotation={[0.4, 0, 0]}>
              <capsuleGeometry args={[0.032, 0.07, 4, 8]} />
            </mesh>
          </group>
        </group>
      ))}

      {/* head */}
      <group ref={head} position={[0, 2.12, 0.02]}>
        <mesh material={m.skin} castShadow>
          <sphereGeometry args={[0.27, 32, 24]} />
        </mesh>
        {/* ears */}
        {[-1, 1].map((s) => (
          <mesh key={s} material={m.skin} position={[s * 0.26, 0, -0.02]} scale={[0.4, 1, 0.75]}>
            <sphereGeometry args={[0.07, 12, 10]} />
          </mesh>
        ))}
        <Eyes spread={0.17} size={0.042} position={[0, 0.06, 0.225]} iris="#4f7ca8" />
        {/* eyebrows */}
        {[-1, 1].map((s) => (
          <mesh
            key={`b${s}`}
            geometry={fluff(20 + s, 0.35, 4, 3)}
            material={m.beard}
            position={[s * 0.09, 0.14, 0.235]}
            rotation={[0, 0, s * -0.25]}
            scale={[0.075, 0.025, 0.03]}
          />
        ))}
        {/* nose and rosy cheeks */}
        <mesh material={m.cheek} position={[0, 0.0, 0.275]} scale={[1, 0.9, 1]}>
          <sphereGeometry args={[0.058, 16, 12]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={`c${s}`} material={m.cheek} position={[s * 0.13, -0.02, 0.2]} scale={[1, 0.8, 0.6]}>
            <sphereGeometry args={[0.06, 12, 10]} />
          </mesh>
        ))}
        {/* beard, moustache, side hair */}
        <mesh geometry={fluff(3, 0.24, 2.4)} material={m.beard} position={[0, -0.2, 0.1]} scale={[0.27, 0.3, 0.2]} castShadow />
        <mesh geometry={fluff(4, 0.22, 3)} material={m.beard} position={[0, -0.36, 0.14]} scale={[0.18, 0.16, 0.14]} castShadow />
        {[-1, 1].map((s) => (
          <mesh
            key={`m${s}`}
            geometry={fluff(8 + s, 0.25, 3.5, 3)}
            material={m.beard}
            position={[s * 0.07, -0.06, 0.27]}
            rotation={[0, 0, s * 0.45]}
            scale={[0.09, 0.04, 0.045]}
          />
        ))}
        {[-1, 1].map((s) => (
          <mesh
            key={`h${s}`}
            geometry={fluff(30 + s, 0.25, 3)}
            material={m.beard}
            position={[s * 0.22, 0.02, -0.08]}
            scale={[0.09, 0.15, 0.15]}
          />
        ))}
        {/* white hair around the back of the head */}
        <mesh geometry={fluff(35, 0.26, 3)} material={m.beard} position={[0, -0.03, -0.13]} scale={[0.27, 0.2, 0.18]} castShadow />
        {/* hat */}
        <group position={[0, 0.17, -0.02]} rotation={[-0.18, 0, 0]}>
          <mesh geometry={furRing(0.27, 0.075, 17)} material={m.fur} rotation={[Math.PI / 2, 0, 0]} castShadow />
          <mesh geometry={floppyHat(0.27, hatH, hatBend)} material={m.coat} castShadow />
          <mesh geometry={fluff(19, 0.3, 3)} material={m.fur} position={hatTip(hatH, hatBend)} scale={0.085} castShadow />
        </group>
      </group>

      {/* gift sack, grows as toys are made */}
      <group ref={sack} position={[0, 1.55, -0.68]} scale={0.55}>
        <group position={[0, 0, -0.3]}>
          <mesh geometry={lathe(SACK, 28)} material={m.burlap} scale={[1, 1, 0.85]} castShadow />
          <mesh geometry={furRing(0.14, 0.035, 21)} material={m.rope} position={[0, 0.64, 0]} rotation={[Math.PI / 2, 0, 0]} />
        </group>
      </group>
    </group>
  );
}
