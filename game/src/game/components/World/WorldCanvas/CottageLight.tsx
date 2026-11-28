// One warm, flickering firelight shared by every cottage. It moves to the cottage Santa
// is inside and fades in; outside it fades to nothing. A single light that is always
// present keeps the number of lights constant, so materials never recompile (which
// would stall a frame) when you walk in or out.
import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { PointLight } from "three";
import type { Runtime } from "../../../../interface/Game";
import { cottageAround, type CottageInfo } from "../../../../utils/cottages";

const INTENSITY = 26;

export default function CottageLight({ cottages, runtime }: { cottages: CottageInfo[]; runtime: RefObject<Runtime> }) {
  const light = useRef<PointLight>(null);
  const level = useRef(0);

  useFrame(({ clock }, dt) => {
    const l = light.current;
    if (!l) return;
    const p = runtime.current.player;
    const home = cottageAround(cottages, p.x, p.z);
    if (home) {
      // by the fireplace: back wall, on the chimney side, a metre above the floor
      const lx = home.variant.chimneySide * 1.9 * home.sx;
      const lz = -1.6 * home.sz;
      l.position.set(home.x + lx * home.cos + lz * home.sin, home.floorY + 1.1, home.z - lx * home.sin + lz * home.cos);
    }
    level.current += ((home ? 1 : 0) - level.current) * Math.min(1, dt * 4);
    const t = clock.elapsedTime;
    const flicker = 0.85 + Math.sin(t * 11) * 0.06 + Math.sin(t * 23 + 1.3) * 0.05 + Math.sin(t * 5.3) * 0.04;
    l.intensity = INTENSITY * level.current * flicker;
  });

  return <pointLight ref={light} color="#ffb070" intensity={0} distance={9} decay={1.6} />;
}
