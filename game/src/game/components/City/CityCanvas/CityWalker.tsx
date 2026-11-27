// Santa on foot in the city: walk the streets, or the rooftops after landing the
// sleigh on one. Walls are solid (you can step up a kerb, not a house); you can hop
// down off a roof. Stand beside a chimney to drop a gift in, walk back to the sleigh
// to fly again. Same over-the-shoulder camera and controls as the village.
import { useEffect, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, type Group } from "three";
import type { Runtime } from "../../../../interface/Game";
import type { CityHouse } from "../../../../interface/World";
import type { CityIndex, Ladder } from "../../../../utils/city";
import { CAR_HALF, liveCars } from "./Cars";
import { useKeyboard } from "../../../../hooks/useKeyboard";
import { takeLook } from "../../../../lib/input";
import SantaModel from "../../Characters/SantaModel";
import { useMotion } from "../../Characters/motion";
import { FlyingSleigh } from "../../World/WorldCanvas/Landmarks/Sleigh";

export interface Pose {
  x: number;
  y: number;
  z: number;
  heading: number;
}

interface Props {
  runtime: RefObject<Runtime>;
  active: boolean;
  start: Pose;
  /** Where the sleigh is parked. */
  sleigh: Pose;
  index: CityIndex;
  /** One per house, up the front wall (see ladderOf). */
  ladders: Ladder[];
  delivered: Set<string>;
  /** Delivery night: look for chimneys. */
  deliveries: boolean;
  bounds: number;
  sackFill: number;
  onNearChimney: (house: CityHouse | null) => void;
  onNearSleigh: (near: boolean) => void;
  onFrame?: (p: { x: number; y: number; z: number }) => void;
}

const WALK = 6.5;
const RUN = 12;
const GRAVITY = 26;
const JUMP = 9.5;
/** Highest ledge you can just walk up (m). */
const STEP = 0.7;
const SHOULDER = 1.05;
const LOOK_AHEAD = 2.5;
const BOARD_RADIUS = 4.5;

function angleLerp(a: number, b: number, t: number) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * t;
}

