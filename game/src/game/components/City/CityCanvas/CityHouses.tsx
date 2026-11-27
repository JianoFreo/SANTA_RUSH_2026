// The whole city in a handful of draw calls. Every house's walls, roofs, chimneys and
// doors are baked into a few merged meshes (house colours as vertex colours). Windows
// are one instanced mesh whose per-window colour flips with each house's bedtime, on
// the same clock the server uses to call a bust. Gold markers float over chimneys
// still waiting for a gift during a delivery night.
import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  Color,
  ExtrudeGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  Shape,
  BoxGeometry,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Runtime } from "../../../../interface/Game";
import type { CityHouse } from "../../../../interface/World";
import { CHIMNEY_HALF, kidsAwake, ladderOf, roofRise } from "../../../../utils/city";
import { metricBox, snowCover, stone, surface } from "../../World/surfaces";
import { mulberry32 } from "../../../../utils/random";
import { ownColour, wallMaterial, WALL_STYLES, type WallStyle } from "./wallPatterns";

const TRIMS = ["#f1ece2", "#e8dcc6", "#3d2b22", "#2c3e50", "#6b2e2e", "#f4f1ea"];
const SHUTTERS = ["#2f5d3a", "#7a1f24", "#24384f", "#3a2a20", "#5b6b3a"];

/** A house's look, fixed by its index so everyone sees the same street. */
export function houseLook(index: number) {
  const rand = mulberry32(3000 + index);
  return {
    style: WALL_STYLES[Math.floor(rand() * WALL_STYLES.length)] as WallStyle,
    trim: TRIMS[Math.floor(rand() * TRIMS.length)],
    shutters: rand() < 0.55 ? SHUTTERS[Math.floor(rand() * SHUTTERS.length)] : null,
  };
}

const LIT = new Color("#ffcf7a");
const DARK = new Color("#1a2238");

function colorize(g: BufferGeometry, hex: string): BufferGeometry {
  const c = new Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new BufferAttribute(arr, 3));
  return g;
}

