import { Suspense } from "react";
import GltfCharacter from "./models/GltfCharacter";
import { useModelPresent } from "./models/availability";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { MotionRef } from "./motion";
import Sculpt from "./sculpt/Sculpt";

/** Uses public/models/snowman.glb when present, else the sculpt. */
export default function SnowmanModel({ motion }: { motion: MotionRef }) {
  const real = useModelPresent("snowman");
  const fallback = <SculptedSnowman motion={motion} />;
  if (!real) return fallback;
  return (
    <Suspense fallback={fallback}>
      <GltfCharacter slot="snowman" motion={motion} />
    </Suspense>
  );
}

/** Procedural fallback: lumpy snow, coal, a knitted scarf and a felt top hat. */
function SculptedSnowman({ motion }: { motion: MotionRef }) {
  const head = useRef<Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const talking = motion.current.talking;
    if (head.current) {
      head.current.rotation.z = talking ? Math.sin(t * 5) * 0.08 : Math.sin(t * 0.6) * 0.03;
      head.current.position.y = 2.45 + (talking ? Math.abs(Math.sin(t * 6)) * 0.04 : 0);
    }
  });

  return (
    <group>
      <Sculpt id="snowmanBody" />
      <group ref={head} position={[0, 2.45, 0]}>
        <Sculpt id="snowmanHead" />
      </group>
    </group>
  );
}
