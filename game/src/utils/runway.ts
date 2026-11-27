// The village runway: a graded strip east of the stable where the sleigh takes off
// and lands. The parked sleigh (server world.seed L-SLEIGH) sits at its west end.

export interface Runway {
  x1: number;
  x2: number;
  z: number;
  width: number;
}

/** Long enough to roll, lift off, and still have room to turn before the portal. */
export const VILLAGE_RUNWAY: Runway = { x1: 64, x2: 333, z: -4, width: 16 };

/** Distance from (x, z) to the runway rectangle (0 inside). */
export function runwayDistance(r: Runway, x: number, z: number): number {
  const dx = Math.max(r.x1 - x, 0, x - r.x2);
  const dz = Math.max(Math.abs(z - r.z) - r.width / 2, 0);
  return Math.hypot(dx, dz);
}

export const onRunway = (r: Runway, x: number, z: number) => runwayDistance(r, x, z) === 0;