export default function CityWalker(props: Props) {
  const {
    runtime,
    active,
    start,
    sleigh,
    index,
    ladders,
    delivered,
    deliveries,
    bounds,
    sackFill,
    onNearChimney,
    onNearSleigh,
    onFrame,
  } = props;
  const group = useRef<Group>(null);
  const keys = useKeyboard();
  const motion = useMotion();
  const gl = useThree((s) => s.gl);
  const vel = useRef({ x: 0, y: 0, z: 0 });
  const cam = useRef({
    pitch: 0.3,
    dist: 7,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });
  const camLook = useRef(new Vector3());
  const grounded = useRef(true);
  const jumpHeld = useRef(false);
  const lastChimney = useRef<string | null>(null);
  const lastSleigh = useRef(false);
  /** The ladder Santa is on, if any. */
  const climb = useRef<Ladder | null>(null);

  // step out of the sleigh
  useEffect(() => {
    const rt = runtime.current;
    rt.mode = "walk";
    Object.assign(rt.player, {
      x: start.x,
      y: start.y,
      z: start.z,
      heading: start.heading,
      speed: 0,
    });
    rt.camera.yaw = start.heading + Math.PI;
    vel.current = { x: 0, y: 0, z: 0 };
    grounded.current = true;
    climb.current = null;
    return () => {
      onNearChimney(null);
      onNearSleigh(false);
    };
  }, [start]); // eslint-disable-line react-hooks/exhaustive-deps

  // drag to orbit, wheel to zoom (same as the village)
  useEffect(() => {
    if (!active) return;
    const el = gl.domElement;
    const c = cam.current;
    const down = (e: PointerEvent) => {
      c.dragging = true;
      c.lastX = e.clientX;
      c.lastY = e.clientY;
    };
    const move = (e: PointerEvent) => {
      if (!c.dragging) return;
      runtime.current.camera.yaw -= (e.clientX - c.lastX) * 0.006;
      c.pitch = Math.min(
        1.25,
        Math.max(0.05, c.pitch + (e.clientY - c.lastY) * 0.004),
      );
      c.lastX = e.clientX;
      c.lastY = e.clientY;
    };
    const up = () => (c.dragging = false);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      c.dist = Math.min(20, Math.max(3.5, c.dist + e.deltaY * 0.01));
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

    let ix = 0;
    let iz = 0;
    let run = false;
    let jump = false;
    if (active) {
      if (k.has("KeyW") || k.has("ArrowUp")) iz += 1;
      if (k.has("KeyS") || k.has("ArrowDown")) iz -= 1;
      if (k.has("KeyA") || k.has("ArrowLeft")) ix -= 1;
      if (k.has("KeyD") || k.has("ArrowRight")) ix += 1;
      const look = takeLook();
      rt.camera.yaw -= look.dx * 0.0028;
      cam.current.pitch = Math.min(
        1.25,
        Math.max(0.05, cam.current.pitch + look.dy * 0.0022),
      );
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
    const yaw = rt.camera.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const speedWant = run ? RUN : WALK;
    const wantX = (fx * iz + rx * ix) * speedWant;
    const wantZ = (fz * iz + rz * ix) * speedWant;
    const blend = 1 - Math.exp(-(grounded.current ? 14 : 3) * dt);
    v.x += (wantX - v.x) * blend;
    v.z += (wantZ - v.z) * blend;

    // ------------------------------------------------------------ ladders
    if (!climb.current && active) {
      for (const l of ladders) {
        if (Math.abs(l.x - p.x) > 3 || Math.abs(l.z - p.z) > 3) continue;
        const into = wantX * l.inX + wantZ * l.inZ;
        // at the foot, walking into the wall: start climbing
        if (
          Math.hypot(l.x - p.x, l.z - p.z) < 1.2 &&
          into > 1 &&
          p.y < l.top - 1
        ) {
          climb.current = l;
          break;
        }
        // on the roof by the top, walking off the edge: climb down
        const tx = l.x + l.inX * 1.2;
        const tz = l.z + l.inZ * 1.2;
        if (
          Math.hypot(tx - p.x, tz - p.z) < 1.5 &&
          into < -1 &&
          p.y > l.top - 1.2
        ) {
          climb.current = l;
          p.y = l.top - 0.2;
          break;
        }
      }
    }
    const onLadder = climb.current;
    if (onLadder) {
      const l = onLadder;
      p.x = l.x;
      p.z = l.z;
      p.heading = l.heading;
      v.x = 0;
      v.z = 0;
      v.y = 0;
      grounded.current = true;
      const up = active
        ? (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) -
          (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0)
        : 0;
      p.y += up * 3.4 * dt;
      motion.current.speed = Math.abs(up) * 2.2;
      const foot = index.floorAt(l.x, l.z);
      if (jump && !jumpHeld.current) {
        // let go and hop back off the ladder
        climb.current = null;
        v.x = -l.inX * 4;
        v.z = -l.inZ * 4;
        v.y = 5;
        grounded.current = false;
      } else if (p.y >= l.top) {
        // over the edge and onto the roof
        climb.current = null;
        p.x = l.x + l.inX * 1.8;
        p.z = l.z + l.inZ * 1.8;
        p.y = index.floorAt(p.x, p.z);
      } else if (p.y <= foot) {
        p.y = foot;
        if (up < 0) climb.current = null;
      }
      jumpHeld.current = jump;
    }

    if (!onLadder) {
      // walls: try the full move, then slide along each axis
      const canStand = (x: number, z: number) =>
        index.floorAt(x, z) - p.y <= STEP;
      let nx = p.x + v.x * dt;
      let nz = p.z + v.z * dt;
      if (!canStand(nx, nz)) {
        if (canStand(nx, p.z)) {
          nz = p.z;
          v.z = 0;
        } else if (canStand(p.x, nz)) {
          nx = p.x;
          v.x = 0;
        } else {
          nx = p.x;
          nz = p.z;
          v.x = 0;
          v.z = 0;
        }
      }
      p.x = Math.max(-bounds, Math.min(bounds, nx));
      p.z = Math.max(-bounds, Math.min(bounds, nz));

      const ground = index.floorAt(p.x, p.z);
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
      } else if (p.y - ground > 0.6) {
        grounded.current = false; // stepped off a roof edge
        v.y = 0;
      } else {
        p.y = ground;
      }

      // parked cars are solid: slide around them
      if (p.y < 1.8) {
        for (const c of liveCars) {
          const ox = p.x - c.x;
          const oz = p.z - c.z;
          if (Math.abs(ox) > 4 || Math.abs(oz) > 4) continue;
          const along = ox * c.dx + oz * c.dz;
          const side = ox * c.dz - oz * c.dx;
          const reachW = CAR_HALF.w + 0.6;
          const reachL = CAR_HALF.l + 0.6;
          const overW = reachW - Math.abs(side);
          const overL = reachL - Math.abs(along);
          if (overW > 0 && overL > 0) {
            // push out the shorter way (off the side or off the bumper)
            if (overW < overL) {
              const push = (side >= 0 ? 1 : -1) * overW;
              p.x += c.dz * push;
              p.z -= c.dx * push;
            } else {
              const push = (along >= 0 ? 1 : -1) * overL;
              p.x += c.dx * push;
              p.z += c.dz * push;
            }
          }
        }
      }
    }

    const speed = Math.hypot(v.x, v.z);
    p.speed = onLadder ? 0 : speed;
    if (!onLadder && speed > 0.4 && len > 0)
      p.heading = angleLerp(
        p.heading,
        Math.atan2(v.x, v.z),
        Math.min(1, dt * 12),
      );
    if (!onLadder) motion.current.speed = speed;
    motion.current.airborne = !grounded.current;
    motion.current.talking = false;

    if (group.current) {
      group.current.position.set(p.x, p.y, p.z);
      group.current.rotation.y = p.heading;
    }

    // over-the-shoulder camera; roofs and walls pull it in
    const c = cam.current;
    const hx = Math.sin(yaw) * Math.cos(c.pitch);
    const hz = Math.cos(yaw) * Math.cos(c.pitch);
    const sx = p.x + rx * SHOULDER;
    const sz = p.z + rz * SHOULDER;
    let dist = c.dist;
    for (let d = 0.8; d <= c.dist; d += 0.5) {
      const y = p.y + 1.9 + Math.sin(c.pitch) * d;
      if (index.floorAt(sx + hx * d, sz + hz * d) > y - 0.3) {
        dist = Math.max(1.8, d - 0.5);
        break;
      }
    }
    const target = new Vector3(
      sx + hx * dist,
      p.y + 1.9 + Math.sin(c.pitch) * dist,
      sz + hz * dist,
    );
    state.camera.position.lerp(target, 1 - Math.exp(-dt * 10));
    camLook.current.lerp(
      new Vector3(
        sx - Math.sin(yaw) * LOOK_AHEAD,
        p.y + 1.75,
        sz - Math.cos(yaw) * LOOK_AHEAD,
      ),
      1 - Math.exp(-dt * 14),
    );
    state.camera.lookAt(camLook.current);

    // what's in reach
    const chimney = deliveries
      ? index.chimneyBeside(p.x, p.y, p.z, delivered)
      : null;
    if ((chimney?.house_id ?? null) !== lastChimney.current) {
      lastChimney.current = chimney?.house_id ?? null;
      onNearChimney(chimney);
    }
    const nearSleigh =
      Math.hypot(p.x - sleigh.x, p.z - sleigh.z) < BOARD_RADIUS &&
      Math.abs(p.y - sleigh.y) < 2.5;
    if (nearSleigh !== lastSleigh.current) {
      lastSleigh.current = nearSleigh;
      onNearSleigh(nearSleigh);
    }

    onFrame?.({ x: p.x, y: p.y, z: p.z });
  });

  return (
    <>
      <group ref={group}>
        <SantaModel motion={motion} sackFill={sackFill} />
      </group>
      {/* the sleigh, parked where it landed */}
      <group
        position={[sleigh.x, sleigh.y, sleigh.z]}
        rotation={[0, sleigh.heading, 0]}
      >
        <FlyingSleigh sackFill={sackFill} empty />
      </group>
    </>
  );
}
