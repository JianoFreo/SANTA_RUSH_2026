// Elf cottages you can walk into. One place decides each cottage's look (from its seed),
// where its door is, how high its floor sits and which walls are solid, so the model,
// the collisions, the camera and the door prompt all agree.
//
// Local space (before the cottage's scale): the house body is 7 x 6 (x -3.5..3.5,
// z -3..3), walls 0.2 thick, the floor at y 0.24, the ceiling at y 4.3. The door is
// in the front (+z) wall. World = rotate(l.rotation) of (local * scale), like three.js.
import type { Landmark, World } from "../interface/World";
import type { Collider } from "./collision";
import { mulberry32 } from "./random";
import { heightAt } from "./terrain";

const WALLS = ["#e8d9bd", "#e3d2c2", "#d9c9a8", "#ece2cf", "#d6c3b0"];

export const WALL_T = 0.2;
export const FLOOR_Y = 0.24;
export const CEILING_Y = 4.3;
/** Width of the door panel (local units). */
export const DOOR_W = 1.6;
/** The opening the walls leave: wider than the panel so Santa never snags on the jambs. */
const DOOR_GAP = 2.0;
/** How close (m) Santa must be to the doorway to open or close it. */
export const DOOR_REACH = 2.1;

/** Stable small integer from a landmark id, so each building keeps its own quirks. */
export const seedOf = (id: string) => [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 9973, 7);

/** The look of one cottage. The draw order of the random numbers must never change. */
export function cottageVariant(seed: number) {
  const r = mulberry32(seed * 7919 + 3);
  return {
    wide: 0.9 + r() * 0.22,
    tall: 0.92 + r() * 0.18,
    lean: (r() - 0.5) * 0.03,
    sag: 0.06 + r() * 0.16,
    wall: WALLS[Math.floor(r() * WALLS.length)],
    chimneySide: r() < 0.5 ? -1 : 1,
    chimneyTall: 2.2 + r() * 1.2,
    door: (r() - 0.5) * 1.6,
    leftWindow: r() < 0.75,
    rightWindow: r() < 0.85,
    sideWindow: r() < 0.6,
    attic: r() < 0.55,
    roofShift: (r() - 0.5) * 0.4,
  };
}
export type CottageVariant = ReturnType<typeof cottageVariant>;

export interface CottageInfo {
  id: string;
  x: number;
  z: number;
  cos: number;
  sin: number;
  /** Scale on local x, y, z. */
  sx: number;
  sy: number;
  sz: number;
  /** Ground level the cottage is built at (its highest footprint point, so no snow pokes through the floor). */
  base: number;
  /** World height of the floor Santa stands on inside. */
  floorY: number;
  /** How far the stone plinth reaches below its top (local units), down to the lowest ground. */
  plinthDepth: number;
  /** Steps up to the door: how many, and each one's height (local units). */
  steps: { n: number; h: number };
  variant: CottageVariant;
  /** Wall and woodpile colliders (static). */
  walls: Collider[];
  /** The closed door (only solid while it is shut). */
  door: Collider;
  /** World point in the middle of the doorway. */
  doorX: number;
  doorZ: number;
}

/** Local (x, z) -> world, for a cottage at (cx, cz) turned by `rot`. */
function toWorld(cx: number, cz: number, cos: number, sin: number, lx: number, lz: number) {
  return { x: cx + lx * cos + lz * sin, z: cz - lx * sin + lz * cos };
}

/** The cottage's build height: the highest ground under its plinth. */
export function cottageBase(l: Landmark): number {
  const v = cottageVariant(seedOf(l.landmark_id));
  const s = l.size ?? 1;
  const sx = s * v.wide;
  const cos = Math.cos(l.rotation);
  const sin = Math.sin(l.rotation);
  let top = -Infinity;
  for (const fx of [-3.7, 0, 3.7]) {
    for (const fz of [-3.2, 0, 3.2]) {
      const p = toWorld(l.x, l.z, cos, sin, fx * sx, fz * s);
      top = Math.max(top, heightAt(p.x, p.z));
    }
  }
  return top + 0.03;
}

