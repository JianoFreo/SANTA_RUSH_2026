import { Suspense } from "react";
import GltfCharacter from "./models/GltfCharacter";
import { useModelPresent } from "./models/availability";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, MeshStandardMaterial, type Group } from "three";
import type { MotionRef } from "./motion";
import Sculpt from "./sculpt/Sculpt";
import Eyes from "./Eyes";

interface Props {
  color: string;
  motion: MotionRef;
  /** Phase offset so a crowd of elves does not move in lockstep. */
  seed?: number;
  /** Which face/hat (0-2), build (0 slim, 1 pot-bellied) and height this elf has. */
  look?: 0 | 1 | 2;
  build?: 0 | 1;
  height?: number;
}

/** Uses public/models/elf.glb when present (outfit tinted per elf), else the sculpt. */
export default function ElfModel(props: Props) {
  const real = useModelPresent("elf");
  const fallback = <SculptedElf {...props} />;
  if (!real) return fallback;
  return (
    <Suspense fallback={fallback}>
      <GltfCharacter slot="elf" motion={props.motion} tint={props.color} sizeScale={props.height ?? 1} seed={props.seed} />
    </Suspense>
  );
}

/** Procedural fallback: every elf shares the same sculpts; the outfit colour is a tint. */
function SculptedElf({ color, motion, seed = 0, look = 0, build = 0, height = 1 }: Props) {
  const body = useRef<Group>(null);
  const legL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const head = useRef<Group>(null);
  const hammer = useRef<Group>(null);

  // velvet tint: slightly lifted so dark outfit colours still read under the night light
  const tint = useMemo(() => ({ velvet: `#${new Color(color).lerp(new Color("#ffffff"), 0.08).getHexString()}` }), [color]);
  const tools = useMemo(
    () => ({
      wood: new MeshStandardMaterial({ color: "#8a5a34", roughness: 0.7 }),
      steel: new MeshStandardMaterial({ color: "#9aa2ad", metalness: 0.9, roughness: 0.3 }),
    }),
    [],
  );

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
      // everyone holds their head a little differently
      head.current.rotation.z = (look - 1) * 0.07 + Math.sin(t * 0.7) * 0.05;
    }
  });

  return (
    <group ref={body} scale={[1 + (build ? 0.06 : 0), height, 1 + (build ? 0.04 : 0)]}>
      <Sculpt id={build ? "elfTorso1" : "elfTorso0"} tint={tint} />
      <group ref={legL} position={[-0.1, 0.52, 0]}>
        <Sculpt id="elfLeg" scale={[-1, 1, 1]} />
      </group>
      <group ref={legR} position={[0.1, 0.52, 0]}>
        <Sculpt id="elfLeg" />
      </group>
      <group ref={armL} position={[-0.26, 0.98, 0]} rotation={[0, 0, -0.14]}>
        <Sculpt id="elfArm" scale={[-1, 1, 1]} tint={tint} />
      </group>
      <group ref={armR} position={[0.26, 0.98, 0]} rotation={[0, 0, 0.14]}>
        <Sculpt id="elfArm" tint={tint} />
        <group ref={hammer} position={[0, -0.4, 0.06]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
          <mesh position={[0, 0.12, 0]} material={tools.wood} castShadow>
            <cylinderGeometry args={[0.018, 0.02, 0.3, 10]} />
          </mesh>
          <mesh position={[0, 0.28, 0]} rotation={[0, 0, Math.PI / 2]} material={tools.steel} castShadow>
            <cylinderGeometry args={[0.045, 0.045, 0.15, 16]} />
          </mesh>
        </group>
      </group>
      <group ref={head} position={[0, 1.27, 0]}>
        <Sculpt id={(["elfHead0", "elfHead1", "elfHead2"] as const)[look]} tint={tint} />
        <Eyes spread={0.13} size={0.034} position={[0, 0.03, 0.172]} iris={seed % 2 > 1 ? "#5a3a22" : "#3f6b4a"} lid="#f2c4a0" />
      </group>
    </group>
  );
}
