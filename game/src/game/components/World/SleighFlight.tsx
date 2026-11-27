// Flying the sleigh like a plane (arcade).
//   Space / Shift  throttle up / down (on the ground Shift also brakes)
//   A / D          bank -> turn (on the ground: steer)
//   W / S          pull up / push down
//   Mouse (once Ctrl captures it) moves an aim point; the sleigh banks and
//   pitches toward it by itself, like a mouse-aim flight game. Keys override it.
// Take off: throttle up along a runway, pull up once fast enough (it also lifts
// off by itself a little faster). Land: touch down gently; a hard hit is a crash.
// Too slow in the air and the sleigh stalls: the nose drops and it sinks.
import { useEffect, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Group, type Mesh } from "three";
import type { FlightStart, Runtime } from "../../../interface/Game";
import { useKeyboard } from "../../../hooks/useKeyboard";
import { flightStick, takeLook } from "../../../lib/input";
import { FlyingSleigh } from "./WorldCanvas/Landmarks/Sleigh";

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };

interface Props {
  runtime: RefObject<Runtime>;
  /** Accept input (false while a dialog or summary is open). */
  active: boolean;
  start: FlightStart;
  /** Highest solid surface under (x, z): ground, roofs... */
  floorAt: (x: number, z: number) => number;
  ceiling: number;
  /** Half-size of a square around the origin, or an explicit box. */
  bounds: number | Box;
  sackFill: number;
  /** Every frame, with the current position (portal checks, gift sight...). */
  onFrame?: (p: { x: number; y: number; z: number }) => void;
  /** Hit the ground or a wall too hard. */
  onCrash?: () => void;
}

export const MAX_SPEED = 38;
export const TAKEOFF_SPEED = 13;
export const STALL_SPEED = 9;
const GRAVITY = 9.8;
/** Radians of aim per pixel of mouse movement. */
const AIM_SENSITIVITY = 0.0028;
/** Chase camera, matching the walking camera's slightly-above, over-the-shoulder angle. */
const CAM_PITCH = 0.24;
const CAM_DIST = 11;
const CAM_SHOULDER = 2.2;
const CAM_HEIGHT = 2.2;
const CAM_LOOK_AHEAD = 8;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const shiftDown = (k: Set<string>) => k.has("ShiftLeft") || k.has("ShiftRight") || k.has("KeyC");

