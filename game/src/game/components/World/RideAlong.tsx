// Riding in another player's sleigh: we sit in the back seat of their sleigh (as it
// arrives over the network, smoothed by RemotePlayers) and a chase camera follows it.
// Mouse / touch drag orbits the view. Our own pose is broadcast in mode "ride" so the
// others draw us sitting in that sleigh.
import { useEffect, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Group } from "three";
import type { Runtime } from "../../../interface/Game";
import { takeLook } from "../../../lib/input";
import SantaModel from "../Characters/SantaModel";
import { useMotion } from "../Characters/motion";

/** The back seat, in the sleigh's local space (driver sits at z = -1). */
export const BACK_SEAT = { y: 1.12, z: -2.3 };

export default function RideAlong({ runtime, hostId }: { runtime: RefObject<Runtime>; hostId: string }) {
  const group = useRef<Group>(null);
  const motion = useMotion();
  const orbit = useRef({ yaw: 0, pitch: 0.28 });
  const camPos = useRef<Vector3 | null>(null);
  const camLook = useRef(new Vector3());

  useEffect(() => {
    runtime.current.mode = "ride";
    return () => {
      if (runtime.current.mode === "ride") runtime.current.mode = "walk";
    };
  }, [runtime]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const rt = runtime.current;
    const host = rt.remotes.get(hostId);
    if (!host) return;
    const c = host.current;
    const fx = Math.sin(c.h);
    const fz = Math.cos(c.h);
    const seat = { x: c.x + fx * BACK_SEAT.z, y: c.y + BACK_SEAT.y, z: c.z + fz * BACK_SEAT.z };

    const p = rt.player;
    p.x = seat.x;
    p.y = c.y;
    p.z = seat.z;
    p.heading = c.h;
    p.speed = 0;
    rt.mode = "ride";
    motion.current.speed = 0;
    if (group.current) {
      group.current.position.set(seat.x, seat.y, seat.z);
      group.current.rotation.y = c.h;
    }

    // chase camera, orbitable
    const look = takeLook();
    const o = orbit.current;
    o.yaw -= look.dx * 0.004;
    o.pitch = Math.min(1.1, Math.max(0.05, o.pitch + look.dy * 0.003));
    const yaw = c.h + Math.PI + o.yaw;
    const dist = 15;
    const target = new Vector3(c.x + Math.sin(yaw) * Math.cos(o.pitch) * dist, c.y + 3 + Math.sin(o.pitch) * dist, c.z + Math.cos(yaw) * Math.cos(o.pitch) * dist);
    if (!camPos.current) camPos.current = target.clone();
    camPos.current.lerp(target, 1 - Math.exp(-dt * 4));
    camLook.current.lerp(new Vector3(c.x + fx * 4, c.y + 1.8, c.z + fz * 4), 1 - Math.exp(-dt * 8));
    state.camera.position.copy(camPos.current);
    state.camera.lookAt(camLook.current);
  });

  return (
    <group ref={group}>
      <SantaModel motion={motion} sackFill={0} seated />
    </group>
  );
}
