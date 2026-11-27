// Signed distance field "clay" for characters. A character is a set of parts (blobs,
// tapered limbs, rings) that are smooth-unioned into ONE continuous surface, so joints
// melt into each other like a sculpt instead of meeting at hard seams. Noise added to
// the field gives fur, beards and snow real clumpy volume rather than a flat texture.
import { fbm } from "../../../../utils/noise";

export type Vec = [number, number, number];
export type SDF = (x: number, y: number, z: number) => number;

/** Surface finish; each region gets its own textured material. */
export type Region =
  | "velvet" // coats, tunics, dresses, hats
  | "lacquer" // glossy painted wood (the sleigh)
  | "fur" // white trims, pompoms, snowman scarf fluff
  | "hair" // beards, eyebrows, hair
  | "skin"
  | "leather" // boots, belts, gloves, shoes
  | "knit" // stockings, scarves
  | "linen" // sack, apron
  | "metal" // buckles, bells
  | "snow"
  | "matte" // coal, sticks, carrot, antlers, hooves
  | "gloss"; // noses, eyes of animals

export type ColorFn = (x: number, y: number, z: number) => string;

export interface Shape {
  d: SDF;
  /** Bounding sphere (conservative). */
  c: Vec;
  r: number;
}

export interface Part extends Shape {
  region: Region;
  color: string | ColorFn;
  /** Smooth-union radius with everything before it (0 = hard union). */
  k: number;
}

// ------------------------------------------------------------------ primitives
export function sphere(c: Vec, r: number): Shape {
  const [cx, cy, cz] = c;
  return { d: (x, y, z) => Math.hypot(x - cx, y - cy, z - cz) - r, c, r };
}

/** Approximate ellipsoid distance (good enough for modelling). */
export function ellipsoid(c: Vec, rad: Vec): Shape {
  const [cx, cy, cz] = c;
  const [a, b, e] = rad;
  return {
    d: (x, y, z) => {
      const px = (x - cx) / a;
      const py = (y - cy) / b;
      const pz = (z - cz) / e;
      const k0 = Math.hypot(px, py, pz);
      const k1 = Math.hypot(px / a, py / b, pz / e);
      return k1 === 0 ? -Math.min(a, b, e) : (k0 * (k0 - 1)) / k1;
    },
    c,
    r: Math.max(a, b, e),
  };
}

/** Tapered capsule from a (radius r1) to b (radius r2). The workhorse for limbs. */
export function cone(a: Vec, b: Vec, r1: number, r2: number): Shape {
  const [ax, ay, az] = a;
  const bax = b[0] - ax;
  const bay = b[1] - ay;
  const baz = b[2] - az;
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const len = Math.sqrt(l2);
  return {
    d: (x, y, z) => {
      const pax = x - ax;
      const pay = y - ay;
      const paz = z - az;
      const yy = pax * bax + pay * bay + paz * baz;
      const zz = yy - l2;
      const qx = pax * l2 - bax * yy;
      const qy = pay * l2 - bay * yy;
      const qz = paz * l2 - baz * yy;
      const x2 = qx * qx + qy * qy + qz * qz;
      const y2 = yy * yy * l2;
      const z2 = zz * zz * l2;
      const k = Math.sign(rr) * rr * rr * x2;
      if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
      if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
      return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
    },
    c: [(ax + b[0]) / 2, (ay + b[1]) / 2, (az + b[2]) / 2],
    r: len / 2 + Math.max(r1, r2),
  };
}

/** A smooth tube through several points with per-point radius (hats, horns, tails). */
export function chain(points: Array<[number, number, number, number]>, k = 0.02): Shape {
  const segs = points.slice(1).map((p, i) => {
    const q = points[i];
    return cone([q[0], q[1], q[2]], [p[0], p[1], p[2]], q[3], p[3]);
  });
  return union(segs, k);
}

/** Ring around the Y axis (rotate it for other orientations). */
export function torus(c: Vec, major: number, minor: number): Shape {
  const [cx, cy, cz] = c;
  return {
    d: (x, y, z) => {
      const q = Math.hypot(x - cx, z - cz) - major;
      return Math.hypot(q, y - cy) - minor;
    },
    c,
    r: major + minor,
  };
}

export function roundBox(c: Vec, half: Vec, round: number): Shape {
  const [cx, cy, cz] = c;
  const [hx, hy, hz] = half;
  return {
    d: (x, y, z) => {
      const qx = Math.abs(x - cx) - hx + round;
      const qy = Math.abs(y - cy) - hy + round;
      const qz = Math.abs(z - cz) - hz + round;
      const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
      return outside + Math.min(Math.max(qx, qy, qz), 0) - round;
    },
    c,
    r: Math.hypot(hx, hy, hz),
  };
}

