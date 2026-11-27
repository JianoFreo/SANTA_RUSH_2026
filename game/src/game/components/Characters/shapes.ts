// Organic geometry for characters: lathed silhouettes instead of cylinders, noise-
// displaced fur for beards, pompoms and trims, and bent felt hats. All geometries
// are cached by their parameters, so a crowd of elves shares the same buffers.
import {
  BufferAttribute,
  IcosahedronGeometry,
  LatheGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
} from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm } from "../../../utils/noise";

const cache = new Map<string, BufferGeometry>();
function cached<T extends BufferGeometry>(key: string, make: () => T): T {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g as T;
}

/** Surface of revolution from [radius, y] pairs (bottom to top); phi 0 faces +Z. */
export function lathe(
  profile: Array<[number, number]>,
  segments = 32,
  phiStart = 0,
  phiLength = Math.PI * 2,
): BufferGeometry {
  return cached(`lathe|${segments}|${phiStart}|${phiLength}|${profile.join(";")}`, () => {
    const g = new LatheGeometry(
      profile.map(([r, y]) => new Vector2(r, y)),
      segments,
      phiStart,
      phiLength,
    );
    g.computeVertexNormals();
    return g;
  });
}

/** A noisy blob: beards, pompoms, hair, snow lumps. `amount` is the noise depth. */
export function fluff(seed: number, amount = 0.22, frequency = 2.6, detail = 4): BufferGeometry {
  return cached(`fluff|${seed}|${amount}|${frequency}|${detail}`, () => {
    const raw = new IcosahedronGeometry(1, detail);
    raw.deleteAttribute("uv");
    raw.deleteAttribute("normal");
    const g = mergeVertices(raw);
    const pos = g.attributes.position as BufferAttribute;
    const v = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = fbm(v.x * frequency + seed, v.y * frequency, v.z * frequency - seed, 4);
      v.multiplyScalar(1 + n * amount);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    addPlanarUV(g);
    g.computeVertexNormals();
    return g;
  });
}

/** Fur trim ring (hems, cuffs, hat brims): a torus with a fluffy surface. */
export function furRing(radius: number, tube: number, seed = 1): BufferGeometry {
  return cached(`fur|${radius}|${tube}|${seed}`, () => {
    const g = new TorusGeometry(radius, tube, 14, 48);
    const pos = g.attributes.position as BufferAttribute;
    const v = new Vector3();
    const c = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      c.set(v.x, v.y, 0).setLength(radius); // tube centre
      const off = v.clone().sub(c);
      const n = fbm(v.x * 9 + seed, v.y * 9, v.z * 9, 3);
      off.multiplyScalar(1 + n * 0.45);
      pos.setXYZ(i, c.x + off.x, c.y + off.y, c.z + off.z);
    }
    g.computeVertexNormals();
    return g;
  });
}

/** Felt hat: a lathed cone whose tip droops backward (bend grows with height). */
export function floppyHat(radius: number, height: number, bend: number): BufferGeometry {
  return cached(`hat|${radius}|${height}|${bend}`, () => {
    const profile: Array<[number, number]> = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      profile.push([radius * (1 - t) * (1 - 0.15 * Math.sin(t * Math.PI)) + 0.004, t * height]);
    }
    const g = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 28);
    const pos = g.attributes.position as BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = y / height;
      // bend backwards (-z) and down near the tip
      pos.setZ(i, pos.getZ(i) - bend * t * t * height);
      pos.setY(i, y - bend * 0.55 * Math.pow(t, 3) * height);
    }
    g.computeVertexNormals();
    return g;
  });
}

/** Where a floppyHat's tip ends up (for the pompom). */
export function hatTip(height: number, bend: number): [number, number, number] {
  return [0, height - bend * 0.55 * height, -bend * height];
}

function addPlanarUV(g: BufferGeometry) {
  const pos = g.attributes.position as BufferAttribute;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = pos.getX(i) + pos.getZ(i) * 0.7;
    uvs[i * 2 + 1] = pos.getY(i) + pos.getZ(i) * 0.3;
  }
  g.setAttribute("uv", new BufferAttribute(uvs, 2));
}
