// The lived-in layer of the city: porches with wreaths, garage doors and driveways,
// snowy shrubs and little lit trees in the front yards, Christmas string lights along
// the eaves, and street lights down every sidewalk. Everything is baked into a few
// merged meshes and instanced bulbs, so hundreds of houses stay cheap to draw.
// Deterministic per house, so every player sees the same street.
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  InstancedMesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { City, CityHouse } from "../../../../interface/World";
import { mulberry32 } from "../../../../utils/random";
import { metricBox, snowCover, stone } from "../../World/surfaces";
import { garageOf, hasDrivewayCar, parkedCars } from "./Cars";

const BULB_COLORS = ["#ff3b3b", "#3bff6a", "#ffd23b", "#4aa8ff", "#ff7ad9"].map((c) => new Color(c));

function colorize(g: BufferGeometry, hex: string): BufferGeometry {
  const c = new Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new BufferAttribute(arr, 3));
  return g;
}

function merge(list: BufferGeometry[]) {
  const prepared = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.clearGroups();
    for (const name of Object.keys(n.attributes)) if (!["position", "normal", "uv", "color"].includes(name)) n.deleteAttribute(name);
    if (!n.attributes.uv) n.setAttribute("uv", new BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2));
    return n;
  });
  if (prepared.some((g) => g.attributes.color)) for (const g of prepared) if (!g.attributes.color) colorize(g, "#ffffff");
  return mergeGeometries(prepared, false)!;
}

const box = (w: number, h: number, d: number) => metricBox(w, h, d).clone();

interface Bulb {
  x: number;
  y: number;
  z: number;
  color: Color;
}

interface Baked {
  wood: BufferGeometry; // porches, posts, steps (vertex colours)
  snow: BufferGeometry;
  green: BufferGeometry; // shrubs, yard trees, wreaths, bows (vertex colours)
  concrete: BufferGeometry; // driveways
  garage: BufferGeometry; // garage doors (vertex colours)
  lampPosts: BufferGeometry;
  lampHeads: Array<{ x: number; y: number; z: number }>;
  bulbs: Bulb[];
}