// ------------------------------------------------------------------ operators
export function smin(a: number, b: number, k: number): number {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

export function union(shapes: Shape[], k = 0): Shape {
  const { c, r } = boundAll(shapes);
  return {
    d: (x, y, z) => {
      let d = Infinity;
      for (const s of shapes) d = smin(d, s.d(x, y, z), k);
      return d;
    },
    c,
    r: r + k,
  };
}

/** Carve `cut` out of `shape` (smoothly). */
export function subtract(shape: Shape, cut: Shape, k = 0): Shape {
  return {
    d: (x, y, z) => {
      const a = shape.d(x, y, z);
      const b = -cut.d(x, y, z);
      if (k <= 0) return Math.max(a, b);
      const h = Math.max(k - Math.abs(a - b), 0) / k;
      return Math.max(a, b) + h * h * k * 0.25;
    },
    c: shape.c,
    r: shape.r,
  };
}

/** Lumpy surface: fur clumps, beard curls, packed snow. */
export function noisy(s: Shape, amp: number, freq: number, seed = 0): Shape {
  return {
    d: (x, y, z) => {
      const base = s.d(x, y, z);
      // fbm stays within [-1, 1], so far from the surface the noise cannot matter
      if (base > amp || base < -amp) return base;
      return base + fbm(x * freq + seed, y * freq - seed * 0.7, z * freq + seed * 1.3, 3) * amp;
    },
    c: s.c,
    r: s.r + amp,
  };
}

/** Rotate a shape about a pivot: by rx about X, then ry about Y, then rz about Z (radians). */
export function rotate(s: Shape, pivot: Vec, rx: number, ry: number, rz: number): Shape {
  // inverse rotation applied to the sample point
  const [px, py, pz] = pivot;
  const cx = Math.cos(-rx), sx = Math.sin(-rx);
  const cy = Math.cos(-ry), sy = Math.sin(-ry);
  const cz = Math.cos(-rz), sz = Math.sin(-rz);
  const inv = (x: number, y: number, z: number): Vec => {
    // undo Z, then Y, then X (inverse of XYZ order)
    let ax = x * cz - y * sz;
    let ay = x * sz + y * cz;
    let az = z;
    const bx = ax * cy + az * sy;
    const bz = -ax * sy + az * cy;
    ax = bx;
    az = bz;
    const cy2 = ay * cx - az * sx;
    const cz2 = ay * sx + az * cx;
    return [ax, cy2, cz2];
  };
  const fwd = (x: number, y: number, z: number): Vec => {
    // forward XYZ rotation for the bounding centre
    const c1 = Math.cos(rx), s1 = Math.sin(rx);
    const c2 = Math.cos(ry), s2 = Math.sin(ry);
    const c3 = Math.cos(rz), s3 = Math.sin(rz);
    let ay = y * c1 - z * s1;
    let az = y * s1 + z * c1;
    let ax = x;
    const bx = ax * c2 + az * s2;
    az = -ax * s2 + az * c2;
    ax = bx;
    const fx = ax * c3 - ay * s3;
    ay = ax * s3 + ay * c3;
    return [fx, ay, az];
  };
  const rc = fwd(s.c[0] - px, s.c[1] - py, s.c[2] - pz);
  return {
    d: (x, y, z) => {
      const [lx, ly, lz] = inv(x - px, y - py, z - pz);
      return s.d(lx + px, ly + py, lz + pz);
    },
    c: [rc[0] + px, rc[1] + py, rc[2] + pz],
    r: s.r,
  };
}

/** Mirror across the YZ plane (left/right symmetry). */
export function mirrorX(s: Shape): Shape {
  return { d: (x, y, z) => s.d(-x, y, z), c: [-s.c[0], s.c[1], s.c[2]], r: s.r };
}

export function part(shape: Shape, region: Region, color: string | ColorFn, k = 0.03): Part {
  return { ...shape, region, color, k };
}

function boundAll(shapes: Shape[]): { c: Vec; r: number } {
  const min: Vec = [Infinity, Infinity, Infinity];
  const max: Vec = [-Infinity, -Infinity, -Infinity];
  for (const s of shapes) {
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], s.c[i] - s.r);
      max[i] = Math.max(max[i], s.c[i] + s.r);
    }
  }
  const c: Vec = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  return { c, r: Math.hypot(max[0] - c[0], max[1] - c[1], max[2] - c[2]) };
}

/** Vertical cylinder with rounded edges. */
export function cylinder(c: Vec, radius: number, halfHeight: number, round = 0.01): Shape {
  const [cx, cy, cz] = c;
  return {
    d: (x, y, z) => {
      const dx = Math.hypot(x - cx, z - cz) - radius + round;
      const dy = Math.abs(y - cy) - halfHeight + round;
      return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - round;
    },
    c,
    r: Math.hypot(radius, halfHeight),
  };
}

/** Colour used for parts that take the character's outfit colour (multiplied by the tint). */
export const TINT = "#ffffff";
/** Darker shade of the outfit colour (hats, cuffs). */
export const TINT_DARK = "#7a7a7a";

/**
 * Hanging cloth: noise stretched vertically gives drape folds that run downward,
 * plus finer horizontal creases. Breaks the "inflated balloon" look of smooth blobs.
 */
export function folds(s: Shape, amp: number, freq = 9, seed = 0): Shape {
  return {
    d: (x, y, z) => {
      const base = s.d(x, y, z);
      if (base > amp * 1.6 || base < -amp * 1.6) return base;
      const drape = fbm(x * freq + seed, y * freq * 0.18, z * freq - seed, 2); // long vertical folds
      const crease = fbm(x * freq * 0.5, y * freq * 2.2 + seed, z * freq * 0.5, 2) * 0.35; // small horizontal wrinkles
      return base + (drape + crease) * amp;
    },
    c: s.c,
    r: s.r + amp * 1.6,
  };
}

/** Pinch: compress a shape where it meets a belt/cuff line so cloth bunches there. */
export function cinch(s: Shape, y0: number, width: number, depth: number): Shape {
  return {
    d: (x, y, z) => {
      const t = Math.max(0, 1 - Math.abs(y - y0) / width);
      return s.d(x, y, z) + t * t * depth;
    },
    c: s.c,
    r: s.r,
  };
}