export default function SleighFlight({ runtime, active, start, floorAt, ceiling, bounds, sackFill, onFrame, onCrash }: Props) {
  const group = useRef<Group>(null);
  const body = useRef<Group>(null);
  const reticle = useRef<Mesh>(null);
  const keys = useKeyboard();
  const camPos = useRef(new Vector3());
  const camLook = useRef(new Vector3());
  const crashed = useRef(false);
  /** Where the mouse points: a direction the sleigh steers toward. */
  const aim = useRef({ yaw: start.heading, pitch: 0 });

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
    aim.current = { yaw: start.heading, pitch: start.onGround ? 0 : 0.05 };
    camPos.current.set(start.x - Math.sin(start.heading) * CAM_DIST, start.y + CAM_HEIGHT + 2.5, start.z - Math.cos(start.heading) * CAM_DIST);
    camLook.current.set(start.x, start.y + CAM_HEIGHT, start.z);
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
    const am = aim.current;

    // ------------------------------------------------------------------ input
    let bankIn = 0;
    let pitchIn = 0;
    let keyBank = false;
    let keyPitch = false;
    if (active && !crashed.current) {
      if (k.has("Space")) f.throttle = Math.min(1, f.throttle + 0.8 * dt);
      if (shiftDown(k)) f.throttle = Math.max(0, f.throttle - 0.9 * dt);
      if (k.has("KeyA") || k.has("ArrowLeft")) bankIn += 1;
      if (k.has("KeyD") || k.has("ArrowRight")) bankIn -= 1;
      if (k.has("KeyW") || k.has("ArrowUp")) pitchIn += 1;
      if (k.has("KeyS") || k.has("ArrowDown")) pitchIn -= 1;
      // the touch flight stick is analog: a small push banks gently
      if (Math.abs(flightStick.bank) > 0.05) bankIn = flightStick.bank;
      if (Math.abs(flightStick.pitch) > 0.05) pitchIn = flightStick.pitch;
      keyBank = bankIn !== 0;
      keyPitch = pitchIn !== 0;
      // mouse aim: move the aim point, the autopilot below flies toward it
      am.yaw -= look.dx * AIM_SENSITIVITY;
      am.pitch = clamp(am.pitch - look.dy * AIM_SENSITIVITY, -0.6, 0.75);
    }
    // keys win: while you fly with keys the aim point just follows the sleigh
    if (keyBank) am.yaw = f.heading + f.roll * 0.6;
    if (keyPitch) am.pitch = f.pitch;
    // the aim never swings behind the sleigh
    am.yaw = f.heading + clamp(wrap(am.yaw - f.heading), -1.4, 1.4);
    const aimOff = wrap(am.yaw - f.heading);
    if (!keyBank) bankIn = clamp(aimOff * 2.2, -1, 1);
    if (!keyPitch && !f.onGround) pitchIn = clamp((am.pitch - f.pitch) * 3, -1, 1);
    if (!keyPitch && f.onGround && am.pitch > 0.1) pitchIn = 1;

    if (f.onGround) {
      // ---------------------------------------------------------- rolling
      const target = f.throttle * MAX_SPEED;
      f.speed += (target - f.speed) * 0.45 * dt;
      f.speed -= 1.2 * dt; // rolling friction
      if (f.throttle < 0.05) f.speed -= 5 * dt; // throttle closed: wheel brakes
      if (active && shiftDown(k) && f.throttle === 0) f.speed -= 14 * dt; // brakes
      f.speed = Math.max(0, f.speed);
      f.heading += bankIn * 0.9 * dt * Math.min(1, f.speed / 5);
      f.pitch += (0 - f.pitch) * Math.min(1, dt * 6);
      f.roll += (0 - f.roll) * Math.min(1, dt * 6);
      const gx = f.x + Math.sin(f.heading) * f.speed * dt;
      const gz = f.z + Math.cos(f.heading) * f.speed * dt;
      const floorNext = floorAt(gx, gz);
      if (floorNext - f.y > 1.2) {
        // rolled into a wall or a chimney: a bump at taxi speed, a crash when fast
        if (f.speed > 7) {
          crash();
          return;
        }
        f.speed = 0;
      } else {
        f.x = gx;
        f.z = gz;
        if (f.y - floorNext > 1) {
          // rolled off a roof edge: now we're flying (or falling, if too slow)
          f.onGround = false;
        } else {
          f.y = floorNext;
        }
      }
      f.vy = 0;
      // lift off: pull up past take-off speed, or it rotates by itself a bit faster
      if ((f.speed >= TAKEOFF_SPEED && pitchIn > 0.2) || f.speed >= TAKEOFF_SPEED + 7) {
        f.onGround = false;
        f.pitch = Math.max(0.25, am.pitch);
        am.pitch = Math.max(am.pitch, 0.25);
        f.y += 0.6;
      }
    } else {
      // ----------------------------------------------------------- flying
      f.roll += (bankIn * 0.8 - f.roll) * Math.min(1, dt * 3);
      f.pitch = clamp(f.pitch + pitchIn * 1.5 * dt, -0.8, 0.85);
      f.heading += f.roll * 1.4 * dt * (0.55 + 0.45 * Math.min(1, f.speed / MAX_SPEED));

      const target = f.throttle * MAX_SPEED;
      f.speed += (target - f.speed) * 0.45 * dt - Math.sin(f.pitch) * GRAVITY * 0.25 * dt;
      f.speed = clamp(f.speed, 0, MAX_SPEED * 1.3);

      // lift fades below stall speed: the nose drops and the sleigh sinks
      const lift = Math.min(1, f.speed / STALL_SPEED);
      if (lift < 1) {
        f.pitch -= (1 - lift) * 0.9 * dt;
        am.pitch = Math.min(am.pitch, f.pitch);
      }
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
      if (f.y >= ceiling) {
        f.pitch = Math.min(f.pitch, 0);
        am.pitch = Math.min(am.pitch, 0);
      }

      // touchdown
      if (f.y <= floorHere + 0.4) {
        const gentle = f.vy > -6 && f.pitch > -0.35 && Math.abs(f.roll) < 0.45 && f.speed < MAX_SPEED * 0.95;
        if (!gentle) {
          crash();
          return;
        }
        f.onGround = true;
        f.y = floorHere;
        f.pitch = 0;
        f.roll = 0;
        f.vy = 0;
        am.pitch = 0;
      }
    }

    // stay inside the world
    const box: Box = typeof bounds === "number" ? { minX: -bounds, maxX: bounds, minZ: -bounds, maxZ: bounds } : bounds;
    if (f.x < box.minX || f.x > box.maxX || f.z < box.minZ || f.z > box.maxZ) {
      f.x = clamp(f.x, box.minX, box.maxX);
      f.z = clamp(f.z, box.minZ, box.maxZ);
      f.heading += Math.PI * dt; // swing back toward the middle
      am.yaw = f.heading;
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

    // chase camera: the same low over-the-shoulder angle as walking (GTA-style),
    // behind the aim direction so you look where you're steering
    const fx = Math.sin(am.yaw);
    const fz = Math.cos(am.yaw);
    const sx = f.x - fz * CAM_SHOULDER; // shoulder point, to the sleigh's right
    const sz = f.z + fx * CAM_SHOULDER;
    const back = CAM_DIST + f.speed * 0.08;
    const camPitch = CAM_PITCH - am.pitch * 0.5; // aiming up drops the camera so you can see up
    const target = new Vector3(
      sx - fx * Math.cos(camPitch) * back,
      f.y + CAM_HEIGHT + Math.sin(camPitch) * back,
      sz - fz * Math.cos(camPitch) * back,
    );
    target.y = Math.max(target.y, floorAt(target.x, target.z) + 1.5);
    camPos.current.lerp(target, 1 - Math.exp(-dt * 5));
    camLook.current.lerp(
      new Vector3(sx + fx * CAM_LOOK_AHEAD, f.y + CAM_HEIGHT - 0.2 + Math.sin(am.pitch) * CAM_LOOK_AHEAD, sz + fz * CAM_LOOK_AHEAD),
      1 - Math.exp(-dt * 8),
    );
    state.camera.position.copy(camPos.current);
    state.camera.lookAt(camLook.current);

    // the aim reticle, out ahead where the mouse points
    if (reticle.current) {
      const r = reticle.current;
      const cp = Math.cos(am.pitch);
      r.position.set(f.x + fx * cp * 45, f.y + 1 + Math.sin(am.pitch) * 45, f.z + fz * cp * 45);
      r.lookAt(state.camera.position);
      r.visible = !f.onGround || Math.abs(aimOff) > 0.05;
    }

    onFrame?.({ x: f.x, y: f.y, z: f.z });

    function crash() {
      crashed.current = true;
      f.speed = 0;
      f.vy = 0;
      onCrash?.();
    }
  });

  return (
    <>
      <group ref={group}>
        <group ref={body}>
          <FlyingSleigh sackFill={sackFill} />
        </group>
      </group>
      <mesh ref={reticle} visible={false} renderOrder={10}>
        <ringGeometry args={[0.9, 1.15, 32]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.75} depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  );
}
