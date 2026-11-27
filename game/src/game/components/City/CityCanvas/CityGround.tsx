// Snowy ground, cobbled streets between the blocks and a town square in the middle.
import { useMemo } from "react";
import { BufferAttribute, PlaneGeometry } from "three";
import { snowCover, stone } from "../../World/surfaces";

const BLOCKS = 5;
const BLOCK = 30;
const STREET = 10;

function metricPlane(w: number, d: number) {
  const g = new PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as BufferAttribute;
  const uv = g.attributes.uv as BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i));
  return g;
}

export default function CityGround({ size }: { size: number }) {
  const half = (BLOCKS * BLOCK) / 2;
  const ground = useMemo(() => metricPlane(size + 260, size + 260), [size]);
  const streets = useMemo(() => {
    const out: Array<{ x: number; z: number; w: number; d: number }> = [];
    for (let i = 0; i <= BLOCKS; i++) {
      const c = -half + i * BLOCK;
      out.push({ x: c, z: 0, w: STREET, d: BLOCKS * BLOCK + STREET });
      out.push({ x: 0, z: c, w: BLOCKS * BLOCK + STREET, d: STREET });
    }
    return out.map((s) => ({ ...s, geo: metricPlane(s.w, s.d) }));
  }, [half]);
  const square = useMemo(() => metricPlane(BLOCK - STREET, BLOCK - STREET), []);
  const snow = snowCover();
  const cobble = stone("#8d8984");

  return (
    <group>
      <mesh geometry={ground} material={snow} receiveShadow />
      {streets.map((s, i) => (
        <mesh key={i} geometry={s.geo} material={cobble} position={[s.x, 0.03 + (i % 2) * 0.005, s.z]} receiveShadow />
      ))}
      <mesh geometry={square} material={cobble} position={[0, 0.04, 0]} receiveShadow />
    </group>
  );
}
