// Instanced boulders: noise-displaced spheres, half buried, with snow settled on
// their upward-facing surfaces (vertex colour) over a scanned rock relief.
import { useLayoutEffect, useMemo, useRef } from "react";
import { BufferAttribute, Color, IcosahedronGeometry, InstancedMesh, Object3D, Vector3 } from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm } from "../../../../utils/noise";
import type { RockSpec } from "../../../../utils/rocks";
import { heightAt } from "../../../../utils/terrain";
import { surface } from "../surfaces";

function rockGeometry(seed: number) {
  // weld the sphere first (drop uv/normal so seam vertices merge and shade smoothly)
  const raw = new IcosahedronGeometry(1, 4);
  raw.deleteAttribute("uv");
  raw.deleteAttribute("normal");
  const g = mergeVertices(raw);
  const pos = g.attributes.position as BufferAttribute;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = fbm(v.x * 1.3 + seed * 11, v.y * 1.3, v.z * 1.3 + seed * 5, 5);
    // flatter facets + lumpy noise reads as weathered granite
    const facet = Math.round(fbm(v.x * 0.9 + seed, v.y * 0.9, v.z * 0.9, 2) * 4) / 4;
    v.multiplyScalar(1 + n * 0.38 + facet * 0.12);
    v.y *= 0.62;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();

  const normals = g.attributes.normal as BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const rock = new Color("#6f6a66");
  const rockDark = new Color("#4a4744");
  const snow = new Color("#f2f6ff");
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const ny = normals.getY(i);
    const n = fbm(pos.getX(i) * 3 + seed, pos.getY(i) * 3, pos.getZ(i) * 3, 3);
    c.copy(rockDark).lerp(rock, 0.5 + n);
    const snowiness = Math.min(1, Math.max(0, (ny - 0.45 + n * 0.35) * 4));
    c.lerp(snow, snowiness);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new BufferAttribute(colors, 3));

  // seamless planar-blend UVs for the relief map (no spherical seam)
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = pos.getX(i) + pos.getZ(i) * 0.7;
    uvs[i * 2 + 1] = pos.getY(i) + pos.getZ(i) * 0.35;
  }
  g.setAttribute("uv", new BufferAttribute(uvs, 2));
  return g;
}

export default function Rocks({ rocks }: { rocks: RockSpec[] }) {
  const geometries = useMemo(() => [0, 1, 2].map(rockGeometry), []);
  const material = useMemo(
    () => surface("aerial_rocks_02", { tile: 1.2, reliefOnly: true, vertexColors: true, normalScale: 1.4 }),
    [],
  );
  const groups = useMemo(() => [0, 1, 2].map((v) => rocks.filter((r) => r.variant === v)), [rocks]);

  return (
    <group>
      {groups.map((list, v) => (
        <RockLayer key={v} rocks={list} geometry={geometries[v]} material={material} />
      ))}
    </group>
  );
}

function RockLayer({
  rocks,
  geometry,
  material,
}: {
  rocks: RockSpec[];
  geometry: ReturnType<typeof rockGeometry>;
  material: ReturnType<typeof surface>;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new Object3D();
    rocks.forEach((r, i) => {
      o.position.set(r.x, heightAt(r.x, r.z) - r.size * 0.18, r.z);
      o.rotation.set(r.tilt, r.rot, r.tilt * 0.6);
      o.scale.set(r.size * 1.15, r.size, r.size);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [rocks]);
  if (rocks.length === 0) return null;
  return <instancedMesh ref={ref} args={[geometry, material, rocks.length]} castShadow receiveShadow />;
}
