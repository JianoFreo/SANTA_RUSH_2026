// 2D collision on the X/Z plane: circles and oriented boxes in a uniform spatial grid.
// Bodies (Santa, villagers) are circles that get pushed out of whatever they overlap.
import type { Landmark } from "../interface/World";

export type Collider =
  /** `view`: radius that blocks the camera (a tree canopy is much wider than its trunk). */
  | { kind: "circle"; x: number; z: number; r: number; view?: number; tree?: number }
  | { kind: "box"; x: number; z: number; hw: number; hd: number; cos: number; sin: number };

const CELL = 12;

export class ColliderGrid {
  private cells = new Map<string, Collider[]>();

  private key(cx: number, cz: number) {
    return `${cx},${cz}`;
  }

  add(c: Collider): void {
    const reach = c.kind === "circle" ? c.r : Math.hypot(c.hw, c.hd);
    const x0 = Math.floor((c.x - reach) / CELL);
    const x1 = Math.floor((c.x + reach) / CELL);
    const z0 = Math.floor((c.z - reach) / CELL);
    const z1 = Math.floor((c.z + reach) / CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = this.key(cx, cz);
        const list = this.cells.get(k);
        if (list) list.push(c);
        else this.cells.set(k, [c]);
      }
    }
  }

  near(x: number, z: number): Collider[] {
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    const seen = new Set<Collider>();
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (const c of this.cells.get(this.key(cx + dx, cz + dz)) ?? []) seen.add(c);
      }
    }
    return [...seen];
  }
}

export function landmarkCollider(l: Landmark): Collider | null {
  if (l.collider.shape === "circle") return { kind: "circle", x: l.x, z: l.z, r: l.collider.radius };
  if (l.collider.shape === "box") {
    return {
      kind: "box",
      x: l.x,
      z: l.z,
      hw: l.collider.width / 2,
      hd: l.collider.depth / 2,
      cos: Math.cos(l.rotation),
      sin: Math.sin(l.rotation),
    };
  }
  return null;
}

/** Pushes `p` out of `c` in place. Returns true if it collided. */
function pushOut(p: { x: number; z: number }, radius: number, c: Collider): boolean {
  if (c.kind === "circle") {
    const dx = p.x - c.x;
    const dz = p.z - c.z;
    const d = Math.hypot(dx, dz);
    const min = radius + c.r;
    if (d >= min) return false;
    const nx = d > 1e-5 ? dx / d : 1;
    const nz = d > 1e-5 ? dz / d : 0;
    p.x = c.x + nx * min;
    p.z = c.z + nz * min;
    return true;
  }

  // world -> box local (inverse of three.js rotation.y)
  const dx = p.x - c.x;
  const dz = p.z - c.z;
  const lx = dx * c.cos - dz * c.sin;
  const lz = dx * c.sin + dz * c.cos;
  const qx = Math.max(-c.hw, Math.min(c.hw, lx));
  const qz = Math.max(-c.hd, Math.min(c.hd, lz));
  const ox = lx - qx;
  const oz = lz - qz;
  const d = Math.hypot(ox, oz);
  let nlx: number;
  let nlz: number;

  if (d > 1e-5) {
    if (d >= radius) return false;
    nlx = qx + (ox / d) * radius;
    nlz = qz + (oz / d) * radius;
  } else {
    // centre is inside the box: leave by the nearest face
    const px = c.hw - Math.abs(lx);
    const pz = c.hd - Math.abs(lz);
    if (px < pz) {
      nlx = Math.sign(lx || 1) * (c.hw + radius);
      nlz = lz;
    } else {
      nlx = lx;
      nlz = Math.sign(lz || 1) * (c.hd + radius);
    }
  }

  // local -> world
  p.x = c.x + nlx * c.cos + nlz * c.sin;
  p.z = c.z - nlx * c.sin + nlz * c.cos;
  return true;
}

export function resolveCollisions(
  p: { x: number; z: number },
  radius: number,
  grid: ColliderGrid,
  extra: Collider[] = [],
): boolean {
  let hit = false;
  for (let pass = 0; pass < 2; pass++) {
    for (const c of grid.near(p.x, p.z)) hit = pushOut(p, radius, c) || hit;
    for (const c of extra) hit = pushOut(p, radius, c) || hit;
  }
  return hit;
}

/**
 * Camera sightline test at (x, z). Tree canopies in the way are added to `trees`
 * (they get hidden); returns true only for solid things the camera must not enter.
 */
export function blocksCamera(x: number, z: number, grid: ColliderGrid, trees: Set<number>): boolean {
  for (const c of grid.near(x, z)) {
    if (c.kind === "circle") {
      const d = Math.hypot(x - c.x, z - c.z);
      if (c.tree !== undefined && d < (c.view ?? c.r) + 0.3) trees.add(c.tree);
      if (d < c.r + 0.3) return true;
    } else {
      const dx = x - c.x;
      const dz = z - c.z;
      const lx = dx * c.cos - dz * c.sin;
      const lz = dx * c.sin + dz * c.cos;
      if (Math.abs(lx) < c.hw + 0.4 && Math.abs(lz) < c.hd + 0.4) return true;
    }
  }
  return false;
}
