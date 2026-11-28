// Santa: third-person controller and follow camera.
//   WASD / arrows  move (relative to the camera)    Shift  run    Space  hop
//   drag the mouse to orbit, wheel to zoom, Q / R to turn the camera
// Ice on Glimmer Lake keeps your momentum. Walking over an item picks it up.
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, type Group } from "three";
import type { Runtime } from "../../../../interface/Game";
import type { Save } from "../../../../interface/Save";
import type { Spawn, World } from "../../../../interface/World";
import { blocksCamera, resolveCollisions, type Collider, type ColliderGrid } from "../../../../utils/collision";
import { groundAt, heightAt, isOnIce } from "../../../../utils/terrain";
import {
  CEILING_Y,
  closedDoorsNear,
  cottageAround,
  cottageFloorAt,
  doorInReach,
  FLOOR_Y,
  inRoom,
  type CottageInfo,
} from "../../../../utils/cottages";
import { useKeyboard } from "../../../../hooks/useKeyboard";
import { takeLook } from "../../../../lib/input";
import SantaModel from "../../Characters/SantaModel";
import { useMotion } from "../../Characters/motion";

interface Props {
  world: World;
  save: Save | null;
  runtime: RefObject<Runtime>;
  grid: ColliderGrid;
  /** Input and camera control (false on the title and finale screens). */
  active: boolean;
  visible: boolean;
  /** Ignore movement input (dialogue open). */
  locked: boolean;
  sackFill: number;
  onNearestChange: (villagerId: string | null) => void;
  onPickup: (spawn: Spawn) => void;
  /** Walk-in cottages: their floors, doors and rooms (the camera stays inside). */
  cottages?: CottageInfo[];
  /** The cottage door within reach (landmark id), or null. */
  onNearDoorChange?: (cottageId: string | null) => void;
}

const WALK = 6.5;
const RUN = 12;
const GRAVITY = 26;
const JUMP = 9.5;
const RADIUS = 0.6;
const TALK_RADIUS = 3.6;
const PICKUP_RADIUS = 1.9;
const VILLAGER_RADIUS = 0.5;
/** Sideways camera offset (m) for the over-the-shoulder view. */
const SHOULDER = 1.05;
/** How far ahead of Santa the camera aims (m). */
const LOOK_AHEAD = 2.5;

