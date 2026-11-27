import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  CanvasTexture,
  Color,
  LatheGeometry,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  type Group,
} from "three";
import { cloth, skin as skinMat } from "../World/surfaces";
import type { MotionRef } from "./motion";
import { floppyHat, fluff, furRing, hatTip, lathe } from "./shapes";
import Eyes from "./Eyes";

interface Props {
  color: string;
  motion: MotionRef;
  /** Phase offset so a crowd of elves does not move in lockstep. */
  seed?: number;
}

/** Felt tunic flaring into a zig-zag hem. */
const tunicCache = new Map<string, LatheGeometry>();
function tunicGeometry() {
  const key = "tunic";
  let g = tunicCache.get(key);
  if (g) return g;
  const profile: Array<[number, number]> = [
    [0.34, 0.5],
    [0.33, 0.58],
    [0.28, 0.72],
    [0.25, 0.88],
    [0.23, 0.98],
    [0.14, 1.06],
    [0.08, 1.09],
  ];
  g = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 32);
  const pos = g.attributes.position as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getY(i) - 0.5) > 1e-4) continue;
    const a = Math.atan2(pos.getZ(i), pos.getX(i));
    // 8 points around the hem
    pos.setY(i, 0.5 - Math.abs(Math.sin(a * 4)) * 0.09);
  }
  g.computeVertexNormals();
  tunicCache.set(key, g);
  return g;
}

let stripes: CanvasTexture | null = null;
function stripeTexture() {
  if (stripes) return stripes;
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 32;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f3eee6";
  g.fillRect(0, 0, 8, 32);
  g.fillStyle = "#b3202a";
  g.fillRect(0, 0, 8, 16);
  stripes = new CanvasTexture(c);
  stripes.wrapS = stripes.wrapT = RepeatWrapping;
  stripes.repeat.set(1, 4);
  stripes.colorSpace = SRGBColorSpace;
  return stripes;
}

const SHOE: Array<[number, number]> = [
  [0.001, 0],
  [0.075, 0.01],
  [0.085, 0.06],
  [0.07, 0.12],
  [0.001, 0.13],
];

