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