function box(c: { x: number; z: number; cos: number; sin: number; sx: number; sz: number }, lx: number, lz: number, hw: number, hd: number): Collider {
  const p = toWorld(c.x, c.z, c.cos, c.sin, lx * c.sx, lz * c.sz);
  return { kind: "box", x: p.x, z: p.z, hw: hw * c.sx, hd: hd * c.sz, cos: c.cos, sin: c.sin };
}

export function buildCottage(l: Landmark): CottageInfo {
  const variant = cottageVariant(seedOf(l.landmark_id));
  const s = l.size ?? 1;
  const c = {
    x: l.x,
    z: l.z,
    cos: Math.cos(l.rotation),
    sin: Math.sin(l.rotation),
    sx: s * variant.wide,
    sy: s * variant.tall,
    sz: s,
  };
  const base = cottageBase(l);
  const half = WALL_T / 2;
  const dx = variant.door;
  const gapL = dx - DOOR_GAP / 2;
  const gapR = dx + DOOR_GAP / 2;
  const walls: Collider[] = [
    box(c, 0, -3 + half, 3.5, half), // back
    box(c, -3.5 + half, 0, half, 3), // left
    box(c, 3.5 - half, 0, half, 3), // right
    box(c, (-3.5 + gapL) / 2, 3 - half, (gapL + 3.5) / 2, half), // front, left of the door
    box(c, (gapR + 3.5) / 2, 3 - half, (3.5 - gapR) / 2, half), // front, right of the door
    // the woodpile against the outside wall
    box(c, -variant.chimneySide * 3.9, -1.6, 0.35, 1.0),
    // furniture (matches the layout in Landmarks/Cottage.tsx); the middle stays clear
    // so there is always a way in from the door
    box(c, variant.chimneySide * 1.9, -2.45, 1.0, 0.35), // fireplace
    box(c, -variant.chimneySide * 2.3, -1.7, 0.75, 1.05), // bed
    box(c, -variant.chimneySide * 1.7, 0.55, 0.6, 0.6), // table
    box(c, variant.chimneySide * 2.1, -0.7, 0.45, 0.45), // armchair
    box(c, variant.chimneySide * 2.6, 2.2, 0.5, 0.5), // tree
    box(c, -variant.chimneySide * 3.05, 1.9, 0.2, 0.7), // toy shelf
  ];
  const doorMid = toWorld(c.x, c.z, c.cos, c.sin, dx * c.sx, 3 * c.sz);

  // the plinth reaches down to the lowest ground under it, so it never floats
  let low = Infinity;
  for (const fx of [-3.7, 0, 3.7]) {
    for (const fz of [-3.2, 0, 3.2]) {
      const p = toWorld(c.x, c.z, c.cos, c.sin, fx * c.sx, fz * c.sz);
      low = Math.min(low, heightAt(p.x, p.z));
    }
  }
  // steps from the ground in front of the door up to the plinth top (y 0.2), each ~0.22 high
  const stepFoot = toWorld(c.x, c.z, c.cos, c.sin, dx * c.sx, (3.2 + 0.6) * c.sz);
  const rise = Math.max(0.2, (base + 0.2 * c.sy - heightAt(stepFoot.x, stepFoot.z)) / c.sy);
  const n = Math.max(1, Math.ceil(rise / 0.22));

  return {
    id: l.landmark_id,
    ...c,
    base,
    floorY: base + FLOOR_Y * c.sy,
    plinthDepth: (base - low) / c.sy + 0.4,
    steps: { n, h: rise / n },
    variant,
    walls,
    door: box(c, dx, 3 - half, DOOR_GAP / 2, half),
    doorX: doorMid.x,
    doorZ: doorMid.z,
  };
}

export function buildCottages(world: World): CottageInfo[] {
  return world.landmarks.filter((l) => l.type === "cottage").map(buildCottage);
}

