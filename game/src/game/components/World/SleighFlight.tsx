// Flying the sleigh, in the village (up to the portal) and over the city.
//   W / S        throttle up / down (S all the way = hover, to line up on a chimney)
//   A / D        steer        Space / Shift   climb / dive
// Writes the pose to runtime.flight and runtime.player so the minimap, the
// multiplayer broadcast and the delivery checks all see the same sleigh.
import { useEffect, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Group } from "three";
import type { Runtime } from "../../../interface/Game";
import { useKeyboard } from "../../../hooks/useKeyboard";
import { takeLook } from "../../../lib/input";
import { FlyingSleigh } from "./WorldCanvas/Landmarks/Sleigh";

interface Props {
  runtime: RefObject<Runtime>;
  /** Accept input (false while a dialog or summary is open). */
  active: boolean;
  start: { x: number; y: number; z: number; heading: number };
  /** Lowest the sleigh may fly at (x, z): ground, roofs... */
  floorAt: (x: number, z: number) => number;
  ceiling: number;
  bounds: number;
  sackFill: number;
  /** Called every frame with the sleigh position (portal and chimney checks). */
  onFrame?: (p: { x: number; y: number; z: number; speed: number }) => void;
}

const MAX_SPEED = 26;
const ACCEL = 14;
const TURN = 1.5;
const CLIMB = 10;

export default function SleighFlight({ runtime, active, start, floorAt, ceiling, bounds, sackFill, onFrame }: Props) {
  const group = useRef<Group>(null);
  const body = useRef<Group>(null);
  const keys = useKeyboard();
  const camPos = useRef(new Vector3());
  const camLook = useRef(new Vector3());
  const bank = useRef(0);

  // take off from the start pose whenever a new flight begins
  useEffect(() => {
    const rt = runtime.current;
    rt.flight = { ...start, speed: 0 };
    rt.mode = "fly";
    camPos.current.set(start.x - Math.sin(start.heading) * 16, start.y + 7, start.z - Math.cos(start.heading) * 16);
    camLook.current.set(start.x, start.y, start.z);
    return () => {
      rt.mode = "walk";
    };
  }, [start.x, start.y, start.z, start.heading]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const rt = runtime.current;
    const f = rt.flight;
    const k = keys.current;
    let turn = 0;
    if (active) {
      if (k.has("KeyW") || k.has("ArrowUp")) f.speed = Math.min(MAX_SPEED, f.speed + ACCEL * dt);
      if (k.has("KeyS") || k.has("ArrowDown")) f.speed = Math.max(0, f.speed - ACCEL * 1.3 * dt);
      if (k.has("KeyA") || k.has("ArrowLeft")) turn += 1;
      if (k.has("KeyD") || k.has("ArrowRight")) turn -= 1;
      if (k.has("Space")) f.y += CLIMB * dt;
      if (k.has("ShiftLeft") || k.has("ShiftRight") || k.has("KeyC")) f.y -= CLIMB * dt;
    }
    f.heading += turn * TURN * dt * (0.4 + Math.min(1, f.speed / 10) * 0.6);
    // mouse-aim / touch drag steers the sleigh too
    const look = takeLook();
    if (active) {
      f.heading -= look.dx * 0.0025;
      f.y -= look.dy * 0.02;
      turn -= Math.max(-1, Math.min(1, look.dx * 0.05));
    }
    f.x += Math.sin(f.heading) * f.speed * dt;
    f.z += Math.cos(f.heading) * f.speed * dt;
    f.x = Math.max(-bounds, Math.min(bounds, f.x));
    f.z = Math.max(-bounds, Math.min(bounds, f.z));
    const floor = floorAt(f.x, f.z) + 1.2;
    f.y = Math.max(floor, Math.min(ceiling, f.y));

    // the rest of the game reads the player pose
    const p = rt.player;
    p.x = f.x;
    p.y = f.y;
    p.z = f.z;
    p.heading = f.heading;
    p.speed = f.speed;

    bank.current += (turn * 0.35 * Math.min(1, f.speed / 8) - bank.current) * Math.min(1, dt * 4);
    if (group.current) {
      group.current.position.set(f.x, f.y, f.z);
      group.current.rotation.set(0, f.heading, 0);
    }
    if (body.current) {
      body.current.rotation.z = -bank.current;
      body.current.rotation.x = -Math.min(0.15, f.speed * 0.006) + Math.sin(state.clock.elapsedTime * 1.3) * 0.02;
      body.current.position.y = Math.sin(state.clock.elapsedTime * 1.7) * 0.15;
    }

    // chase camera
    const back = 15 + f.speed * 0.15;
    const target = new Vector3(f.x - Math.sin(f.heading) * back, f.y + 6, f.z - Math.cos(f.heading) * back);
    target.y = Math.max(target.y, floorAt(target.x, target.z) + 2);
    camPos.current.lerp(target, 1 - Math.exp(-dt * 4));
    camLook.current.lerp(new Vector3(f.x + Math.sin(f.heading) * 6, f.y + 1.5, f.z + Math.cos(f.heading) * 6), 1 - Math.exp(-dt * 6));
    state.camera.position.copy(camPos.current);
    state.camera.lookAt(camLook.current);

    onFrame?.({ x: f.x, y: f.y, z: f.z, speed: f.speed });
  });

  return (
    <group ref={group}>
      <group ref={body}>
        <FlyingSleigh sackFill={sackFill} />
      </group>
    </group>
  );
}
