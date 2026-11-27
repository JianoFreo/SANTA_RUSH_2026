// Turns a set of SDF parts into smooth meshes (marching cubes), one mesh per surface
// region so each region can wear its own textured material.
//  - narrow band: a coarse pass finds the surface; only cells near it are sampled finely
//  - normals come from the field gradient, so the surface shades like a sculpt
//  - colours come from the nearest part, softly feathered across seams
//  - UVs are per-triangle box projections in metres, so fabric tiles at real scale
// Pure data in and out (typed arrays), so it runs inside a Web Worker.
import { edgeTable, triTable } from "three/examples/jsm/objects/MarchingCubes.js";
import type { Part, Region, Vec } from "./sdf";
import { smin } from "./sdf";

export interface RegionArrays {
  position: Float32Array;
  normal: Float32Array;
  color: Float32Array;
  uv: Float32Array;
}
export type SculptData = Partial<Record<Region, RegionArrays>>;

const CORNERS: Vec[] = [
  [0, 0, 0],
  [1, 0, 0],
  [1, 1, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [1, 1, 1],
  [0, 1, 1],
];
const EDGES: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 4],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
];
// For each cube edge: the lower corner and the axis it runs along (for vertex sharing).
const EDGE_BASE = EDGES.map(([a, b]) => {
  const A = CORNERS[a];
  const B = CORNERS[b];
  const axis = A[0] !== B[0] ? 0 : A[1] !== B[1] ? 1 : 2;
  const lower = A[axis] < B[axis] ? A : B;
  return { lower, axis };
});

const BLOCK = 4;

function parseColor(hex: string): Vec {
  const n = parseInt(hex.slice(1), 16);
  // sRGB -> linear, matching three's Color.set for vertex colours
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return [lin((n >> 16) & 255), lin((n >> 8) & 255), lin(n & 255)];
}

