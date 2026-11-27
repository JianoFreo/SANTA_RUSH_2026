// ~1100 trees in a handful of draw calls: one InstancedMesh per tree part.
import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  TorusGeometry,
  type BufferGeometry,
  type Material,
} from "three";
import type { Runtime } from "../../../../interface/Game";
import type { TreeSpec } from "../../../../utils/forest";
import { heightAt } from "../../../../utils/terrain";

type Placement = (t: TreeSpec, o: Object3D) => void;
/** A tree plus its index in the full forest (the id the camera occlusion uses). */
type Indexed = { t: TreeSpec; i: number };

const HIDDEN = new Matrix4().makeScale(0, 0, 0);

function Layer({
  trees,
  geometry,
  material,
  place,
  castShadow = true,
  hideFor,
}: {
  trees: Indexed[];
  geometry: BufferGeometry;
  material: Material;
  place: Placement;
  castShadow?: boolean;
  /** When given, canopies of trees in runtime.occludedTrees are hidden. */
  hideFor?: RefObject<Runtime>;
}) {
  const ref = useRef<InstancedMesh>(null);
  const matrices = useRef<Matrix4[]>([]);
  const slotOf = useMemo(() => new Map(trees.map((x, slot) => [x.i, slot])), [trees]);
  const hidden = useRef(new Set<number>());

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new Object3D();
    matrices.current = trees.map(({ t }, slot) => {
      o.position.set(0, 0, 0);
      o.rotation.set(0, 0, 0);
      o.scale.set(1, 1, 1);
      place(t, o);
      o.updateMatrix();
      mesh.setMatrixAt(slot, o.matrix);
      return o.matrix.clone();
    });
    hidden.current.clear();
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [trees, place]);

  useFrame(() => {
    const mesh = ref.current;
    if (!hideFor || !mesh) return;
    const want = hideFor.current.occludedTrees;
    let dirty = false;
    for (const i of hidden.current) {
      if (want.has(i)) continue;
      const slot = slotOf.get(i);
      if (slot !== undefined) mesh.setMatrixAt(slot, matrices.current[slot]);
      hidden.current.delete(i);
      dirty = true;
    }
    for (const i of want) {
      if (hidden.current.has(i)) continue;
      const slot = slotOf.get(i);
      if (slot === undefined) continue;
      mesh.setMatrixAt(slot, HIDDEN);
      hidden.current.add(i);
      dirty = true;
    }
    if (dirty) mesh.instanceMatrix.needsUpdate = true;
  });

  if (trees.length === 0) return null;
  return <instancedMesh ref={ref} args={[geometry, material, trees.length]} castShadow={castShadow} receiveShadow />;
}

function stripeTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fbf7f2";
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = "#d42a3a";
  for (let i = -64; i < 128; i += 22) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 11, 0);
    g.lineTo(i + 11 + 64, 64);
    g.lineTo(i + 64, 64);
    g.closePath();
    g.fill();
  }
  const tex = new CanvasTexture(c);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

const LAYERS = [0, 1, 2];

export default function Forest({ trees, runtime }: { trees: TreeSpec[]; runtime: RefObject<Runtime> }) {
  const indexed = useMemo(() => trees.map((t, i) => ({ t, i })), [trees]);
  const conifers = useMemo(() => indexed.filter((x) => x.t.kind !== "cane"), [indexed]);
  const canes = useMemo(() => indexed.filter((x) => x.t.kind === "cane"), [indexed]);

  const assets = useMemo(() => {
    const stripes = stripeTexture();
    return {
      trunkGeo: new CylinderGeometry(0.22, 0.34, 1.8, 6),
      coneGeo: new ConeGeometry(1, 1, 8),
      trunkMat: new MeshStandardMaterial({ color: "#5b3d27", roughness: 1 }),
      needleMats: [
        new MeshStandardMaterial({ color: "#1f4d3a", roughness: 0.9, flatShading: true }),
        new MeshStandardMaterial({ color: "#245a43", roughness: 0.9, flatShading: true }),
        new MeshStandardMaterial({ color: "#2b674c", roughness: 0.9, flatShading: true }),
      ],
      snowMat: new MeshStandardMaterial({ color: "#f4f8ff", roughness: 1, flatShading: true }),
      caneGeo: new CylinderGeometry(0.22, 0.22, 4, 10),
      hookGeo: new TorusGeometry(0.7, 0.22, 8, 16, Math.PI),
      caneMat: new MeshStandardMaterial({ map: stripes, roughness: 0.35 }),
    };
  }, []);

  const placements = useMemo(() => {
    const base = (t: TreeSpec) => heightAt(t.x, t.z) - 0.15;
    const width = (t: TreeSpec) => (t.kind === "fir" ? 1.25 : 1);
    const trunk: Placement = (t, o) => {
      o.position.set(t.x, base(t) + 0.9 * t.scale, t.z);
      o.scale.setScalar(t.scale);
    };
    const layer =
      (i: number): Placement =>
      (t, o) => {
        const r = (2.3 - i * 0.6) * width(t) * t.scale;
        const h = (2.6 - i * 0.3) * t.scale;
        o.position.set(t.x, base(t) + (1.9 + i * 1.35) * t.scale + h / 2, t.z);
        o.rotation.y = t.rot + i;
        o.scale.set(r, h, r);
      };
    const cap: Placement = (t, o) => {
      const r = 0.85 * width(t) * t.scale;
      const h = 1.3 * t.scale;
      o.position.set(t.x, base(t) + (1.9 + 2 * 1.35) * t.scale + 2.3 * t.scale - h / 2 + 0.25 * t.scale, t.z);
      o.rotation.y = t.rot;
      o.scale.set(r, h, r);
    };
    const caneStalk: Placement = (t, o) => {
      o.position.set(t.x, base(t) + 2 * t.scale, t.z);
      o.scale.setScalar(t.scale);
      o.rotation.y = t.rot;
    };
    const caneHook: Placement = (t, o) => {
      const dx = Math.cos(t.rot) * 0.7 * t.scale;
      const dz = -Math.sin(t.rot) * 0.7 * t.scale;
      o.position.set(t.x + dx, base(t) + 4 * t.scale, t.z + dz);
      o.rotation.set(0, t.rot, 0);
      o.scale.setScalar(t.scale);
    };
    return { trunk, layers: LAYERS.map(layer), cap, caneStalk, caneHook };
  }, []);

  return (
    <group>
      <Layer trees={conifers} geometry={assets.trunkGeo} material={assets.trunkMat} place={placements.trunk} />
      {LAYERS.map((i) => (
        <Layer
          key={i}
          trees={conifers}
          geometry={assets.coneGeo}
          material={assets.needleMats[i]}
          place={placements.layers[i]}
          hideFor={runtime}
        />
      ))}
      <Layer trees={conifers} geometry={assets.coneGeo} material={assets.snowMat} place={placements.cap} castShadow={false} hideFor={runtime} />
      <Layer trees={canes} geometry={assets.caneGeo} material={assets.caneMat} place={placements.caneStalk} />
      <Layer trees={canes} geometry={assets.hookGeo} material={assets.caneMat} place={placements.caneHook} hideFor={runtime} />
    </group>
  );
}
