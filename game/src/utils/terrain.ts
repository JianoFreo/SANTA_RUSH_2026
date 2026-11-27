// The ground. heightAt() is the single source of truth: the terrain mesh, the player,
// the villagers and every prop sample it, so nothing floats or sinks.

import { runwayDistance, VILLAGE_RUNWAY } from "./runway";

export const LAKE = { x: -70, z: 50, r: 24 };
export const ICE_Y = 0.04;
export const WORLD_SIZE = 400;
/** The terrain mesh: the valley plus the long eastern airfield valley. */
export const TERRAIN = { minX: -200, maxX: 640, minZ: -200, maxZ: 200 };
/** Mountains on the east side start this far out (the airfield runs east). */
const EAST_WALL = 500;

export function smoothstep(edge0: number, edge1: number, t: number): number {
  const x = Math.min(1, Math.max(0, (t - edge0) / (edge1 - edge0)));
  return x * x * (3 - 2 * x);
}

function bump(x: number, z: number, cx: number, cz: number, height: number, spread: number): number {
  const dx = x - cx;
  const dz = z - cz;
  return height * Math.exp(-(dx * dx + dz * dz) / (2 * spread * spread));
}

export function heightAt(x: number, z: number): number {
  const fromVillage = Math.hypot(x, z);
  const outside = smoothstep(55, 92, fromVillage);

  // rolling hills outside the village, kept mostly positive
  let h =
    Math.sin(x * 0.031) * Math.cos(z * 0.027) * 5 +
    Math.sin(x * 0.013 + z * 0.017) * 6 +
    Math.cos(x * 0.07 - z * 0.05) * 1.2 +
    6;
  h *= outside;

  // Ribbon Hills and the tallest peak (south-east)
  h += bump(x, z, 118, 118, 26, 26);
  h += bump(x, z, 62, 82, 10, 16);
  h += bump(x, z, 92, 70, 7, 12);
  // a ridge behind the lumber camp
  h += bump(x, z, -60, -140, 14, 20);

  // small surface texture everywhere outside the plaza
  h += Math.sin(x * 0.35) * Math.sin(z * 0.31) * 0.12 * smoothstep(12, 30, fromVillage);

  // flatten the lake bed to exactly 0 (after the texture, so nothing pokes through the ice)
  const fromLake = Math.hypot(x - LAKE.x, z - LAKE.z);
  h *= smoothstep(LAKE.r - 1, LAKE.r + 12, fromLake);

  // the runway is graded flat (with a gentle cut through the hills either side)
  h *= smoothstep(1, 26, runwayDistance(VILLAGE_RUNWAY, x, z));

  // mountains walling in the valley
  const edge = Math.max(x > 0 ? (x * 150) / EAST_WALL : -x, Math.abs(z));
  h += smoothstep(150, 196, edge) * 48;

  return h;
}

export function isOnIce(x: number, z: number): boolean {
  return Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r - 0.5;
}

/** Ground the feet stand on (the ice sheet sits a hair above the lake bed). */
export function groundAt(x: number, z: number): number {
  return isOnIce(x, z) ? ICE_Y : heightAt(x, z);
}