export function sculptMesh(parts: Part[], cell = 0.02): SculptData {
  const kMax = parts.reduce((m, p) => Math.max(m, p.k), 0);
  const field = (x: number, y: number, z: number): number => {
    let d = Infinity;
    for (const p of parts) {
      const reach = Math.hypot(x - p.c[0], y - p.c[1], z - p.c[2]) - p.r;
      if (reach > d + kMax) continue;
      d = smin(d, p.d(x, y, z), p.k);
    }
    return d;
  };

  const colorCache = new Map<string, Vec>();
  const colorOf = (p: Part, x: number, y: number, z: number): Vec => {
    const s = typeof p.color === "string" ? p.color : p.color(x, y, z);
    let c = colorCache.get(s);
    if (!c) {
      c = parseColor(s);
      colorCache.set(s, c);
    }
    return c;
  };

  // ---------------------------------------------------------------- grid
  const min: Vec = [Infinity, Infinity, Infinity];
  const max: Vec = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p.c[i] - p.r);
      max[i] = Math.max(max[i], p.c[i] + p.r);
    }
  }
  for (let i = 0; i < 3; i++) {
    min[i] -= cell * 3;
    max[i] += cell * 3;
  }
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1;
  const ny = Math.ceil((max[1] - min[1]) / cell) + 1;
  const nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const idx = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const values = new Float32Array(nx * ny * nz);
  const done = new Uint8Array(nx * ny * nz);
  const sample = (i: number, j: number, k: number) => {
    const n = idx(i, j, k);
    if (!done[n]) {
      values[n] = field(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
      done[n] = 1;
    }
    return values[n];
  };

  // ---------------------------------------------------------- narrow band
  const band = BLOCK * cell * Math.sqrt(3) * 1.6;
  const bx = Math.ceil((nx - 1) / BLOCK);
  const by = Math.ceil((ny - 1) / BLOCK);
  const bz = Math.ceil((nz - 1) / BLOCK);
  for (let K = 0; K < bz; K++) {
    for (let J = 0; J < by; J++) {
      for (let I = 0; I < bx; I++) {
        const i0 = I * BLOCK;
        const j0 = J * BLOCK;
        const k0 = K * BLOCK;
        const i1 = Math.min(i0 + BLOCK, nx - 1);
        const j1 = Math.min(j0 + BLOCK, ny - 1);
        const k1 = Math.min(k0 + BLOCK, nz - 1);
        let near = false;
        let sign = 0;
        for (const [ci, cj, ck] of [
          [i0, j0, k0],
          [i1, j0, k0],
          [i0, j1, k0],
          [i1, j1, k0],
          [i0, j0, k1],
          [i1, j0, k1],
          [i0, j1, k1],
          [i1, j1, k1],
        ]) {
          const v = sample(ci, cj, ck);
          if (Math.abs(v) < band) near = true;
          sign = v < 0 ? -1 : 1;
        }
        for (let k = k0; k <= k1; k++) {
          for (let j = j0; j <= j1; j++) {
            for (let i = i0; i <= i1; i++) {
              const n = idx(i, j, k);
              if (done[n]) continue;
              if (near) sample(i, j, k);
              else values[n] = sign * band; // far from the surface: no triangles here
            }
          }
        }
      }
    }
  }

  // ------------------------------------------------------- shared vertices
  type Vert = { p: Vec; n: Vec; c: Vec; region: Region };
  const vertCache = new Map<number, Vert>();
  const gradAt = (i: number, j: number, k: number): Vec => {
    const ip = Math.min(i + 1, nx - 1), im = Math.max(i - 1, 0);
    const jp = Math.min(j + 1, ny - 1), jm = Math.max(j - 1, 0);
    const kp = Math.min(k + 1, nz - 1), km = Math.max(k - 1, 0);
    return [
      values[idx(ip, j, k)] - values[idx(im, j, k)],
      values[idx(i, jp, k)] - values[idx(i, jm, k)],
      values[idx(i, j, kp)] - values[idx(i, j, km)],
    ];
  };

  const vertexOnEdge = (i: number, j: number, k: number, e: number): Vert => {
    const { lower, axis } = EDGE_BASE[e];
    const li = i + lower[0];
    const lj = j + lower[1];
    const lk = k + lower[2];
    const key = idx(li, lj, lk) * 3 + axis;
    const cached = vertCache.get(key);
    if (cached) return cached;

    const ui = li + (axis === 0 ? 1 : 0);
    const uj = lj + (axis === 1 ? 1 : 0);
    const uk = lk + (axis === 2 ? 1 : 0);
    const va = values[idx(li, lj, lk)];
    const vb = values[idx(ui, uj, uk)];
    const t = va === vb ? 0.5 : va / (va - vb);
    const p: Vec = [
      min[0] + (li + (ui - li) * t) * cell,
      min[1] + (lj + (uj - lj) * t) * cell,
      min[2] + (lk + (uk - lk) * t) * cell,
    ];
    const ga = gradAt(li, lj, lk);
    const gb = gradAt(ui, uj, uk);
    let gx = ga[0] + (gb[0] - ga[0]) * t;
    let gy = ga[1] + (gb[1] - ga[1]) * t;
    let gz = ga[2] + (gb[2] - ga[2]) * t;
    const gl = Math.hypot(gx, gy, gz) || 1;
    gx /= gl;
    gy /= gl;
    gz /= gl;

    // nearest two parts -> region and feathered colour
    let best = 0;
    let bestD = Infinity;
    let second = -1;
    let secondD = Infinity;
    for (let q = 0; q < parts.length; q++) {
      const part = parts[q];
      if (Math.hypot(p[0] - part.c[0], p[1] - part.c[1], p[2] - part.c[2]) - part.r > secondD) continue;
      const d = part.d(p[0], p[1], p[2]);
      if (d < bestD) {
        second = best;
        secondD = bestD;
        best = q;
        bestD = d;
      } else if (d < secondD) {
        second = q;
        secondD = d;
      }
    }
    const own = colorOf(parts[best], p[0], p[1], p[2]);
    let c: Vec = own;
    if (second >= 0 && second !== best && parts[second].region === parts[best].region) {
      const w = Math.max(0, 1 - (secondD - bestD) / Math.max(parts[second].k, 0.005)) * 0.5;
      if (w > 0) {
        const o = colorOf(parts[second], p[0], p[1], p[2]);
        c = [own[0] + (o[0] - own[0]) * w, own[1] + (o[1] - own[1]) * w, own[2] + (o[2] - own[2]) * w];
      }
    }
    const v: Vert = { p, n: [gx, gy, gz], c, region: parts[best].region };
    vertCache.set(key, v);
    return v;
  };

  // --------------------------------------------------------- polygonise
  const buckets = new Map<Region, { pos: number[]; nor: number[]; col: number[]; uv: number[] }>();
  const tri: Vert[] = [];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        let cubeIndex = 0;
        for (let c = 0; c < 8; c++) {
          const [ox, oy, oz] = CORNERS[c];
          const v = values[idx(i + ox, j + oy, k + oz)];
          cv[c] = v;
          if (v < 0) cubeIndex |= 1 << c;
        }
        if (edgeTable[cubeIndex] === 0) continue;
        const base = cubeIndex * 16;
        for (let t = 0; triTable[base + t] !== -1; t += 3) {
          tri[0] = vertexOnEdge(i, j, k, triTable[base + t]);
          tri[1] = vertexOnEdge(i, j, k, triTable[base + t + 1]);
          tri[2] = vertexOnEdge(i, j, k, triTable[base + t + 2]);
          const [A, B, C] = tri;
          // face normal; wind so it agrees with the (outward) field gradient
          const ux = B.p[0] - A.p[0], uy = B.p[1] - A.p[1], uz = B.p[2] - A.p[2];
          const vx = C.p[0] - A.p[0], vy = C.p[1] - A.p[1], vz = C.p[2] - A.p[2];
          const sx = uy * vz - uz * vy;
          const sy = uz * vx - ux * vz;
          const sz = ux * vy - uy * vx;
          if (sx === 0 && sy === 0 && sz === 0) continue; // degenerate
          const avg = [A.n[0] + B.n[0] + C.n[0], A.n[1] + B.n[1] + C.n[1], A.n[2] + B.n[2] + C.n[2]];
          const flip = sx * avg[0] + sy * avg[1] + sz * avg[2] < 0;
          const order = flip ? [A, C, B] : [A, B, C];
          // majority region of the three corners
          const region = B.region === C.region ? B.region : A.region;
          let bucket = buckets.get(region);
          if (!bucket) {
            bucket = { pos: [], nor: [], col: [], uv: [] };
            buckets.set(region, bucket);
          }
          const fx = Math.abs(sx), fy = Math.abs(sy), fz = Math.abs(sz);
          for (const v of order) {
            bucket.pos.push(v.p[0], v.p[1], v.p[2]);
            bucket.nor.push(v.n[0], v.n[1], v.n[2]);
            bucket.col.push(v.c[0], v.c[1], v.c[2]);
            if (fx >= fy && fx >= fz) bucket.uv.push(v.p[2], v.p[1]);
            else if (fy >= fz) bucket.uv.push(v.p[0], v.p[2]);
            else bucket.uv.push(v.p[0], v.p[1]);
          }
        }
      }
    }
  }

  const out: SculptData = {};
  for (const [region, b] of buckets) {
    out[region] = {
      position: new Float32Array(b.pos),
      normal: new Float32Array(b.nor),
      color: new Float32Array(b.col),
      uv: new Float32Array(b.uv),
    };
  }
  return out;
}