/** World -> the cottage's local, unscaled (x, z). */
export function toLocal(c: CottageInfo, x: number, z: number) {
  const dx = x - c.x;
  const dz = z - c.z;
  return { lx: (dx * c.cos - dz * c.sin) / c.sx, lz: (dx * c.sin + dz * c.cos) / c.sz };
}

/** Depth of one door step (local units). */
export const STEP_D = 0.4;

/** The floor height if (x, z) is on a cottage's plinth, inside it or on its door steps, else null. */
export function cottageFloorAt(cottages: CottageInfo[], x: number, z: number): number | null {
  for (const c of cottages) {
    if (Math.abs(x - c.x) > 10 || Math.abs(z - c.z) > 10) continue;
    const { lx, lz } = toLocal(c, x, z);
    if (Math.abs(lx) <= 3.7 && Math.abs(lz) <= 3.2) return c.floorY;
    // the steps in front of the door, highest first
    if (Math.abs(lx - c.variant.door) <= 1.1 && lz > 3.2 && lz < 3.2 + c.steps.n * STEP_D) {
      const i = Math.floor((lz - 3.2) / STEP_D);
      const top = c.base + (0.2 - i * c.steps.h) * c.sy;
      return Math.max(top, heightAt(x, z));
    }
  }
  return null;
}

/** The cottage whose room (x, z) is inside, if any. */
export function cottageAround(cottages: CottageInfo[], x: number, z: number): CottageInfo | null {
  for (const c of cottages) {
    if (Math.abs(x - c.x) > 9 || Math.abs(z - c.z) > 9) continue;
    const { lx, lz } = toLocal(c, x, z);
    if (Math.abs(lx) < 3.5 - WALL_T && Math.abs(lz) < 3 - WALL_T) return c;
  }
  return null;
}

/** Inside the room with `margin` (local units) to spare from every wall. */
export function inRoom(c: CottageInfo, x: number, z: number, margin: number): boolean {
  const { lx, lz } = toLocal(c, x, z);
  return Math.abs(lx) < 3.5 - WALL_T - margin && Math.abs(lz) < 3 - WALL_T - margin;
}

// ------------------------------------------------------------------- doors
// Doors are shared: the server keeps which are open and tells every player. A toggle
// shows at once here and is sent on; the server's next world update confirms it.
const openDoors = new Set<string>();
const listeners = new Set<() => void>();
let sendDoor: ((id: string, open: boolean) => void) | null = null;

export const isDoorOpen = (id: string) => openDoors.has(id);

function changed() {
  for (const fn of listeners) fn();
}

export function toggleDoor(id: string) {
  const open = !openDoors.has(id);
  if (open) openDoors.add(id);
  else openDoors.delete(id);
  sendDoor?.(id, open);
  changed();
}

/** Where toggles go (the realtime connection), or null when offline. */
export function setDoorSender(fn: ((id: string, open: boolean) => void) | null) {
  sendDoor = fn;
}

/** The server's word on which doors are open. */
export function setOpenDoors(ids: string[]) {
  const next = new Set(ids);
  if (next.size === openDoors.size && ids.every((id) => openDoors.has(id))) return;
  openDoors.clear();
  for (const id of next) openDoors.add(id);
  changed();
}

/** Re-render when any door opens or closes (for the HUD prompt). */
export function onDoorsChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Closed doors near (x, z), to add to the collision pass. */
export function closedDoorsNear(cottages: CottageInfo[], x: number, z: number): Collider[] {
  const out: Collider[] = [];
  for (const c of cottages) {
    if (!openDoors.has(c.id) && Math.abs(c.doorX - x) < 6 && Math.abs(c.doorZ - z) < 6) out.push(c.door);
  }
  return out;
}

/** The door within reach of (x, z), if any. */
export function doorInReach(cottages: CottageInfo[], x: number, z: number): string | null {
  let best: string | null = null;
  let bestD = DOOR_REACH;
  for (const c of cottages) {
    const d = Math.hypot(c.doorX - x, c.doorZ - z);
    if (d < bestD) {
      bestD = d;
      best = c.id;
    }
  }
  return best;
}