function bake(city: City): Baked {
  const wood: BufferGeometry[] = [];
  const snow: BufferGeometry[] = [];
  const green: BufferGeometry[] = [];
  const concrete: BufferGeometry[] = [];
  const garage: BufferGeometry[] = [];
  const posts: BufferGeometry[] = [];
  const lampHeads: Baked["lampHeads"] = [];
  const bulbs: Bulb[] = [];
  const o = new Object3D();

  city.houses.forEach((h: CityHouse, i) => {
    const rand = mulberry32(5000 + i);
    const { width: w, depth: d, height: ht } = h;
    o.position.set(h.x, 0, h.z);
    o.rotation.set(0, h.rotation, 0);
    o.updateMatrix();
    const m = o.matrix.clone();
    const place = (g: BufferGeometry, x: number, y: number, z: number) => {
      g.translate(x, y, z);
      g.applyMatrix4(m);
      return g;
    };
    const local = (x: number, y: number, z: number) => {
      const cos = Math.cos(h.rotation);
      const sin = Math.sin(h.rotation);
      return { x: h.x + x * cos + z * sin, y, z: h.z - x * sin + z * cos };
    };
    const front = d / 2;
    const doorX = w * 0.2;
    const trim = rand() < 0.5 ? "#f1ece2" : "#8a5a3a";

    // ---- porch: deck, steps, two posts, a little roof with snow on it
    wood.push(place(colorize(box(4.2, 0.35, 2.6), "#7a5a42"), doorX, 0.18, front + 1.3));
    wood.push(place(colorize(box(1.8, 0.18, 0.7), "#6e5040"), doorX, 0.09, front + 2.9));
    for (const sx of [-1.9, 1.9]) wood.push(place(colorize(box(0.2, 3.0, 0.2), trim), doorX + sx, 1.85, front + 2.45));
    wood.push(place(colorize(box(4.6, 0.22, 3.0), trim), doorX, 3.45, front + 1.4));
    snow.push(place(box(4.4, 0.16, 2.8), doorX, 3.62, front + 1.4));
    // railing
    for (const sx of [-1, 1]) wood.push(place(colorize(box(1.3, 0.1, 0.1), trim), doorX + sx * 1.35, 1.25, front + 2.5));

    // ---- wreath with a red bow on the door
    const wreath = new TorusGeometry(0.34, 0.1, 6, 16);
    green.push(place(colorize(wreath, "#2f6b3a"), doorX, 2.55, front + 0.2));
    green.push(place(colorize(box(0.22, 0.16, 0.06), "#c0262d"), doorX, 2.25, front + 0.24));

    // ---- garage door and driveway
    const g = garageOf(h);
    garage.push(place(colorize(box(3.6, 2.8, 0.12), rand() < 0.5 ? "#e6e2d8" : "#b9aa94"), g.lx, 1.7, front + 0.1));
    for (let r = 0; r < 4; r++) garage.push(place(colorize(box(3.5, 0.05, 0.05), "#9a948a"), g.lx, 0.75 + r * 0.65, front + 0.18));
    concrete.push(place(box(4.0, 0.05, 6.2), g.lx, 0.04, front + 3.1));
    if (!hasDrivewayCar(h, i)) {
      // an empty driveway still has a snowman or a sled sometimes... keep it simple: a snow pile
      snow.push(place(new IcosahedronGeometry(0.7, 1), g.lx + 1.2, 0.3, front + 4.6));
    }

    // ---- shrubs along the front wall (skip the porch, the garage and the ladder)
    const ladderX = -w * 0.32;
    for (let x = -w / 2 + 1.5; x < w / 2 - 1.5; x += 2.2 + rand() * 1.5) {
      if (Math.abs(x - doorX) < 3 || Math.abs(x - g.lx) < 2.6 || Math.abs(x - ladderX) < 1.4) continue;
      if (rand() < 0.35) continue;
      const r = 0.5 + rand() * 0.45;
      const shrub = new IcosahedronGeometry(r, 1);
      shrub.scale(1.25, 0.85, 1);
      green.push(place(colorize(shrub, rand() < 0.5 ? "#2e5a34" : "#3b6b3c"), x, r * 0.7, front + 0.9));
      const cap = new IcosahedronGeometry(r * 0.8, 1);
      cap.scale(1.2, 0.45, 1);
      snow.push(place(cap, x, r * 1.25, front + 0.9));
    }

    // ---- a little lit tree in some front yards
    if (rand() < 0.4) {
      const tx = doorX + (rand() < 0.5 ? -4.2 : 4.2);
      if (Math.abs(tx - g.lx) > 3 && Math.abs(tx - ladderX) > 2) {
        for (const [y, r, hh] of [
          [1.0, 1.3, 1.6],
          [2.0, 1.0, 1.4],
          [2.9, 0.7, 1.2],
        ] as const) {
          green.push(place(colorize(new ConeGeometry(r, hh, 9), "#1f5130"), tx, y, front + 2.6));
        }
        wood.push(place(colorize(new CylinderGeometry(0.12, 0.14, 0.5, 6), "#4a3326"), tx, 0.25, front + 2.6));
        for (let b = 0; b < 14; b++) {
          const a = b * 2.4;
          const y = 0.6 + (b / 14) * 2.8;
          const rr = 1.25 * (1 - (y - 0.4) / 3.4) + 0.08;
          const p = local(tx + Math.cos(a) * rr, y, front + 2.6 + Math.sin(a) * rr);
          bulbs.push({ ...p, color: BULB_COLORS[b % BULB_COLORS.length] });
        }
      }
    }

    // ---- string lights along the front eave (most houses)
    if (rand() < 0.75) {
      const palette = rand() < 0.3 ? [new Color("#ffe2a0")] : BULB_COLORS;
      const y = ht + 0.2;
      let k = 0;
      for (let x = -w / 2 + 0.4; x <= w / 2 - 0.4; x += 1.0) {
        // a gentle droop between hooks
        const sag = Math.abs(Math.sin((x / 2) * Math.PI)) * 0.18;
        const p = local(x, y - sag, front + 0.35);
        bulbs.push({ ...p, color: palette[k++ % palette.length] });
      }
      // and around the porch roof
      for (let x = -2.2; x <= 2.2; x += 0.55) bulbs.push({ ...local(doorX + x, 3.28, front + 2.9), color: palette[k++ % palette.length] });
    }
  });

  // ---- street lights along the kerbs. Placed block by block, between the
  // intersections (never in a crossing), staggered side to side, clear of parked cars.
  const { blocks, block, street } = city.grid;
  const half = (blocks * block) / 2;
  const kerb = street / 2 - 0.35;
  const cars = parkedCars(city);
  for (let i = 0; i <= blocks; i++) {
    const c = -half + i * block;
    for (let j = 0; j < blocks; j++) {
      const segStart = -half + j * block + street / 2;
      const segLen = block - street;
      [0.12, 0.37, 0.63, 0.88].forEach((t, k) => {
        const a = segStart + segLen * t;
        const side = (k + j) % 2 ? 1 : -1;
        for (const alongX of [true, false]) {
          const x = alongX ? a : c + side * kerb;
          const z = alongX ? c + side * kerb : a;
          if (cars.some((car) => Math.abs(car.x - x) < 3.4 && Math.abs(car.z - z) < 3.4)) continue;
          const post = new CylinderGeometry(0.09, 0.13, 5.6, 8);
          post.translate(x, 2.8, z);
          posts.push(post);
          // arm reaching over the road
          const ax = alongX ? 0 : -side * 0.7;
          const az = alongX ? -side * 0.7 : 0;
          const arm = box(alongX ? 0.1 : 1.4, 0.1, alongX ? 1.4 : 0.1);
          arm.translate(x + ax, 5.55, z + az);
          posts.push(arm);
          lampHeads.push({ x: x + ax * 2, y: 5.25, z: z + az * 2 });
          // a cone shade over the lantern
          const shade = new ConeGeometry(0.42, 0.38, 10, 1, true);
          shade.translate(x + ax * 2, 5.62, z + az * 2);
          posts.push(shade);
          const cap = new CylinderGeometry(0.06, 0.06, 0.2, 6);
          cap.translate(x + ax * 2, 5.85, z + az * 2);
          posts.push(cap);
        }
      });
    }
  }

  return {
    wood: merge(wood),
    snow: merge(snow),
    green: merge(green),
    concrete: merge(concrete),
    garage: merge(garage),
    lampPosts: merge(posts),
    lampHeads,
    bulbs,
  };
}

