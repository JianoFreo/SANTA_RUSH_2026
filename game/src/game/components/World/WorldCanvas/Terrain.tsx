import { useMemo } from "react";
import { BufferAttribute, CircleGeometry, Color, PlaneGeometry } from "three";
import { heightAt, smoothstep, TERRAIN } from "../../../../utils/terrain";
import { pathDistance, PLAZA_RADIUS } from "../../../../utils/paths";
import { fbm } from "../../../../utils/noise";
import { surface } from "../surfaces";
import { withPavements } from "./Pavements";
import type { Landmark } from "../../../../interface/World";

const CELL = 1.35;

export default function Terrain({ landmarks }: { landmarks: Landmark[] }) {
  const geometry = useMemo(() => {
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
    return geo;
  }, []);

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
      <mesh geometry={geometry} material={snowMat} receiveShadow />
      <mesh geometry={plaza} material={stoneMat} position={[0, 0.03, 0]} receiveShadow />
    </group>
  );
}
