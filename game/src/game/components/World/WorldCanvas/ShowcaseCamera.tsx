// Camera for the title screen (slow orbit over the plaza) and the finale (chase the sleigh).
import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import type { Runtime } from "../../../../interface/Game";

export default function ShowcaseCamera({ mode, runtime }: { mode: "attract" | "finale"; runtime: RefObject<Runtime> }) {
  const look = useRef(new Vector3(0, 6, 0));
  const desired = useRef(new Vector3());
  const lookTarget = useRef(new Vector3());

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    if (mode === "attract") {
      const a = t * 0.05;
      desired.current.set(Math.sin(a) * 52, 20 + Math.sin(t * 0.13) * 3, Math.cos(a) * 52);
      lookTarget.current.set(0, 6, -6);
    } else {
      const s = runtime.current.sleigh;
      const back = s.heading + Math.PI;
      desired.current.set(s.x + Math.sin(back) * 16, s.y + 6, s.z + Math.cos(back) * 16);
      lookTarget.current.set(s.x, s.y + 1, s.z);
    }
    const k = 1 - Math.exp(-dt * (mode === "finale" ? 3 : 1.2));
    state.camera.position.lerp(desired.current, k);
    look.current.lerp(lookTarget.current, k);
    state.camera.lookAt(look.current);
  });

  return null;
}
