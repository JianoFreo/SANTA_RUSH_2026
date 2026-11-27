// Parked cars: one in front of many garages, and a scatter along the kerbs, all
// dusted with snow. They're solid for Santa on foot (the walker reads `liveCars`).
// Deterministic, so every player sees the same cars in the same places.
import { useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, Color, CylinderGeometry, InstancedMesh, MeshStandardMaterial, Object3D, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { City, CityHouse } from "../../../../interface/World";
import { mulberry32 } from "../../../../utils/random";
import { snowCover } from "../../World/surfaces";

/** Half-extents of a car (m): sideways, lengthways. */
export const CAR_HALF = { w: 1.0, l: 2.2 };

export interface LiveCar {
  x: number;
  z: number;
  /** Which way the car points (unit vector). */
  dx: number;
  dz: number;
}
/** Every parked car (read by the walker to keep Santa out of them). */
export const liveCars: LiveCar[] = [];

const COLORS = ["#b8322a", "#2f5d9e", "#e8e2d4", "#3c3f46", "#2f7a4d", "#c9a227", "#7a2f6b", "#9aa3ad", "#1f2a3a"];

/** Local point on a house's front -> world. */
function fromHouse(h: CityHouse, lx: number, lz: number) {
  const cos = Math.cos(h.rotation);
  const sin = Math.sin(h.rotation);
  return { x: h.x + lx * cos + lz * sin, z: h.z - lx * sin + lz * cos };
}

/** Where the garage (and its driveway car) sits on a house's front. */
export function garageOf(h: CityHouse) {
  const lx = h.width * 0.4;
  return { lx, ...fromHouse(h, lx, h.depth / 2 + 2.8) };
}

/** Does this house have a car in the driveway? (deterministic) */
export const hasDrivewayCar = (_h: CityHouse, i: number) => mulberry32(9000 + i)() < 0.65;

export function parkedCars(city: City): LiveCar[] {
  const out: LiveCar[] = [];
  city.houses.forEach((h, i) => {
    if (!hasDrivewayCar(h, i)) return;
    const g = garageOf(h);
    // nose toward the garage door
    out.push({ x: g.x, z: g.z, dx: -Math.sin(h.rotation), dz: -Math.cos(h.rotation) });
  });

  // kerbside parking along both sides of every street, clear of corners and driveways
  const { blocks, block, street } = city.grid;
  const half = (blocks * block) / 2;
  const rand = mulberry32(4242);
  const kerb = street / 2 - 2.0; // parked a little in from the kerb, clear of the lamp posts
  for (let i = 0; i <= blocks; i++) {
    const c = -half + i * block;
    for (let a = -half; a <= half; a += 7) {
      const toCorner = Math.abs(((a + half) % block) - block / 2);
      if (toCorner > block / 2 - 12) continue; // keep intersections clear
      for (const side of [-1, 1]) {
        if (rand() > 0.22) continue;
        for (const alongX of [true, false]) {
          const x = alongX ? a : c + side * kerb;
          const z = alongX ? c + side * kerb : a;
          if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 6.5)) continue;
          const dir = rand() < 0.5 ? 1 : -1;
          out.push({ x, z, dx: alongX ? dir : 0, dz: alongX ? 0 : dir });
        }
      }
    }
  }
  return out;
}

function merged(parts: BufferGeometry[]) {
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;
}

export default function Cars({ city }: { city: City }) {
  const cars = useMemo(() => {
    const list = parkedCars(city);
    liveCars.length = 0;
    liveCars.push(...list);
    return list;
  }, [city]);

  const assets = useMemo(() => {
    const body = new BoxGeometry(CAR_HALF.w * 2, 0.75, CAR_HALF.l * 2);
    body.translate(0, 0.7, 0);
    const cabin = new BoxGeometry(CAR_HALF.w * 1.8, 0.65, CAR_HALF.l * 1.05);
    cabin.translate(0, 1.38, -0.25);
    const snow = merged([
      (() => {
        const g = new BoxGeometry(CAR_HALF.w * 1.75, 0.14, CAR_HALF.l * 1.0);
        g.translate(0, 1.77, -0.25);
        return g;
      })(),
      (() => {
        const g = new BoxGeometry(CAR_HALF.w * 1.9, 0.1, 0.9);
        g.translate(0, 1.12, CAR_HALF.l - 0.5);
        return g;
      })(),
    ]);
    const wheels = merged(
      [-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => {
          const w = new CylinderGeometry(0.36, 0.36, 0.28, 12);
          w.rotateZ(Math.PI / 2);
          w.translate(sx * (CAR_HALF.w - 0.05), 0.36, sz * (CAR_HALF.l - 0.65));
          return w;
        }),
      ),
    );
    const lights = merged(
      [-0.62, 0.62].flatMap((x) => {
        const head = new BoxGeometry(0.42, 0.2, 0.05);
        head.translate(x, 0.82, CAR_HALF.l + 0.01);
        const tail = new BoxGeometry(0.36, 0.16, 0.05);
        tail.translate(x, 0.85, -CAR_HALF.l - 0.01);
        return [head, tail];
      }),
    );
    return {
      body,
      cabin,
      snow,
      wheels,
      lights,
      paint: new MeshStandardMaterial({ roughness: 0.35, metalness: 0.4 }),
      glass: new MeshStandardMaterial({ color: "#1b2433", roughness: 0.15, metalness: 0.6 }),
      rubber: new MeshStandardMaterial({ color: "#151515", roughness: 0.9 }),
      lamp: new MeshStandardMaterial({ color: "#d8d2c4", roughness: 0.3 }),
    };
  }, []);

  const refs = [useRef<InstancedMesh>(null), useRef<InstancedMesh>(null), useRef<InstancedMesh>(null), useRef<InstancedMesh>(null), useRef<InstancedMesh>(null)];

  useLayoutEffect(() => {
    const o = new Object3D();
    const rand = mulberry32(77);
    const c = new Color();
    cars.forEach((car, i) => {
      o.position.set(car.x, 0.02, car.z);
      o.rotation.set(0, Math.atan2(car.dx, car.dz), 0);
      o.updateMatrix();
      for (const r of refs) r.current?.setMatrixAt(i, o.matrix);
      refs[0].current?.setColorAt(i, c.set(COLORS[Math.floor(rand() * COLORS.length)]));
    });
    for (const r of refs) {
      if (!r.current) continue;
      r.current.instanceMatrix.needsUpdate = true;
      if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true;
      r.current.computeBoundingSphere();
    }
  }, [cars]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <group>
      <instancedMesh ref={refs[0]} args={[assets.body, assets.paint, cars.length]} castShadow receiveShadow />
      <instancedMesh ref={refs[1]} args={[assets.cabin, assets.glass, cars.length]} />
      <instancedMesh ref={refs[2]} args={[assets.snow, snowCover(), cars.length]} />
      <instancedMesh ref={refs[3]} args={[assets.wheels, assets.rubber, cars.length]} />
      <instancedMesh ref={refs[4]} args={[assets.lights, assets.lamp, cars.length]} />
    </group>
  );
}
