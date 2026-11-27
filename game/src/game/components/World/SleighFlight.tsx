// Flying the sleigh like a plane (arcade).
//   W / S          throttle up / down (on the ground S also brakes)
//   A / D, mouse X bank -> turn (on the ground: steer)
//   Space / Shift, mouse Y  pull up / push down
// Take off: throttle up along a runway, pull up once fast enough.
// Land: touch down gently (shallow, wings level, slow sink); a hard hit is a crash.
// Too slow in the air and the sleigh stalls: the nose drops and it sinks.
import { useEffect, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Group } from "three";
import type { FlightStart, Runtime } from "../../../interface/Game";
import { useKeyboard } from "../../../hooks/useKeyboard";
import { takeLook } from "../../../lib/input";
import { FlyingSleigh } from "./WorldCanvas/Landmarks/Sleigh";

interface Props {
  runtime: RefObject<Runtime>;
  /** Accept input (false while a dialog or summary is open). */
  active: boolean;
  start: FlightStart;
  /** Highest solid surface under (x, z): ground, roofs... */
  floorAt: (x: number, z: number) => number;
  ceiling: number;
  bounds: number;
  sackFill: number;
  /** Every frame, with the current position (portal checks, gift sight...). */
  onFrame?: (p: { x: number; y: number; z: number }) => void;
  /** Hit the ground or a wall too hard. */
  onCrash?: () => void;
}

const MAX_SPEED = 34;
const TAKEOFF_SPEED = 16;
const STALL_SPEED = 12;
const GRAVITY = 9.8;

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

