// Where a wandering villager is at a given moment, as a pure function of the shared
// server clock. Every client computes the same answer, so a reindeer stands in the same
// spot on everyone's screen without sending villager positions over the network.
//
// Time is cut into fixed slots. In slot k the villager walks from waypoint k to
// waypoint k+1, then waits for the rest of the slot. Waypoints are seeded from
// (villager, k) and are always reachable from the hub in a straight line; when the
// direct walk between two of them is blocked, the route goes via the hub.
import type { Villager } from "../interface/World";
import { resolveCollisions, type ColliderGrid } from "./collision";
import { mulberry32 } from "./random";
import { isOnIce, LAKE } from "./terrain";

type P = { x: number; z: number };

export interface Pose {
  x: number;
  z: number;
  /** Direction of the last leg walked; null when this slot had no walk at all. */
  heading: number | null;
  /** Walking right now (drives the walk animation). */
  moving: boolean;
}

const STEP = 0.5;
/** Seconds of standing about added to every slot, on top of the longest possible walk. */
const REST = 4;

export function makeSchedule(opts: { villager: Villager; index: number; grid: ColliderGrid; radius: number; speed: number; skater: boolean }) {
  const { villager, index, grid, radius, speed, skater } = opts;
  const hub: P = skater ? { x: LAKE.x, z: LAKE.z } : { x: villager.home.x, z: villager.home.z };
  const reach = skater ? LAKE.r * 0.75 : villager.wander_radius;
  // the longest route is hub -> far edge -> hub -> far edge: 2 * reach out and back
  const slot = (reach * 2) / speed + REST;
  // stagger villagers so they do not all set off at once
  const phase = index * 3.7;

  const probe = { x: 0, z: 0 };
  const blocked = (x: number, z: number) => {
    if (skater) return !isOnIce(x, z);
    probe.x = x;
    probe.z = z;
    // a little margin: the walk is checked at STEP intervals, so it must not graze corners between samples
    return resolveCollisions(probe, radius + 0.25, grid);
  };
  const clear = (a: P, b: P) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / STEP);
    for (let i = 1; i <= n; i++) if (blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
    return true;
  };

  const points = new Map<number, P>();
  const waypoint = (k: number): P => {
    let p = points.get(k);
    if (p) return p;
    // integer hash of (villager, slot) -> seed; identical on every client
    const rand = mulberry32((Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(k | 0, 0x85ebca6b)) >>> 0);
    p = hub;
    for (let attempt = 0; attempt < 8; attempt++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * reach;
      const c = { x: hub.x + Math.cos(a) * r, z: hub.z + Math.sin(a) * r };
      if (clear(hub, c)) {
        p = c;
        break;
      }
    }
    points.set(k, p);
    if (points.size > 8) points.delete(points.keys().next().value!);
    return p;
  };

  const routes = new Map<number, P[]>();
  const route = (k: number): P[] => {
    let r = routes.get(k);
    if (r) return r;
    const a = waypoint(k);
    const b = waypoint(k + 1);
    r = clear(a, b) ? [a, b] : [a, hub, b];
    routes.set(k, r);
    if (routes.size > 4) routes.delete(routes.keys().next().value!);
    return r;
  };

  /** Pose at shared time `t` (seconds). */
  return (t: number): Pose => {
    const local = t + phase;
    const k = Math.floor(local / slot);
    const path = route(k);
    let left = (local - k * slot) * speed;
    let heading: number | null = null;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1];
      const b = path[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 1e-3) continue;
      heading = Math.atan2(b.x - a.x, b.z - a.z);
      if (left < len) {
        const f = left / len;
        return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, heading, moving: true };
      }
      left -= len;
    }
    const end = path[path.length - 1];
    return { x: end.x, z: end.z, heading, moving: false };
  };
}
