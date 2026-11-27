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

/** Gable rise used by both the renderer and the flight floor. */
export function roofRise(house: CityHouse): number {
  return house.roof === "gable" ? Math.min(house.width, house.depth) * 0.35 : 0.3;
}

/** Highest solid surface under (x, z): street level, a roof, or a chimney top. */
export function cityFloorAt(houses: CityHouse[], x: number, z: number): number {
  let top = 0;
  for (const h of houses) {
    const dx = x - h.x;
    const dz = z - h.z;
    if (Math.abs(dx) > 9 || Math.abs(dz) > 9) continue;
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
    if (Math.hypot(x - h.chimney.x, z - h.chimney.z) < 0.9) top = Math.max(top, h.chimney.top);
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