function prism(length: number, span: number, height: number) {
  const s = new Shape();
  s.moveTo(-span / 2, 0);
  s.lineTo(span / 2, 0);
  s.lineTo(0, height);
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth: length, bevelEnabled: false });
  g.translate(0, 0, -length / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

function blanket(length: number, span: number, height: number) {
  const w = span / 2 - 0.3;
  const h = height * (w / (span / 2));
  const s = new Shape();
  s.moveTo(-w, height - h);
  s.quadraticCurveTo(-w * 0.5, height - h * 0.42, 0, height + 0.28);
  s.quadraticCurveTo(w * 0.5, height - h * 0.42, w, height - h);
  s.lineTo(0, height - h * 0.2);
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth: length + 0.2, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0.06, -(length + 0.2) / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

/** Clone a metric box so per-house transforms don't touch the shared cache. */
const box = (w: number, h: number, d: number) => metricBox(w, h, d).clone();

interface Baked {
  /** One merged wall mesh per design. */
  walls: Array<{ style: WallStyle; geometry: BufferGeometry }>;
  /** Doors, cornices and corner boards in each house's trim colour. */
  trim: BufferGeometry;
  /** Window frames + sills (same matrices as the windows), and shutters. */
  frames: Array<{ matrix: Matrix4; color: Color }>;
  shutters: Array<{ matrix: Matrix4; color: Color }>;
  stoneParts: BufferGeometry;
  roofs: BufferGeometry;
  snow: BufferGeometry;
  openings: BufferGeometry;
  ladders: BufferGeometry;
  windows: Array<{ matrix: Matrix4; house: number }>;
}

function bake(houses: CityHouse[]): Baked {
  const walls = new Map<WallStyle, BufferGeometry[]>();
  const trim: BufferGeometry[] = [];
  const frames: Baked["frames"] = [];
  const shutters: Baked["shutters"] = [];
  const stoneParts: BufferGeometry[] = [];
  const roofs: BufferGeometry[] = [];
  const snow: BufferGeometry[] = [];
  const openings: BufferGeometry[] = [];
  const ladders: BufferGeometry[] = [];
  const windows: Baked["windows"] = [];
  const o = new Object3D();

  houses.forEach((hs, index) => {
    const { width: w, depth: d, height: h } = hs;
    const place = (g: BufferGeometry, x: number, y: number, z: number) => {
      o.position.set(hs.x, 0, hs.z);
      o.rotation.set(0, hs.rotation, 0);
      o.updateMatrix();
      g.translate(x, y, z);
      g.applyMatrix4(o.matrix);
      return g;
    };

    const look = houseLook(index);
    stoneParts.push(place(box(w + 0.3, 0.6, d + 0.3), 0, 0.2, 0));
    // brick and stone keep their own colour, with just a hint of the house colour
    const tint = ownColour(look.style) ? new Color("#ffffff").lerp(new Color(hs.wall_color), 0.25).getStyle() : hs.wall_color;
    const list = walls.get(look.style) ?? [];
    list.push(place(colorize(box(w, h, d), tint), 0, h / 2 + 0.3, 0));
    walls.set(look.style, list);
    // front door with a frame, a cornice under the eaves and corner boards
    trim.push(place(colorize(box(1.6, 2.6, 0.15), hs.roof_color), w * 0.2, 1.6, d / 2 + 0.05));
    trim.push(place(colorize(box(2.0, 2.9, 0.1), look.trim), w * 0.2, 1.65, d / 2 + 0.02));
    trim.push(place(colorize(box(w + 0.45, 0.4, d + 0.45), look.trim), 0, h + 0.1, 0));
    trim.push(place(colorize(box(w + 0.2, 0.18, d + 0.2), look.trim), 0, 3.55, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) trim.push(place(colorize(box(0.4, h, 0.4), look.trim), sx * (w / 2), h / 2 + 0.3, sz * (d / 2)));

    const rise = roofRise(hs);
    if (hs.roof === "gable") {
      roofs.push(place(colorize(prism(w + 0.6, d + 0.8, rise), hs.roof_color), 0, h + 0.3, 0));
      snow.push(place(blanket(w + 0.6, d + 0.8, rise), 0, h + 0.3, 0));
    } else {
      stoneParts.push(place(box(w + 0.4, 0.3, d + 0.4), 0, h + 0.45, 0));
      snow.push(place(box(w + 0.1, 0.25, d + 0.1), 0, h + 0.7, 0));
    }

    // chimney in world space, so its top matches the server's numbers exactly
    const chimneyH = hs.chimney.top - h;
    const chimney = box(CHIMNEY_HALF * 2, chimneyH, CHIMNEY_HALF * 2);
    chimney.translate(hs.chimney.x, h + chimneyH / 2, hs.chimney.z);
    stoneParts.push(chimney);
    const hole = new PlaneGeometry(CHIMNEY_HALF * 1.5, CHIMNEY_HALF * 1.5).toNonIndexed();
    hole.rotateX(-Math.PI / 2);
    hole.translate(hs.chimney.x, hs.chimney.top + 0.02, hs.chimney.z);
    openings.push(hole);

    // the ladder up the front wall (same spot the walker climbs, see ladderOf)
    const lx = -w * 0.32;
    const lz = d / 2 + 0.45;
    const lt = ladderOf(hs).top + 0.6;
    for (const side of [-0.45, 0.45]) ladders.push(place(box(0.09, lt, 0.09), lx + side, lt / 2, lz));
    for (let y = 0.35; y < lt; y += 0.4) ladders.push(place(box(0.9, 0.06, 0.06), lx, y, lz));

    // windows, front and back, framed; shutters on some houses. Keep the ground floor
    // clear of the front door, the garage and the ladder.
    const rows = Math.max(1, Math.floor(h / 3.2));
    const cols = Math.max(2, Math.floor(w / 3.2));
    const trimColor = new Color(look.trim);
    const shutterColor = look.shutters ? new Color(look.shutters) : null;
    o.position.set(hs.x, 0, hs.z);
    o.rotation.set(0, hs.rotation, 0);
    o.updateMatrix();
    const houseM = o.matrix.clone();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = -w / 2 + (w / cols) * (c + 0.5);
        const y = 1.9 + r * 3.1;
        if (Math.abs(x + w * 0.32) < 1.3) continue; // the ladder
        for (const [z, ry, isFront] of [
          [d / 2 + 0.06, 0, true],
          [-d / 2 - 0.06, Math.PI, false],
        ] as const) {
          if (isFront && r === 0 && (Math.abs(x - w * 0.2) < 2.4 || Math.abs(x - w * 0.4) < 2.8)) continue; // door, garage
          const matrix = new Matrix4().multiplyMatrices(houseM, new Matrix4().makeRotationY(ry).setPosition(x, y, z));
          windows.push({ matrix, house: index });
          frames.push({ matrix, color: trimColor });
          if (shutterColor) shutters.push({ matrix, color: shutterColor });
        }
      }
    }
  });

  const merge = (list: BufferGeometry[]) => {
    const prepared = list.map((g) => {
      const n = g.index ? g.toNonIndexed() : g;
      n.clearGroups();
      return n;
    });
    // all inputs must share the same attribute set
    const withColor = prepared.some((g) => g.attributes.color);
    if (withColor) for (const g of prepared) if (!g.attributes.color) colorize(g, "#ffffff");
    for (const g of prepared) if (!g.attributes.uv) g.setAttribute("uv", new BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    return mergeGeometries(prepared, false)!;
  };

  return {
    walls: [...walls].map(([style, list]) => ({ style, geometry: merge(list) })),
    trim: merge(trim),
    frames,
    shutters,
    stoneParts: merge(stoneParts),
    roofs: merge(roofs),
    snow: merge(snow),
    openings: merge(openings),
    ladders: merge(ladders),
    windows,
  };
}

interface Props {
  houses: CityHouse[];
  delivered: Set<string>;
  runtime: RefObject<Runtime>;
  /** Show gold markers over chimneys still waiting (delivery nights only). */
  markers: boolean;
}

export default function CityHouses({ houses, delivered, runtime, markers }: Props) {
  const baked = useMemo(() => bake(houses), [houses]);
  const mats = useMemo(
    () => ({
      roofs: surface("red_slate_roof_tiles_01", { tile: 1.4, reliefOnly: true, vertexColors: true, normalScale: 1.2 }),
      hole: new MeshBasicMaterial({ color: "#05070c" }),
      ladder: new MeshStandardMaterial({ color: "#6b4a2e", roughness: 0.8 }),
      trim: new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
      frame: new MeshStandardMaterial({ roughness: 0.6 }),
      window: new MeshBasicMaterial({ toneMapped: false }),
      marker: new MeshStandardMaterial({ color: "#ffd24d", emissive: "#ffb000", emissiveIntensity: 1.8, toneMapped: false }),
    }),
    [],
  );
  const windowGeo = useMemo(() => new PlaneGeometry(1.1, 1.4), []);
  // frame + sill around each window, and a pair of shutters (window-local space)
  const frameGeo = useMemo(() => {
    const parts = [
      [1.45, 0.14, 0.1, 0, 0.77, -0.02],
      [1.45, 0.14, 0.1, 0, -0.77, -0.02],
      [0.14, 1.6, 0.1, -0.66, 0, -0.02],
      [0.14, 1.6, 0.1, 0.66, 0, -0.02],
      [0.1, 1.4, 0.05, 0, 0, 0.03], // the mullion, just proud of the glass
      [1.75, 0.12, 0.3, 0, -0.9, 0.06], // the sill
    ].map(([w, h, d, x, y, z]) => {
      const g = new BoxGeometry(w, h, d);
      g.translate(x, y, z);
      return g.toNonIndexed();
    });
    return mergeGeometries(parts, false)!;
  }, []);
  const shutterGeo = useMemo(() => {
    const parts = [-1, 1].map((s) => {
      const g = new BoxGeometry(0.55, 1.55, 0.06);
      g.translate(s * 1.0, 0, -0.03);
      return g.toNonIndexed();
    });
    return mergeGeometries(parts, false)!;
  }, []);
  const framesRef = useRef<InstancedMesh>(null);
  const shuttersRef = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    for (const [ref, list] of [
      [framesRef, baked.frames],
      [shuttersRef, baked.shutters],
    ] as const) {
      const mesh = ref.current;
      if (!mesh) continue;
      list.forEach((f, i) => {
        mesh.setMatrixAt(i, f.matrix);
        mesh.setColorAt(i, f.color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [baked]);
  const markerGeo = useMemo(() => new OctahedronGeometry(0.55, 0), []);

  const windowsRef = useRef<InstancedMesh>(null);
  const markersRef = useRef<InstancedMesh>(null);
  const awake = useRef<boolean[]>([]);
  const lastCheck = useRef(0);

  useLayoutEffect(() => {
    const mesh = windowsRef.current;
    if (!mesh) return;
    baked.windows.forEach((w, i) => {
      mesh.setMatrixAt(i, w.matrix);
      mesh.setColorAt(i, DARK);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    awake.current = houses.map(() => false);
  }, [baked, houses]);

  useFrame((state) => {
    // bedtime: re-check every half second, recolour only houses that changed
    const now = state.clock.elapsedTime;
    const win = windowsRef.current;
    if (win && now - lastCheck.current > 0.5) {
      lastCheck.current = now;
      const t = Date.now() / 1000 + runtime.current.serverOffset;
      const changed = new Set<number>();
      houses.forEach((h, i) => {
        const a = kidsAwake(h, t);
        if (a !== awake.current[i]) {
          awake.current[i] = a;
          changed.add(i);
        }
      });
      if (changed.size) {
        baked.windows.forEach((w, i) => {
          if (changed.has(w.house)) win.setColorAt(i, awake.current[w.house] ? LIT : DARK);
        });
        if (win.instanceColor) win.instanceColor.needsUpdate = true;
      }
    }

    // markers bob and spin over chimneys still waiting
    const mk = markersRef.current;
    if (mk) {
      const o = new Object3D();
      houses.forEach((h, i) => {
        const show = markers && !delivered.has(h.house_id);
        o.position.set(h.chimney.x, h.chimney.top + 2.6 + Math.sin(now * 2 + h.awake_phase) * 0.3, h.chimney.z);
        o.rotation.set(0, now * 1.5, 0);
        o.scale.setScalar(show ? 1 : 0);
        o.updateMatrix();
        mk.setMatrixAt(i, o.matrix);
      });
      mk.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {baked.walls.map((w) => (
        <mesh key={w.style} geometry={w.geometry} material={wallMaterial(w.style)} castShadow receiveShadow />
      ))}
      <mesh geometry={baked.trim} material={mats.trim} castShadow receiveShadow />
      <instancedMesh ref={framesRef} args={[frameGeo, mats.frame, baked.frames.length]} castShadow />
      <instancedMesh ref={shuttersRef} args={[shutterGeo, mats.frame, Math.max(1, baked.shutters.length)]} />
      <mesh geometry={baked.stoneParts} material={stone("#a39a92")} castShadow receiveShadow />
      <mesh geometry={baked.roofs} material={mats.roofs} castShadow receiveShadow />
      <mesh geometry={baked.snow} material={snowCover()} castShadow receiveShadow />
      <mesh geometry={baked.openings} material={mats.hole} />
      <mesh geometry={baked.ladders} material={mats.ladder} castShadow />
      <instancedMesh ref={windowsRef} args={[windowGeo, mats.window, baked.windows.length]} />
      <instancedMesh ref={markersRef} args={[markerGeo, mats.marker, houses.length]} frustumCulled={false} />
    </group>
  );
}