export default function SleighFlight({ runtime, active, start, floorAt, ceiling, bounds, sackFill, onFrame, onCrash }: Props) {
  const group = useRef<Group>(null);
  const body = useRef<Group>(null);
  const keys = useKeyboard();
  const camPos = useRef(new Vector3());
  const camLook = useRef(new Vector3());
  const crashed = useRef(false);

  // (re)start whenever a new flight begins (take-off, portal exit, crash respawn)
  useEffect(() => {
    const rt = runtime.current;
    rt.flight = {
      x: start.x,
      y: start.y,
      z: start.z,
      heading: start.heading,
      speed: start.speed,
      pitch: 0,
      roll: 0,
      vy: 0,
      throttle: start.throttle,
      onGround: start.onGround,
    };
    rt.mode = "fly";
    crashed.current = false;
    camPos.current.set(start.x - Math.sin(start.heading) * 18, start.y + 7, start.z - Math.cos(start.heading) * 18);
    camLook.current.set(start.x, start.y, start.z);
    return () => {
      rt.mode = "walk";
    };
  }, [start]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const rt = runtime.current;
    const f = rt.flight;
    const k = keys.current;
    const look = takeLook();

    let bankIn = 0;
    let pitchIn = 0;
    if (active && !crashed.current) {
      if (k.has("KeyW") || k.has("ArrowUp")) f.throttle = Math.min(1, f.throttle + 0.7 * dt);
      if (k.has("KeyS") || k.has("ArrowDown")) f.throttle = Math.max(0, f.throttle - 0.9 * dt);
      if (k.has("KeyA") || k.has("ArrowLeft")) bankIn += 1;
      if (k.has("KeyD") || k.has("ArrowRight")) bankIn -= 1;
      if (k.has("Space")) pitchIn += 1;
      if (k.has("ShiftLeft") || k.has("ShiftRight") || k.has("KeyC")) pitchIn -= 1;
      bankIn = clamp(bankIn - look.dx * 0.04, -1, 1);
      pitchIn = clamp(pitchIn - look.dy * 0.04, -1, 1);
    }

    if (f.onGround) {
      // ---------------------------------------------------------- rolling
      const target = f.throttle * MAX_SPEED;
      f.speed += (target - f.speed) * 0.7 * dt;
      f.speed -= 1.5 * dt; // rolling friction
      if (active && (k.has("KeyS") || k.has("ArrowDown")) && f.throttle === 0) f.speed -= 14 * dt; // brakes
      f.speed = Math.max(0, f.speed);
      f.heading += bankIn * 0.9 * dt * Math.min(1, f.speed / 5);
      f.pitch += (0 - f.pitch) * Math.min(1, dt * 6);
      f.roll += (0 - f.roll) * Math.min(1, dt * 6);
      f.x += Math.sin(f.heading) * f.speed * dt;
      f.z += Math.cos(f.heading) * f.speed * dt;
      f.y = floorAt(f.x, f.z);
      f.vy = 0;
      if (f.speed >= TAKEOFF_SPEED && pitchIn > 0.2) {
        f.onGround = false;
        f.pitch = 0.18;
      }
    } else {
      // ----------------------------------------------------------- flying
      f.roll += (bankIn * 0.75 - f.roll) * Math.min(1, dt * 2.5);
      f.pitch = clamp((f.pitch + pitchIn * 1.0 * dt) * (1 - 0.12 * dt), -0.8, 0.8);
      f.heading += f.roll * 1.25 * dt * (0.5 + 0.5 * Math.min(1, f.speed / MAX_SPEED));

      const target = f.throttle * MAX_SPEED;
      f.speed += (target - f.speed) * 0.35 * dt - Math.sin(f.pitch) * GRAVITY * 0.6 * dt;
      f.speed = clamp(f.speed, 0, MAX_SPEED * 1.3);

      // lift fades below stall speed: the nose drops and the sleigh sinks
      const lift = Math.min(1, f.speed / STALL_SPEED);
      if (lift < 1) f.pitch -= (1 - lift) * 0.9 * dt;
      f.vy = Math.sin(f.pitch) * f.speed * lift - (1 - lift) * GRAVITY * 0.8;

      const horiz = Math.cos(f.pitch) * f.speed;
      const nx = f.x + Math.sin(f.heading) * horiz * dt;
      const nz = f.z + Math.cos(f.heading) * horiz * dt;
      const ny = f.y + f.vy * dt;
      const floorHere = floorAt(nx, nz);

      // flew into something taller than us (a wall, a roof edge, a hillside)
      if (floorHere - ny > 1.5 && floorHere - f.y > 1.5) {
        crash();
        return;
      }
      f.x = nx;
      f.z = nz;
      f.y = Math.min(ny, ceiling);
      if (f.y >= ceiling) f.pitch = Math.min(f.pitch, 0);

      // touchdown
      if (f.y <= floorHere + 0.4) {
        const gentle = f.vy > -5.5 && f.pitch > -0.3 && Math.abs(f.roll) < 0.4 && f.speed < MAX_SPEED * 0.95;
        if (!gentle) {
          crash();
          return;
        }
        f.onGround = true;
        f.y = floorHere;
        f.pitch = 0;
        f.roll = 0;
        f.vy = 0;
      }
    }

    // stay inside the world
    if (Math.abs(f.x) > bounds || Math.abs(f.z) > bounds) {
      f.x = clamp(f.x, -bounds, bounds);
      f.z = clamp(f.z, -bounds, bounds);
      f.heading += Math.PI * dt; // swing back toward the middle
    }

    // the rest of the game reads the player pose
    const p = rt.player;
    p.x = f.x;
    p.y = f.y;
    p.z = f.z;
    p.heading = f.heading;
    p.speed = f.speed;

    if (group.current) {
      group.current.position.set(f.x, f.y, f.z);
      group.current.rotation.set(0, f.heading, 0);
    }
    if (body.current) {
      body.current.rotation.set(-f.pitch, 0, -f.roll);
      body.current.position.y = f.onGround ? 0 : Math.sin(state.clock.elapsedTime * 1.7) * 0.12;
    }

    // chase camera, behind and a little above, following pitch a touch
    const back = 13 + f.speed * 0.12;
    const fx = Math.sin(f.heading);
    const fz = Math.cos(f.heading);
    const target = new Vector3(f.x - fx * back, f.y + 5 - Math.sin(f.pitch) * 4, f.z - fz * back);
    target.y = Math.max(target.y, floorAt(target.x, target.z) + 2);
    camPos.current.lerp(target, 1 - Math.exp(-dt * 4));
    camLook.current.lerp(new Vector3(f.x + fx * 8, f.y + 1.5 + Math.sin(f.pitch) * 6, f.z + fz * 8), 1 - Math.exp(-dt * 6));
    state.camera.position.copy(camPos.current);
    state.camera.lookAt(camLook.current);

    onFrame?.({ x: f.x, y: f.y, z: f.z });

    function crash() {
      crashed.current = true;
      f.speed = 0;
      f.vy = 0;
      onCrash?.();
    }
  });

  return (
    <group ref={group}>
      <group ref={body}>
        <FlyingSleigh sackFill={sackFill} />
      </group>
    </group>
  );
}