export default function CityDetails({ city }: { city: City }) {
  const baked = useMemo(() => bake(city), [city]);
  const mats = useMemo(
    () => ({
      wood: new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
      green: new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
      garage: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
      metal: new MeshStandardMaterial({ color: "#2b2f36", roughness: 0.5, metalness: 0.6 }),
      lamp: new MeshBasicMaterial({ color: "#ffe1a6", toneMapped: false }),
      bulb: new MeshBasicMaterial({ toneMapped: false }),
    }),
    [],
  );
  const geos = useMemo(() => {
    // a lantern: a short glowing glass cylinder under the shade
    return { head: new CylinderGeometry(0.2, 0.26, 0.42, 10), bulb: new SphereGeometry(0.085, 6, 4) };
  }, []);

  const heads = useRef<InstancedMesh>(null);
  const bulbs = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const o = new Object3D();
    baked.lampHeads.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z);
      o.updateMatrix();
      heads.current?.setMatrixAt(i, o.matrix);
    });
    baked.bulbs.forEach((b, i) => {
      o.position.set(b.x, b.y, b.z);
      o.updateMatrix();
      bulbs.current?.setMatrixAt(i, o.matrix);
      bulbs.current?.setColorAt(i, b.color);
    });
    for (const r of [heads, bulbs]) {
      if (!r.current) continue;
      r.current.instanceMatrix.needsUpdate = true;
      if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true;
      r.current.computeBoundingSphere();
    }
  }, [baked]);

  // the string lights twinkle: a slow shimmer on the whole set, cheap
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    mats.bulb.color.setScalar(0.85 + Math.sin(t * 2.3) * 0.15);
  });

  return (
    <group>
      <mesh geometry={baked.wood} material={mats.wood} castShadow receiveShadow />
      <mesh geometry={baked.snow} material={snowCover()} receiveShadow />
      <mesh geometry={baked.green} material={mats.green} castShadow />
      <mesh geometry={baked.concrete} material={stone("#9b9790")} receiveShadow />
      <mesh geometry={baked.garage} material={mats.garage} />
      <mesh geometry={baked.lampPosts} material={mats.metal} castShadow />
      <instancedMesh ref={heads} args={[geos.head, mats.lamp, baked.lampHeads.length]} />
      <instancedMesh ref={bulbs} args={[geos.bulb, mats.bulb, baked.bulbs.length]} />
    </group>
  );
}
