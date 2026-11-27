// Procedural conifer and candy-cane geometry. A pine is a stack of "skirts": each
// tier is a ring of drooping branches with jagged tips, warped by noise, with snow
// settled on the upper needles (vertex colour). Variants share no exact silhouette.
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { fbm } from "./noise";
import { mulberry32 } from "./random";

const NEEDLE_DARK = new Color("#14301f");
const NEEDLE = new Color("#1f4630");
const NEEDLE_TIP = new Color("#35603f");
const SNOW = new Color("#eef4ff");
const SNOW_SHADE = new Color("#c4d2ea");

export interface PineShape {
  foliage: BufferGeometry;
  /** Height of the foliage top, for trunk sizing. */
  top: number;
}

/** `snowiness` scales how much snow lies on the branches (0 = none, 1 = forest). */
export function buildPine(seed: number, fir: boolean, snowiness = 1): PineShape {
  const rand = mulberry32(seed * 9973 + 1);
  const tiers = fir ? 6 : 7;
  const S = 22; // radial segments (branch tips alternate)
  const RINGS = 5;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const c = new Color();
  let top = 0;

  for (let k = 0; k < tiers; k++) {
    const u = k / tiers;
    const R = (fir ? 2.9 : 2.4) * Math.pow(1 - u, 0.95) + 0.3;
    const yb = 1.5 + k * (fir ? 0.92 : 0.82);
    const ht = 1.55 + (1 - u) * 0.5;
    const droop = 0.45 + R * 0.12;
    const twist = rand() * Math.PI * 2;
    const base = positions.length / 3;
    top = Math.max(top, yb + ht);

    for (let r = 0; r <= RINGS; r++) {
      const t = r / RINGS; // 0 at the tier tip, 1 at the branch ends
      for (let s = 0; s <= S; s++) {
        const a = (s / S) * Math.PI * 2 + twist;
        // jagged rim: every other spoke is a longer branch
        const spoke = s % 2 === 0 ? 1 : 0.74 + rand() * 0.08;
        const jag = 1 + (spoke - 1) * Math.pow(t, 3);
        const wobble = 1 + fbm(Math.cos(a) * 1.7 + seed, k * 0.7, Math.sin(a) * 1.7, 3) * 0.32;
        const rad = R * Math.pow(t, 0.82) * jag * wobble;
        const y = yb + ht * (1 - t) - droop * t * t + fbm(a * 2 + seed, k, t * 3, 2) * 0.18 * t;
        positions.push(Math.cos(a) * rad, y, Math.sin(a) * rad);

        // colour: needles darken inward, snow lies in patches on the upper surface
        const patch = fbm(Math.cos(a) * 2.3 + seed * 3, y * 0.9, Math.sin(a) * 2.3, 3);
        c.copy(NEEDLE_DARK).lerp(NEEDLE, t).lerp(NEEDLE_TIP, Math.max(0, t - 0.75) * 2.5);
        const snow = Math.min(1, Math.max(0, (patch + 0.12) * 3.2)) * (t > 0.06 && t < 0.93 ? 1 : 0.25);
        c.lerp(t < 0.5 ? SNOW : SNOW_SHADE, snow * 0.92 * snowiness);
        colors.push(c.r, c.g, c.b);
      }
    }
    for (let r = 0; r < RINGS; r++) {
      for (let s = 0; s < S; s++) {
        const a = base + r * (S + 1) + s;
        const b = a + S + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }

  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return { foliage: g, top };
}

/** Tapered trunk with metric UVs so the bark texture keeps its real scale. */
export function buildTrunk(height: number): BufferGeometry {
  const g = new CylinderGeometry(0.12, 0.36, height, 12, 4, true);
  g.translate(0, height / 2, 0);
  const uv = g.attributes.uv as BufferAttribute;
  const circumference = Math.PI * 2 * 0.25;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * circumference, uv.getY(i) * height);
  return g;
}

/** A candy cane bent along a smooth hook. UV.x runs along the length (for stripes). */
export function buildCandyCane(): BufferGeometry {
  const pts = [
    [0, 0],
    [0, 1.4],
    [0, 2.8],
    [0, 3.5],
    [0.08, 3.95],
    [0.45, 4.28],
    [0.95, 4.25],
    [1.27, 3.92],
    [1.3, 3.5],
    [1.22, 3.25],
  ].map(([x, y]) => new Vector3(x, y, 0));
  return new TubeGeometry(new CatmullRomCurve3(pts, false, "centripetal"), 96, 0.2, 14, false);
}
