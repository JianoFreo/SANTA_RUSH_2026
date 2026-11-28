import { Suspense } from "react";
import GltfCharacter from "./models/GltfCharacter";
import { useModelPresent } from "./models/availability";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshStandardMaterial, type Group } from "three";
import type { MotionRef } from "./motion";
import Sculpt from "./sculpt/Sculpt";
import Eyes from "./Eyes";

type Props = { color: string; motion: MotionRef };

/** Uses public/models/mrs-claus.glb when present, else the sculpt. */
export default function MrsClausModel(props: Props) {
  const real = useModelPresent("mrsClaus");
  const fallback = <SculptedMrsClaus {...props} />;
  if (!real) return fallback;
  return (
    <Suspense fallback={fallback}>
      <GltfCharacter slot="mrsClaus" motion={props.motion} />
    </Suspense>
  );
}

function SculptedMrsClaus({ color, motion }: Props) {
  const body = useRef<Group>(null);
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const head = useRef<Group>(null);
  const tint = useMemo(() => ({ velvet: color }), [color]);
  const gold = useMemo(() => new MeshStandardMaterial({ color: "#d8ad55", metalness: 1, roughness: 0.25 }), []);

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
      <Sculpt id="clausTorso" tint={tint} />
      <group ref={armL} position={[-0.32, 1.38, 0]} rotation={[0, 0, -0.14]}>
        <Sculpt id="clausArm" scale={[-1, 1, 1]} tint={tint} />
      </group>
      <group ref={armR} position={[0.32, 1.38, 0]} rotation={[0, 0, 0.14]}>
        <Sculpt id="clausArm" tint={tint} />
      </group>
      <group ref={head} position={[0, 1.74, 0]}>
        <Sculpt id="clausHead" />
        <Eyes spread={0.15} size={0.035} position={[0, 0.03, 0.205]} iris="#5a7aa0" lid="#efc3a2" />
        {/* round wire spectacles */}
        {[-1, 1].map((s) => (
          <mesh key={s} material={gold} position={[s * 0.075, 0.03, 0.24]}>
            <torusGeometry args={[0.055, 0.007, 8, 28]} />
          </mesh>
        ))}
        <mesh material={gold} position={[0, 0.04, 0.245]}>
          <cylinderGeometry args={[0.005, 0.005, 0.04, 6]} />
        </mesh>
      </group>
    </group>
  );
}
