// Night traffic: cars driving both ways down every street, on the right, with
// headlights and tail lights. Each lane has one speed so cars never pile into each
// other; they wrap around at the edge of town. Positions are published in `liveCars`
// so Santa on foot gets shoved out of the way instead of walking through them.
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BoxGeometry, Color, CylinderGeometry, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { City } from "../../../../interface/World";
import { mulberry32 } from "../../../../utils/random";

/** Half-extents of a car (m): sideways, lengthways. */
export const CAR_HALF = { w: 1.0, l: 2.2 };

export interface LiveCar {
  x: number;
  z: number;
  /** Driving direction (unit vector). */
  dx: number;
  dz: number;
}
/** Where every car is this frame (read by the walker). */
export const liveCars: LiveCar[] = [];

const COLORS = ["#b8322a", "#2f5d9e", "#e8e2d4", "#3c3f46", "#2f7a4d", "#c9a227", "#7a2f6b", "#9aa3ad"];

interface Lane {
  /** Fixed coordinate (z for east-west lanes, x for north-south). */
  at: number;
  alongX: boolean;
  dir: 1 | -1;
  speed: number;
  cars: number[];
}

function merged(parts: BufferGeometry[]) {
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;
}

export default function Cars({ city }: { city: City }) {
  const { blocks, block, street } = city.grid;
  const half = (blocks * block) / 2;
  const span = blocks * block + street; // a lane runs the full length of town
  const laneOffset = street * 0.25;

  const lanes = useMemo(() => {
    const rand = mulberry32(1224);
    const out: Lane[] = [];
    for (let i = 0; i <= blocks; i++) {
      const c = -half + i * block;
      // right-hand traffic: heading +x keeps to +z, heading +z keeps to -x
      for (const [alongX, dir, at] of [
        [true, 1, c + laneOffset],
        [true, -1, c - laneOffset],
        [false, 1, c - laneOffset],
        [false, -1, c + laneOffset],
      ] as Array<[boolean, 1 | -1, number]>) {
        const n = 1 + Math.floor(rand() * 2.4);
        const start = rand() * span;
        out.push({ at, alongX, dir, speed: 7 + rand() * 7, cars: Array.from({ length: n }, (_, k) => (start + (span / n) * k) % span) });
      }
    }
    return out;
  }, [blocks, block, half, span, laneOffset]);
  const count = lanes.reduce((n, l) => n + l.cars.length, 0);

  const assets = useMemo(() => {
    const body = new BoxGeometry(CAR_HALF.w * 2, 0.75, CAR_HALF.l * 2);
    body.translate(0, 0.7, 0);
    const cabin = new BoxGeometry(CAR_HALF.w * 1.8, 0.65, CAR_HALF.l * 1.05);
    cabin.translate(0, 1.38, -0.25);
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
    const heads = merged(
      [-0.62, 0.62].map((x) => {
        const g = new BoxGeometry(0.42, 0.2, 0.05);
        g.translate(x, 0.82, CAR_HALF.l + 0.01);
        return g;
      }),
    );
    const tails = merged(
      [-0.65, 0.65].map((x) => {
        const g = new BoxGeometry(0.36, 0.16, 0.05);
        g.translate(x, 0.85, -CAR_HALF.l - 0.01);
        return g;
      }),
    );
    return {
      body,
      cabin,
      wheels,
      heads,
      tails,
      paint: new MeshStandardMaterial({ roughness: 0.35, metalness: 0.4 }),
      glass: new MeshStandardMaterial({ color: "#1b2433", roughness: 0.15, metalness: 0.6 }),
      rubber: new MeshStandardMaterial({ color: "#151515", roughness: 0.9 }),
      headMat: new MeshBasicMaterial({ color: "#fff2c4", toneMapped: false }),
      tailMat: new MeshBasicMaterial({ color: "#ff2a2a", toneMapped: false }),
    };
  }, []);

  const refs = {
    body: useRef<InstancedMesh>(null),
    cabin: useRef<InstancedMesh>(null),
    wheels: useRef<InstancedMesh>(null),
    heads: useRef<InstancedMesh>(null),
    tails: useRef<InstancedMesh>(null),
  };

  useLayoutEffect(() => {
    const mesh = refs.body.current;
    if (!mesh) return;
    const rand = mulberry32(77);
    const c = new Color();
    for (let i = 0; i < count; i++) mesh.setColorAt(i, c.set(COLORS[Math.floor(rand() * COLORS.length)]));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [count]); // eslint-disable-line react-hooks/exhaustive-deps

  const o = useMemo(() => new Object3D(), []);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    let i = 0;
    liveCars.length = 0;
    for (const lane of lanes) {
      for (let k = 0; k < lane.cars.length; k++) {
        lane.cars[k] = (lane.cars[k] + lane.speed * dt) % span;
        const along = -span / 2 + lane.cars[k];
        const pos = lane.dir * along;
        const x = lane.alongX ? pos : lane.at;
        const z = lane.alongX ? lane.at : pos;
        const dx = lane.alongX ? lane.dir : 0;
        const dz = lane.alongX ? 0 : lane.dir;
        liveCars.push({ x, z, dx, dz });
        o.position.set(x, 0, z);
        o.rotation.set(0, Math.atan2(dx, dz), 0);
        o.updateMatrix();
        for (const r of Object.values(refs)) r.current?.setMatrixAt(i, o.matrix);
        i++;
      }
    }
    for (const r of Object.values(refs)) if (r.current) r.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={refs.body} args={[assets.body, assets.paint, count]} castShadow frustumCulled={false} />
      <instancedMesh ref={refs.cabin} args={[assets.cabin, assets.glass, count]} frustumCulled={false} />
      <instancedMesh ref={refs.wheels} args={[assets.wheels, assets.rubber, count]} frustumCulled={false} />
      <instancedMesh ref={refs.heads} args={[assets.heads, assets.headMat, count]} frustumCulled={false} />
      <instancedMesh ref={refs.tails} args={[assets.tails, assets.tailMat, count]} frustumCulled={false} />
    </group>
  );
}
