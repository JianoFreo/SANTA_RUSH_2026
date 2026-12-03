// ~1100 trees in a handful of draw calls: one InstancedMesh per shape variant, holding
// only the chunks near the camera.
// Canopies between the camera and Santa are hidden (runtime.occludedTrees).
import { useMemo, type RefObject } from "react";
import {
  CanvasTexture,
  DoubleSide,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  type BufferGeometry,
  type Material,
} from "three";
import type { Runtime } from "../../../../interface/Game";
import type { TreeSpec } from "../../../../utils/forest";
import { heightAt } from "../../../../utils/terrain";
import { buildCandyCane, buildPine, buildTrunk } from "../../../../utils/treeGeometry";
import { surface } from "../surfaces";
import { StreamedInstances, type StreamItem } from "../streaming";

type Placement = (t: TreeSpec, o: Object3D) => void;
/** A tree plus its index in the full forest (the id the camera occlusion uses). */
type Indexed = { t: TreeSpec; i: number };

const PINE_VARIANTS = 3;
const FIR_VARIANTS = 2;

/** One shape of tree, streamed in by chunk (see streaming.tsx). */
function Layer({
  trees,
  geometry,
  material,
  place,
  hideFor,
}: {
  trees: Indexed[];
  geometry: BufferGeometry;
  material: Material;
  place: Placement;
  /** When given, canopies of trees in runtime.occludedTrees are hidden. */
  hideFor?: RefObject<Runtime>;
}) {
  const items = useMemo<StreamItem[]>(() => {
    const o = new Object3D();
    return trees.map(({ t, i }) => {
      o.position.set(0, 0, 0);
      o.rotation.set(0, 0, 0);
      o.scale.set(1, 1, 1);
      place(t, o);
      o.updateMatrix();
      return { x: t.x, z: t.z, matrix: o.matrix.clone(), id: i };
    });
  }, [trees, place]);
  const hiddenIds = useMemo(() => (hideFor ? () => hideFor.current.occludedTrees : undefined), [hideFor]);
  return <StreamedInstances items={items} geometry={geometry} material={material} pad={16} hiddenIds={hiddenIds} />;
}

function stripeTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fbf6ee";
  g.fillRect(0, 0, 128, 64);
  // two red bands and a thin pink one per tile, slanted so they spiral
  const bands: Array<[number, number, string]> = [
    [0, 34, "#c8102e"],
    [52, 8, "#e86a7a"],
    [74, 34, "#c8102e"],
  ];
  for (const [offset, width, color] of bands) {
    g.fillStyle = color;
    for (const shift of [0, 128, -128]) {
      g.beginPath();
      g.moveTo(offset + shift, 0);
      g.lineTo(offset + shift + width, 0);
      g.lineTo(offset + shift + width - 64, 64);
      g.lineTo(offset + shift - 64, 64);
      g.closePath();
      g.fill();
    }
  }
  const tex = new CanvasTexture(c);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(9, 1);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Stable per-tree variant pick. */
const variantOf = (t: TreeSpec, n: number) => Math.abs(Math.floor(t.x * 13.7 + t.z * 7.3)) % n;

export default function Forest({ trees, runtime }: { trees: TreeSpec[]; runtime: RefObject<Runtime> }) {
  const indexed = useMemo(() => trees.map((t, i) => ({ t, i })), [trees]);
  const conifers = useMemo(() => indexed.filter((x) => x.t.kind !== "cane"), [indexed]);
  const canes = useMemo(() => indexed.filter((x) => x.t.kind === "cane"), [indexed]);

  const shapes = useMemo(
    () => ({
      pines: Array.from({ length: PINE_VARIANTS }, (_, v) => buildPine(v + 1, false)),
      firs: Array.from({ length: FIR_VARIANTS }, (_, v) => buildPine(v + 11, true)),
    }),
    [],
  );

  const groups = useMemo(() => {
    const pines = shapes.pines.map(() => [] as Indexed[]);
    const firs = shapes.firs.map(() => [] as Indexed[]);
    for (const x of conifers) {
      if (x.t.kind === "fir") firs[variantOf(x.t, FIR_VARIANTS)].push(x);
      else pines[variantOf(x.t, PINE_VARIANTS)].push(x);
    }
    return { pines, firs };
  }, [conifers, shapes]);

  const assets = useMemo(() => {
    const top = Math.max(...shapes.pines.map((p) => p.top), ...shapes.firs.map((p) => p.top));
    return {
      trunkGeo: buildTrunk(top * 0.85),
      trunkMat: surface("bark_brown_02", { tile: 1.1, color: "#9a8270", normalScale: 1.6 }),
      needleMat: new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: DoubleSide }),
      caneGeo: buildCandyCane(),
      caneMat: new MeshPhysicalMaterial({
        map: stripeTexture(),
        roughness: 0.32,
        clearcoat: 1,
        clearcoatRoughness: 0.15,
      }),
    };
  }, [shapes]);

  const placements = useMemo(() => {
    const base = (t: TreeSpec) => heightAt(t.x, t.z) - 0.25;
    const trunk: Placement = (t, o) => {
      o.position.set(t.x, base(t), t.z);
      o.rotation.y = t.rot;
      o.scale.setScalar(t.scale);
    };
    const foliage: Placement = (t, o) => {
      o.position.set(t.x, base(t), t.z);
      o.rotation.set(Math.sin(t.rot * 3) * 0.03, t.rot, Math.cos(t.rot * 5) * 0.03);
      o.scale.set(t.scale * (0.92 + Math.sin(t.rot) * 0.08), t.scale, t.scale);
    };
    const cane: Placement = (t, o) => {
      o.position.set(t.x, base(t) + 0.2, t.z);
      o.rotation.set(Math.sin(t.rot) * 0.05, t.rot, Math.cos(t.rot) * 0.05);
      o.scale.setScalar(t.scale);
    };
    return { trunk, foliage, cane };
  }, []);

  return (
    <group>
      <Layer trees={conifers} geometry={assets.trunkGeo} material={assets.trunkMat} place={placements.trunk} />
      {groups.pines.map((list, v) => (
        <Layer
          key={`p${v}`}
          trees={list}
          geometry={shapes.pines[v].foliage}
          material={assets.needleMat}
          place={placements.foliage}
          hideFor={runtime}
        />
      ))}
      {groups.firs.map((list, v) => (
        <Layer
          key={`f${v}`}
          trees={list}
          geometry={shapes.firs[v].foliage}
          material={assets.needleMat}
          place={placements.foliage}
          hideFor={runtime}
        />
      ))}
      <Layer trees={canes} geometry={assets.caneGeo} material={assets.caneMat} place={placements.cane} hideFor={runtime} />
    </group>
  );
}
