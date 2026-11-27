import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { MotionRef } from "./motion";
import Sculpt from "./sculpt/Sculpt";

/** Hand-packed snowman: lumpy snow, coal, a knitted scarf and a felt top hat. */
export default function SnowmanModel({ motion }: { motion: MotionRef }) {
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