export default function ElfModel({ color, motion, seed = 0 }: Props) {
  const body = useRef<Group>(null);
  const legL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const head = useRef<Group>(null);
  const hammer = useRef<Group>(null);

  const m = useMemo(() => {
    const dark = new Color(color).multiplyScalar(0.55);
    return {
      tunic: cloth(color),
      hat: cloth(`#${dark.getHexString()}`),
      fur: cloth("#f4f1ea", { fuzzy: true }),
      tights: new MeshStandardMaterial({ map: stripeTexture(), roughness: 0.85 }),
      shoe: new MeshPhysicalMaterial({ color: "#3a2416", roughness: 0.35, clearcoat: 0.5 }),
      belt: new MeshPhysicalMaterial({ color: "#1d1410", roughness: 0.35, clearcoat: 0.4 }),
      brass: new MeshStandardMaterial({ color: "#e0b04a", metalness: 1, roughness: 0.25 }),
      skin: skinMat("#f2c6a2"),
      cheek: skinMat("#ec9c8c"),
      hair: cloth("#7a4a26", { fuzzy: true }),
      wood: new MeshStandardMaterial({ color: "#8a5a34", roughness: 0.7 }),
      steel: new MeshStandardMaterial({ color: "#9aa2ad", metalness: 0.9, roughness: 0.3 }),
    };
  }, [color]);

  const hatH = 0.62;
  const hatBend = 0.7;

  useFrame((state) => {
    const mo = motion.current;
    const t = state.clock.elapsedTime + seed;
    const sw = Math.min(1, mo.speed / 1.6);
    const phase = t * 10;
    if (legL.current && legR.current) {
      legL.current.rotation.x = Math.sin(phase) * 0.7 * sw;
      legR.current.rotation.x = -Math.sin(phase) * 0.7 * sw;
    }
    if (armL.current) armL.current.rotation.x = -Math.sin(phase) * 0.6 * sw + (mo.talking ? Math.sin(t * 3) * 0.15 - 0.2 : 0);
    if (armR.current) {
      armR.current.rotation.x = mo.working
        ? -1.5 + Math.max(0, Math.sin(t * 7)) * 1.1
        : Math.sin(phase) * 0.6 * sw + (mo.talking ? -0.5 + Math.sin(t * 4) * 0.25 : 0);
    }
    if (hammer.current) hammer.current.visible = mo.working;
    if (body.current) body.current.position.y = Math.abs(Math.sin(phase)) * 0.06 * sw + Math.sin(t * 2) * 0.01;
    if (head.current) {
      head.current.rotation.x = mo.talking ? Math.sin(t * 7) * 0.08 : mo.working ? 0.25 : 0;
      head.current.rotation.z = Math.sin(t * 0.7) * 0.05;
    }
  });

  return (
    <group ref={body}>
      {/* legs: striped stockings, curled shoes */}
      {[
        [legL, -0.1],
        [legR, 0.1],
      ].map(([ref, x], i) => (
        <group key={i} ref={ref as typeof legL} position={[x as number, 0.52, 0]}>
          <mesh position={[0, -0.22, 0]} material={m.tights} castShadow>
            <capsuleGeometry args={[0.06, 0.34, 4, 12]} />
          </mesh>
          <group position={[0, -0.5, 0.05]}>
            <mesh geometry={lathe(SHOE, 16)} material={m.shoe} scale={[1, 1, 1.9]} castShadow />
            <mesh material={m.shoe} position={[0, 0.1, 0.2]} rotation={[-0.9, 0, 0]}>
              <coneGeometry args={[0.04, 0.16, 10]} />
            </mesh>
            <mesh material={m.brass} position={[0, 0.17, 0.25]}>
              <sphereGeometry args={[0.022, 8, 8]} />
            </mesh>
          </group>
        </group>
      ))}

      {/* tunic, belt, collar */}
      <mesh geometry={tunicGeometry()} material={m.tunic} castShadow receiveShadow />
      <mesh position={[0, 0.66, 0]} material={m.belt}>
        <cylinderGeometry args={[0.285, 0.29, 0.06, 32]} />
      </mesh>
      <mesh position={[0, 0.66, 0.29]} material={m.brass}>
        <boxGeometry args={[0.09, 0.07, 0.02]} />
      </mesh>
      <mesh geometry={furRing(0.12, 0.045, 31)} material={m.fur} position={[0, 1.07, 0]} rotation={[Math.PI / 2, 0, 0]} />

      {/* arms */}
      {[
        [armL, -0.26],
        [armR, 0.26],
      ].map(([ref, x], i) => (
        <group key={i} ref={ref as typeof armL} position={[x as number, 0.98, 0]} rotation={[0, 0, (x as number) * 0.55]}>
          <mesh position={[0, -0.19, 0]} material={m.tunic} castShadow>
            <capsuleGeometry args={[0.055, 0.28, 4, 12]} />
          </mesh>
          <mesh position={[0, -0.36, 0]} material={m.skin}>
            <sphereGeometry args={[0.058, 12, 10]} />
          </mesh>
          {i === 1 && (
            <group ref={hammer} position={[0, -0.4, 0.06]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
              <mesh position={[0, 0.12, 0]} material={m.wood}>
                <cylinderGeometry args={[0.018, 0.02, 0.3, 8]} />
              </mesh>
              <mesh position={[0, 0.28, 0]} rotation={[0, 0, Math.PI / 2]} material={m.steel}>
                <cylinderGeometry args={[0.045, 0.045, 0.15, 12]} />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* head */}
      <group ref={head} position={[0, 1.27, 0]}>
        <mesh material={m.skin} castShadow>
          <sphereGeometry args={[0.2, 28, 20]} />
        </mesh>
        <mesh material={m.skin} position={[0, -0.09, 0.05]} scale={[1, 0.7, 0.95]}>
          <sphereGeometry args={[0.16, 20, 14]} />
        </mesh>
        <Eyes spread={0.13} size={0.034} position={[0, 0.03, 0.17]} iris={seed % 2 > 1 ? "#5a3a22" : "#3f6b4a"} />
        <mesh material={m.cheek} position={[0, -0.03, 0.205]}>
          <sphereGeometry args={[0.035, 12, 10]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={`c${s}`} material={m.cheek} position={[s * 0.1, -0.06, 0.155]} scale={[1, 0.75, 0.6]}>
            <sphereGeometry args={[0.04, 10, 8]} />
          </mesh>
        ))}
        {/* smile */}
        <mesh material={m.cheek} position={[0, -0.11, 0.165]} rotation={[0.2, 0, Math.PI]}>
          <torusGeometry args={[0.04, 0.008, 6, 12, Math.PI]} />
        </mesh>
        {/* pointed ears */}
        {[-1, 1].map((s) => (
          <mesh key={`e${s}`} position={[s * 0.21, 0.03, -0.01]} rotation={[0.2, 0, -s * 1.15]} scale={[1, 1, 0.45]} material={m.skin}>
            <coneGeometry args={[0.055, 0.22, 16]} />
          </mesh>
        ))}
        {/* hair peeking out */}
        <mesh geometry={fluff(40 + Math.round(seed), 0.3, 3)} material={m.hair} position={[0, 0.06, -0.06]} scale={[0.2, 0.12, 0.17]} />
        {/* hat */}
        <group position={[0, 0.1, -0.02]} rotation={[-0.15, 0, 0.05]}>
          <mesh geometry={furRing(0.195, 0.045, 33)} material={m.fur} rotation={[Math.PI / 2, 0, 0]} />
          <mesh geometry={floppyHat(0.2, hatH, hatBend)} material={m.hat} castShadow />
          <mesh material={m.brass} position={hatTip(hatH, hatBend)}>
            <sphereGeometry args={[0.045, 14, 12]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