function angleLerp(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

const NO_COTTAGES: CottageInfo[] = [];

export default function Player({ world, save, runtime, grid, active, visible, locked, sackFill, onNearestChange, onPickup, cottages = NO_COTTAGES, onNearDoorChange }: Props) {
  const nearDoor = useRef<string | null>(null);
  const group = useRef<Group>(null);
  const keys = useKeyboard();
  const motion = useMotion();
  const gl = useThree((s) => s.gl);

  const vel = useRef({ x: 0, y: 0, z: 0 });
  const cam = useRef({ pitch: 0.24, dist: 6.5, effective: 6.5, dragging: false, lastX: 0, lastY: 0 });
  const camLook = useRef(new Vector3());
  const camPos = useRef(new Vector3());
  const nearest = useRef<string | null>(null);
  const grounded = useRef(true);
  const jumpHeld = useRef(false);

  const collected = useMemo(() => new Set(save?.collected_spawns ?? []), [save?.collected_spawns]);

  // mouse orbit + zoom
  useEffect(() => {
    if (!active) return;
    const el = gl.domElement;
    const c = cam.current;
    const down = (e: PointerEvent) => {
      c.dragging = true;
      c.lastX = e.clientX;
      c.lastY = e.clientY;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!c.dragging) return;
      runtime.current.camera.yaw -= (e.clientX - c.lastX) * 0.006;
      c.pitch = Math.min(1.25, Math.max(0.05, c.pitch + (e.clientY - c.lastY) * 0.004));
      c.lastX = e.clientX;
      c.lastY = e.clientY;
    };
    const up = (e: PointerEvent) => {
      c.dragging = false;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      c.dist = Math.min(18, Math.max(3.5, c.dist + e.deltaY * 0.01));
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [active, gl, runtime]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const rt = runtime.current;
    const p = rt.player;
    const k = keys.current;
    const v = vel.current;
    if (rt.mode === "ride") return; // a passenger in someone's sleigh: RideAlong owns the pose

    // -------------------------------------------------------------- input
    let ix = 0;
    let iz = 0;
    let run = false;
    let jump = false;
    if (active && !locked) {
      if (k.has("KeyW") || k.has("ArrowUp")) iz += 1;
      if (k.has("KeyS") || k.has("ArrowDown")) iz -= 1;
      if (k.has("KeyA") || k.has("ArrowLeft")) ix -= 1;
      if (k.has("KeyD") || k.has("ArrowRight")) ix += 1;
      // mouse-aim (locked cursor) and touch look-drag
      const look = takeLook();
      rt.camera.yaw -= look.dx * 0.0028;
      cam.current.pitch = Math.min(1.25, Math.max(0.05, cam.current.pitch + look.dy * 0.0022));
      if (k.has("KeyQ")) rt.camera.yaw += dt * 2.2;
      if (k.has("KeyR")) rt.camera.yaw -= dt * 2.2;
      run = k.has("ShiftLeft") || k.has("ShiftRight");
      jump = k.has("Space");
    }
    const len = Math.hypot(ix, iz);
    if (len > 0) {
      ix /= len;
      iz /= len;
    }

    // camera-relative direction: forward = away from the camera
    const yaw = rt.camera.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const wantX = (fx * iz + rx * ix) * (run ? RUN : WALK);
    const wantZ = (fz * iz + rz * ix) * (run ? RUN : WALK);

    // -------------------------------------------------------- horizontal
    p.onIce = isOnIce(p.x, p.z);
    const traction = !grounded.current ? 2.5 : p.onIce ? (len > 0 ? 1.4 : 0.35) : 14;
    const blend = 1 - Math.exp(-traction * dt);
    v.x += (wantX - v.x) * blend;
    v.z += (wantZ - v.z) * blend;

    const next = { x: p.x + v.x * dt, z: p.z + v.z * dt };

    // villagers are solid too
    const bodies: Collider[] = [];
    for (const [, o] of rt.villagers) {
      if (Math.abs(o.x - next.x) < 4 && Math.abs(o.z - next.z) < 4) {
        bodies.push({ kind: "circle", x: o.x, z: o.z, r: VILLAGER_RADIUS });
      }
    }
    // shut cottage doors are solid; open ones let you in
    bodies.push(...closedDoorsNear(cottages, next.x, next.z));
    const before = { ...next };
    if (resolveCollisions(next, RADIUS, grid, bodies) && p.onIce) {
      // bounce a little off things on the ice
      v.x += (next.x - before.x) / Math.max(dt, 1e-3) * 0.5;
      v.z += (next.z - before.z) / Math.max(dt, 1e-3) * 0.5;
    }

    // steep slopes: you cannot climb the valley walls
    const b = world.bounds;
    next.x = Math.max(-b, Math.min(world.bounds_east ?? b, next.x));
    next.z = Math.max(-b, Math.min(b, next.z));
    const rise = heightAt(next.x, next.z) - heightAt(p.x, p.z);
    const run2d = Math.hypot(next.x - p.x, next.z - p.z);
    const onFloor = cottageFloorAt(cottages, next.x, next.z) !== null; // a cottage floor is flat
    if (!onFloor && run2d > 1e-4 && rise / run2d > 1.6) {
      next.x = p.x;
      next.z = p.z;
      v.x *= 0.3;
      v.z *= 0.3;
    }
    p.x = next.x;
    p.z = next.z;

    // ---------------------------------------------------------- vertical
    const ground = cottageFloorAt(cottages, p.x, p.z) ?? groundAt(p.x, p.z);
    if (grounded.current && jump && !jumpHeld.current) {
      v.y = JUMP;
      grounded.current = false;
    }
    jumpHeld.current = jump;
    if (!grounded.current) {
      v.y -= GRAVITY * dt;
      p.y += v.y * dt;
      if (p.y <= ground) {
        p.y = ground;
        v.y = 0;
        grounded.current = true;
      }
    } else {
      // follow the ground; leave it if it drops away quickly
      if (p.y - ground > 0.6) grounded.current = false;
      else p.y = ground;
    }

    const speed = Math.hypot(v.x, v.z);
    p.speed = speed;
    if (speed > 0.4 && len > 0) p.heading = angleLerp(p.heading, Math.atan2(v.x, v.z), Math.min(1, dt * 12));

    motion.current.speed = p.onIce && len === 0 ? 0 : speed;
    motion.current.airborne = !grounded.current;
    motion.current.talking = locked && active;

    if (group.current) {
      group.current.position.set(p.x, p.y, p.z);
      group.current.rotation.y = p.heading;
      group.current.visible = visible;
    }

    if (!active) {
      rt.occludedTrees.clear();
      return;
    }

    // ------------------------------------------------------------ camera
    const c = cam.current;
    // pull the camera in until nothing (canopy, wall) is in the way
    const hx = Math.sin(yaw) * Math.cos(c.pitch);
    const hz = Math.cos(yaw) * Math.cos(c.pitch);
    // over-the-shoulder (GTA-style): orbit a point to Santa's right, so he stands
    // left of centre and the view ahead stays clear
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    let sx = p.x + rightX * SHOULDER;
    let sz = p.z + rightZ * SHOULDER;
    // inside a cottage the camera stays in the room: it pulls in to the nearest wall
    // and keeps under the ceiling, so the walls never block the view
    const room = cottageAround(cottages, p.x, p.z);
    if (room && !inRoom(room, sx, sz, 0.3)) {
      sx = p.x;
      sz = p.z;
    }
    // walk out along the sightline: walls and trunks pull the camera in,
    // canopies in the way are collected and hidden by <Forest>
    let dist = c.dist;
    const hidden = rt.occludedTrees;
    hidden.clear();
    if (room) {
      for (let d = 0.3; d <= c.dist; d += 0.15) {
        if (!inRoom(room, sx + hx * d, sz + hz * d, 0.3)) {
          dist = Math.max(0.45, d - 0.15);
          break;
        }
      }
    } else {
      for (let d = 0.8; d <= c.dist; d += 0.6) {
        if (blocksCamera(sx + hx * d, sz + hz * d, grid, hidden)) {
          dist = Math.max(2.5, d - 0.6);
          break;
        }
      }
    }
    // ease back out instead of snapping, so the view does not pump between trees
    c.effective = dist < c.effective ? dist : c.effective + (dist - c.effective) * Math.min(1, dt * 3);
    dist = c.effective;
    const target = camPos.current.set(
      sx + hx * dist,
      p.y + 1.9 + Math.sin(c.pitch) * dist,
      sz + hz * dist,
    );
    const floor = room ? room.floorY + 0.5 : heightAt(target.x, target.z) + 0.8;
    if (target.y < floor) target.y = floor;
    if (room) target.y = Math.min(target.y, room.floorY + (CEILING_Y - FLOOR_Y) * room.sy - 0.35);
    const follow = 1 - Math.exp(-dt * 10);
    state.camera.position.lerp(target, follow);
    // aim point: beside the shoulder and a little ahead, so the frame leads the way
    camLook.current.lerp(
      new Vector3(sx - Math.sin(yaw) * LOOK_AHEAD, p.y + 1.75, sz - Math.cos(yaw) * LOOK_AHEAD),
      1 - Math.exp(-dt * 14),
    );
    state.camera.lookAt(camLook.current);

    // ------------------------------------------------------- interaction
    let best: string | null = null;
    let bestD = TALK_RADIUS;
    for (const [id, o] of rt.villagers) {
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
    if (best !== nearest.current) {
      nearest.current = best;
      onNearestChange(best);
    }

    const door = doorInReach(cottages, p.x, p.z);
    if (door !== nearDoor.current) {
      nearDoor.current = door;
      onNearDoorChange?.(door);
    }

    if (save) {
      for (const s of world.spawns) {
        if (collected.has(s.spawn_id) || rt.pendingPickups.has(s.spawn_id)) continue;
        if (Math.abs(s.x - p.x) > PICKUP_RADIUS || Math.abs(s.z - p.z) > PICKUP_RADIUS) continue;
        if (Math.hypot(s.x - p.x, s.z - p.z) < PICKUP_RADIUS && p.y - groundAt(s.x, s.z) < 2.5) onPickup(s);
      }
    }
  });

  return (
    <group ref={group}>
      <SantaModel motion={motion} sackFill={sackFill} />
    </group>
  );
}
