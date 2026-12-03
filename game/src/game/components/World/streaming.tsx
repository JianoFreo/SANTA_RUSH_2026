// Chunk streaming, Minecraft style: the world is cut into a grid of cells and only the
// cells near the camera (and in front of it) are drawn. Everything past the render
// distance is already lost in the fog, so nothing visibly pops.
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeElements } from "@react-three/fiber";
import { Frustum, Matrix4, Sphere, Vector3, type BufferGeometry, type Group, type InstancedMesh, type Material } from "three";

/** How far (m) from the camera things are drawn. Set per quality by the canvas. */
export const RenderDistance = createContext(300);

/** Anything this close to the camera stays drawn even when off-screen: it may still cast a shadow into view. */
const SHADOW_KEEP = 45;
/** Re-check visibility every N frames (cheap, but no need to do it every frame). */
const CHECK_EVERY = 4;

const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const _frustum = new Frustum();
const _proj = new Matrix4();
const _sphere = new Sphere();
const _cam = new Vector3();

export interface StreamItem {
  x: number;
  z: number;
  matrix: Matrix4;
  /** Stable id (used to hide single instances, e.g. trees blocking the camera). */
  id?: number;
}

interface Cell {
  center: Vector3;
  radius: number;
  members: number[];
}

function buildCells(items: StreamItem[], size: number, pad: number): Cell[] {
  const map = new Map<string, number[]>();
  items.forEach((it, i) => {
    const key = `${Math.floor(it.x / size)},${Math.floor(it.z / size)}`;
    let list = map.get(key);
    if (!list) map.set(key, (list = []));
    list.push(i);
  });
  return [...map.values()].map((members) => {
    let x = 0;
    let y = 0;
    let z = 0;
    for (const i of members) {
      const e = items[i].matrix.elements;
      x += e[12];
      y += e[13];
      z += e[14];
    }
    const center = new Vector3(x / members.length, y / members.length, z / members.length);
    let radius = 0;
    for (const i of members) {
      const e = items[i].matrix.elements;
      radius = Math.max(radius, Math.hypot(e[12] - center.x, e[13] - center.y, e[14] - center.z));
    }
    return { center, radius: radius + pad, members };
  });
}

/**
 * One InstancedMesh whose instance buffer only holds the cells near the camera: one draw
 * call, but the GPU never touches the far side of the map.
 */
export function StreamedInstances({
  items,
  geometry,
  material,
  castShadow = true,
  receiveShadow = true,
  cellSize = 32,
  pad = 6,
  reach = 1,
  hiddenIds,
}: {
  items: StreamItem[];
  geometry: BufferGeometry;
  material: Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Cell edge (m). */
  cellSize?: number;
  /** How far (m) an instance pokes out from its origin (tree height, rock size). */
  pad?: number;
  /** Fraction of the render distance this layer is drawn to (small props fade sooner). */
  reach?: number;
  /** Ids to hide this frame (read every frame). */
  hiddenIds?: () => ReadonlySet<number>;
}) {
  const range = useContext(RenderDistance) * reach;
  const cells = useMemo(() => buildCells(items, cellSize, pad), [items, cellSize, pad]);
  const byId = useMemo(() => new Map(items.filter((it) => it.id !== undefined).map((it) => [it.id!, it.matrix])), [items]);
  const ref = useRef<InstancedMesh>(null);
  const state = useRef({ tick: 0, key: "-", slotOf: new Map<number, number>(), hidden: new Set<number>() });

  // a new item list or range: rebuild on the next frame
  useEffect(() => {
    state.current.key = "-";
    state.current.tick = 0;
  }, [cells, range]);

  useFrame(({ camera }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const s = state.current;
    const want = hiddenIds?.();

    if (s.tick++ % CHECK_EVERY === 0) {
      camera.getWorldPosition(_cam);
      _frustum.setFromProjectionMatrix(_proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      let key = "";
      const visible: number[] = [];
      cells.forEach((c, ci) => {
        const d = _cam.distanceTo(c.center) - c.radius;
        if (d > range) return;
        if (d > SHADOW_KEEP && !_frustum.intersectsSphere(_sphere.set(c.center, c.radius))) return;
        visible.push(ci);
        key += ci + ",";
      });
      if (key !== s.key) {
        s.key = key;
        s.slotOf.clear();
        s.hidden.clear();
        let n = 0;
        for (const ci of visible) {
          for (const i of cells[ci].members) {
            const it = items[i];
            if (it.id !== undefined) {
              s.slotOf.set(it.id, n);
              if (want?.has(it.id)) {
                mesh.setMatrixAt(n++, HIDDEN);
                s.hidden.add(it.id);
                continue;
              }
            }
            mesh.setMatrixAt(n++, it.matrix);
          }
        }
        mesh.count = n;
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, n * 16);
        mesh.instanceMatrix.needsUpdate = true;
        return;
      }
    }

    // per-frame: hide / show single instances (camera occlusion)
    if (!want) return;
    let dirty = false;
    for (const id of s.hidden) {
      if (want.has(id)) continue;
      const slot = s.slotOf.get(id);
      if (slot !== undefined) mesh.setMatrixAt(slot, byId.get(id)!);
      s.hidden.delete(id);
      dirty = true;
    }
    for (const id of want) {
      if (s.hidden.has(id)) continue;
      const slot = s.slotOf.get(id);
      if (slot === undefined) continue;
      mesh.setMatrixAt(slot, HIDDEN);
      s.hidden.add(id);
      dirty = true;
    }
    if (dirty) {
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  if (items.length === 0) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      // we cull per cell ourselves; the mesh-wide bounds would cover the whole map
      frustumCulled={false}
    />
  );
}

/** A group that is only drawn while the camera is within render distance of it. */
export function Culled({ radius = 20, reach = 1, children, ...props }: { radius?: number; reach?: number; children: ReactNode } & ThreeElements["group"]) {
  const range = useContext(RenderDistance) * reach;
  const ref = useRef<Group>(null);
  const tick = useRef(Math.floor(Math.random() * CHECK_EVERY * 2));
  useFrame(({ camera }) => {
    const g = ref.current;
    if (!g || tick.current++ % (CHECK_EVERY * 2) !== 0) return;
    camera.getWorldPosition(_cam);
    g.visible = _cam.distanceTo(g.position) - radius < range;
  });
  return (
    <group ref={ref} {...props}>
      {children}
    </group>
  );
}
