import { useContext, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, CircleGeometry, Color, PlaneGeometry, Vector3, type Mesh } from "three";
import { heightAt, smoothstep, TERRAIN } from "../../../../utils/terrain";
import { pathDistance, PLAZA_RADIUS } from "../../../../utils/paths";
import { fbm } from "../../../../utils/noise";
import { surface } from "../surfaces";
import { withPavements } from "./Pavements";
import type { Landmark } from "../../../../interface/World";
import { RenderDistance } from "../streaming";

const CELL = 1.35;
/** Grid cells per terrain tile edge: the ground is drawn tile by tile, near ones only. */
const TILE = 64;
const cam = new Vector3();

/**
 * Cut a PlaneGeometry grid into square tiles that share their edge vertices (copied, with
 * the normals of the full grid, so there are no lighting seams between tiles).
 */
function splitTiles(full: BufferGeometry, segX: number, segZ: number): BufferGeometry[] {
  const row = segX + 1;
  const names = ["position", "normal", "uv", "color"] as const;
  const tiles: BufferGeometry[] = [];
  for (let z0 = 0; z0 < segZ; z0 += TILE) {
    for (let x0 = 0; x0 < segX; x0 += TILE) {
      const nx = Math.min(TILE, segX - x0);
      const nz = Math.min(TILE, segZ - z0);
      const g = new BufferGeometry();
      for (const name of names) {
        const src = full.attributes[name] as BufferAttribute;
        const size = src.itemSize;
        const out = new Float32Array((nx + 1) * (nz + 1) * size);
        let k = 0;
        for (let iz = 0; iz <= nz; iz++) {
          for (let ix = 0; ix <= nx; ix++) {
            const v = (z0 + iz) * row + (x0 + ix);
            for (let c = 0; c < size; c++) out[k++] = src.array[v * size + c];
          }
        }
        g.setAttribute(name, new BufferAttribute(out, size));
      }
      // same winding as PlaneGeometry
      const index: number[] = [];
      const r = nx + 1;
      for (let iz = 0; iz < nz; iz++) {
        for (let ix = 0; ix < nx; ix++) {
          const a = ix + r * iz;
          const b = ix + r * (iz + 1);
          const c = ix + 1 + r * (iz + 1);
          const d = ix + 1 + r * iz;
          index.push(a, b, d, b, c, d);
        }
      }
      g.setIndex(index);
      g.computeBoundingSphere();
      g.computeBoundingBox();
      tiles.push(g);
    }
  }
  full.dispose();
  return tiles;
}

export default function Terrain({ landmarks }: { landmarks: Landmark[] }) {
  const tiles = useMemo(() => {
    const w = TERRAIN.maxX - TERRAIN.minX;
    const d = TERRAIN.maxZ - TERRAIN.minZ;
    const geo = new PlaneGeometry(w, d, Math.round(w / CELL), Math.round(d / CELL));
    geo.rotateX(-Math.PI / 2);
    geo.translate((TERRAIN.minX + TERRAIN.maxX) / 2, 0, (TERRAIN.minZ + TERRAIN.maxZ) / 2);
    const pos = geo.attributes.position as BufferAttribute;
    const uv = geo.attributes.uv as BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, heightAt(x, z));
      uv.setXY(i, x, z); // metric UVs: textures tile at their real size
    }
    geo.computeVertexNormals();

    const snow = new Color("#f4f7fd");
    const blue = new Color("#b9c9e6"); // shaded hollows pick up sky blue
    const trodden = new Color("#d3cbbf");
    const rock = new Color("#6c6f78");
    const c = new Color();
    const normals = geo.attributes.normal as BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const slope = 1 - normals.getY(i);
      const n = fbm(x * 0.05, 0, z * 0.05, 4);
      c.copy(snow).lerp(blue, Math.min(1, slope * 2.4 + Math.max(0, -n) * 0.35));
      // wind-scoured rock shows through on steep slopes
      if (slope > 0.3) c.lerp(rock, smoothstep(0.3, 0.55, slope + n * 0.08));
      const pd = pathDistance(x, z);
      if (pd < 2.6) c.lerp(trodden, smoothstep(2.6, 0.4, pd + fbm(x * 0.6, 1, z * 0.6, 2) * 0.8) * 0.7);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new BufferAttribute(colors, 3));
    return splitTiles(geo, Math.round(w / CELL), Math.round(d / CELL));
  }, []);
  const refs = useRef<Array<Mesh | null>>([]);
  const range = useContext(RenderDistance);
  const tick = useRef(0);
  useFrame(({ camera }) => {
    if (tick.current++ % 8 !== 0) return;
    camera.getWorldPosition(cam);
    tiles.forEach((t, i) => {
      const m = refs.current[i];
      if (m) m.visible = cam.distanceTo(t.boundingSphere!.center) - t.boundingSphere!.radius < range;
    });
  });

  const plaza = useMemo(() => {
    const g = new CircleGeometry(PLAZA_RADIUS + 0.5, 96);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as BufferAttribute;
    const uv = g.attributes.uv as BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      if (r > 1) {
        // a worn, ragged edge where the snow has crept over the cobbles
        const a = Math.atan2(z, x);
        const k = 1 + fbm(Math.cos(a) * 2.2, 0.5, Math.sin(a) * 2.2, 3) * 0.16;
        pos.setX(i, x * k);
        pos.setZ(i, z * k);
      }
      uv.setXY(i, pos.getX(i), pos.getZ(i));
    }
    return g;
  }, []);

  const snowMat = useMemo(
    // its own copy (the cached one is shared), with the paved walkways painted in
    () => withPavements(surface("snow_02", { tile: 2.5, reliefOnly: true, vertexColors: true, normalScale: 0.9 }).clone(), landmarks),
    [],
  );
  const stoneMat = useMemo(() => surface("cobblestone_floor_01", { tile: 2.2, color: "#b8b4ae" }), []);

  return (
    <group>
      {tiles.map((t, i) => (
        <mesh key={i} ref={(m) => {
            refs.current[i] = m;
          }} geometry={t} material={snowMat} receiveShadow />
      ))}
      <mesh geometry={plaza} material={stoneMat} position={[0, 0.03, 0]} receiveShadow />
    </group>
  );
}
