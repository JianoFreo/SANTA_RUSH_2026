import { useMemo } from "react";
import { BufferAttribute, Color, PlaneGeometry } from "three";
import { heightAt, smoothstep, WORLD_SIZE } from "../../../../utils/terrain";
import { pathDistance } from "../../../../utils/paths";

const SEGMENTS = 220;

export default function Terrain() {
  const geometry = useMemo(() => {
    const geo = new PlaneGeometry(WORLD_SIZE, WORLD_SIZE, SEGMENTS, SEGMENTS);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
    }
    geo.computeVertexNormals();

    const snow = new Color("#eef3fb");
    const shade = new Color("#a9bddf");
    const path = new Color("#cbbfae");
    const plaza = new Color("#d9cbb6");
    const rock = new Color("#7d8aa3");
    const c = new Color();
    const normals = geo.attributes.normal as BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const slope = 1 - normals.getY(i);
      c.copy(snow).lerp(shade, Math.min(1, slope * 3.2));
      if (slope > 0.32) c.lerp(rock, smoothstep(0.32, 0.55, slope));
      const pd = pathDistance(x, z);
      if (pd < 2.4) c.lerp(Math.hypot(x, z) < 11 ? plaza : path, smoothstep(2.4, 0.6, pd) * 0.85);
      // subtle sparkle variation so the snow is not a flat sheet
      const n = Math.sin(x * 1.7) * Math.cos(z * 1.3) * 0.025;
      colors[i * 3] = c.r + n;
      colors[i * 3 + 1] = c.g + n;
      colors[i * 3 + 2] = c.b + n;
    }
    geo.setAttribute("color", new BufferAttribute(colors, 3));
    return geo;
  }, []);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.92} metalness={0} />
    </mesh>
  );
}
