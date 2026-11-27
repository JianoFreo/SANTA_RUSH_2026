// City rules shared with the server (server/src/seed/city.seed.ts).
import type { CityHouse, CityWatchtower } from "../interface/World";

/** Kids are awake (window lit) at server time t (seconds). Must match the server. */
export function kidsAwake(house: CityHouse, t: number): boolean {
  return Math.sin(t * 0.21 + house.awake_phase) > 0.62;
}

export const SPOT_RADIUS = 7;
/** Above this height the searchlights cannot pick out the sleigh. */
export const SPOT_CEILING = 32;

/** Where a tower's searchlight hits the ground at time t. */
export function towerSpot(tower: CityWatchtower, t: number): { x: number; z: number; angle: number } {
  const angle = tower.phase + t * tower.speed;
  const dist = tower.reach * (0.45 + 0.4 * Math.sin(t * 0.37 + tower.phase));
  return { x: tower.x + Math.cos(angle) * dist, z: tower.z + Math.sin(angle) * dist, angle };
}

/** Half the chimney stack's width (m). */
export const CHIMNEY_HALF = 0.85;

/** Gable rise used by both the renderer and the flight floor. */
export function roofRise(house: CityHouse): number {
  return house.roof === "gable" ? Math.min(house.width, house.depth) * 0.25 : 0.3;
}

/** Highest solid surface under (x, z): street level, a roof, or a chimney top. */
export function cityFloorAt(houses: CityHouse[], x: number, z: number): number {
  let top = 0;
  for (const h of houses) {
    const dx = x - h.x;
    const dz = z - h.z;
    if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue;
    const cos = Math.cos(h.rotation);
    const sin = Math.sin(h.rotation);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    const hw = h.width / 2 + 0.4;
    const hd = h.depth / 2 + 0.4;
    if (Math.abs(lx) < hw && Math.abs(lz) < hd) {
      const rise = h.roof === "gable" ? roofRise(h) * (1 - Math.min(1, Math.abs(lz) / (h.depth / 2))) : roofRise(h);
      top = Math.max(top, h.height + rise);
    }
    if (Math.hypot(x - h.chimney.x, z - h.chimney.z) < CHIMNEY_HALF + 0.2) top = Math.max(top, h.chimney.top);
  }
  return top;
}

/** The undelivered chimney the sleigh is lined up over, if any. */
export const CHIMNEY_REACH = 4.5;
export function chimneyInReach(houses: CityHouse[], delivered: Set<string>, p: { x: number; y: number; z: number }): CityHouse | null {
  let best: CityHouse | null = null;
  let bestD = CHIMNEY_REACH;
  for (const h of houses) {
    if (delivered.has(h.house_id)) continue;
    const d = Math.hypot(p.x - h.chimney.x, p.z - h.chimney.z);
    if (d < bestD && p.y >= h.chimney.top - 1.5 && p.y <= h.chimney.top + 8) {
      best = h;
      bestD = d;
    }
  }
  return best;
}

// ---------------------------------------------------------------- fast lookups
const CELL = 24;

export interface CityIndex {
  /** Highest solid surface under (x, z): street, roof or chimney top. */
  floorAt: (x: number, z: number) => number;
  /** A chimney whose opening catches a gift at (x, y, z), if any (skips delivered). */
  chimneyCatch: (x: number, y: number, z: number, delivered: Set<string>) => CityHouse | null;
  /** On foot: the undelivered chimney Santa is standing beside on a roof, if any. */
  chimneyBeside: (x: number, y: number, z: number, delivered: Set<string>) => CityHouse | null;
}

/** On foot, how close to a chimney (m, horizontally) Santa must stand to drop a gift in. */
export const ON_FOOT_REACH = 2.8;

/** Bucket houses by grid cell so per-frame lookups only touch a handful. */
export function buildCityIndex(houses: CityHouse[]): CityIndex {
  const cells = new Map<string, CityHouse[]>();
  const key = (cx: number, cz: number) => `${cx},${cz}`;
  for (const h of houses) {
    const reach = Math.hypot(h.width, h.depth) / 2 + 1;
    for (let cx = Math.floor((h.x - reach) / CELL); cx <= Math.floor((h.x + reach) / CELL); cx++) {
      for (let cz = Math.floor((h.z - reach) / CELL); cz <= Math.floor((h.z + reach) / CELL); cz++) {
        const k = key(cx, cz);
        const list = cells.get(k);
        if (list) list.push(h);
        else cells.set(k, [h]);
      }
    }
  }
  const near = (x: number, z: number) => cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];
  return {
    floorAt: (x, z) => cityFloorAt(near(x, z), x, z),
    chimneyCatch: (x, y, z, delivered) => {
      for (const h of near(x, z)) {
        if (delivered.has(h.house_id)) continue;
        if (Math.hypot(x - h.chimney.x, z - h.chimney.z) < CATCH_RADIUS && y <= h.chimney.top + 0.4 && y >= h.chimney.top - 1.6) return h;
      }
      return null;
    },
    chimneyBeside: (x, y, z, delivered) => {
      let best: CityHouse | null = null;
      let bestD = ON_FOOT_REACH;
      for (const h of near(x, z)) {
        if (delivered.has(h.house_id)) continue;
        const d = Math.hypot(x - h.chimney.x, z - h.chimney.z);
        // standing on the roof up by the stack, not in the street below
        if (d < bestD && y > h.chimney.top - 5 && y < h.chimney.top + 2) {
          best = h;
          bestD = d;
        }
      }
      return best;
    },
  };
}

/** Generous chimney opening for falling gifts (m). */
export const CATCH_RADIUS = 1.8;

// ------------------------------------------------------------------- ladders
export interface Ladder {
  /** Foot of the ladder in the street (just outside the front wall). */
  x: number;
  z: number;
  /** Unit vector pointing into the house (the way you face while climbing). */
  inX: number;
  inZ: number;
  /** Height of the roof edge at the top of the ladder. */
  top: number;
  heading: number;
}

/** Every house has a ladder up its front wall, a third of the way along. */
export function ladderOf(h: CityHouse): Ladder {
  const lx = -h.width * 0.32;
  const lz = h.depth / 2 + 0.45;
  const cos = Math.cos(h.rotation);
  const sin = Math.sin(h.rotation);
  return {
    x: h.x + lx * cos + lz * sin,
    z: h.z - lx * sin + lz * cos,
    inX: -sin,
    inZ: -cos,
    top: h.height + roofRise(h) * (h.roof === "gable" ? 0.1 : 1),
    heading: h.rotation + Math.PI,
  };
}
