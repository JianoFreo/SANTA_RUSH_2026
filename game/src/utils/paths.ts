// Trodden snow paths linking the plaza to every destination. Used to tint the terrain,
// keep trees off the road and place lamp posts.

type Seg = [number, number, number, number];

export const PATHS: Seg[] = [
  [0, 0, 0, -31], // workshop
  [0, -48, -12, -78], // north road
  [-12, -78, -30, -104], // lumber camp
  [-30, -116, -8, -140], // overlook trail
  [0, 0, -34, -19], // claus cottage
  [-34, -19, -70, -36], // toward grove
  [-70, -36, -100, -50],
  [0, 0, 40, 18], // sleigh
  [40, 18, 48, 8], // stable
  [0, 0, 0, 40], // south
  [0, 40, 36, 64], // toward hills
  [36, 64, 60, 86],
  [0, 0, -44, 34], // lake
  [0, 0, 56, -10], // east road
  [56, -10, 84, -32],
];

export const PLAZA_RADIUS = 10;

function segDist(px: number, pz: number, [ax, az, bx, bz]: Seg): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

export function pathDistance(x: number, z: number): number {
  let best = Math.hypot(x, z) - PLAZA_RADIUS;
  for (const seg of PATHS) best = Math.min(best, segDist(x, z, seg));
  return best;
}

/** Evenly spaced lamp positions alternating sides of each path. */
export function lampPositions(spacing = 11, offset = 2.4): Array<{ x: number; z: number }> {
  const out: Array<{ x: number; z: number }> = [];
  for (const [ax, az, bx, bz] of PATHS) {
    const len = Math.hypot(bx - ax, bz - az);
    const nx = -(bz - az) / len;
    const nz = (bx - ax) / len;
    const n = Math.floor(len / spacing);
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1);
      const side = i % 2 === 0 ? 1 : -1;
      const x = ax + (bx - ax) * t + nx * offset * side;
      const z = az + (bz - az) * t + nz * offset * side;
      if (Math.hypot(x, z) < PLAZA_RADIUS + 2) continue;
      if (out.some((p) => Math.hypot(p.x - x, p.z - z) < 6)) continue;
      out.push({ x, z });
    }
  }
  return out;
}
