// Snowy ground, cobbled streets between the blocks, a snowy park in the middle and
// the city runway, all laid out from the server's grid.
import { useMemo } from "react";
import { BufferAttribute, PlaneGeometry } from "three";
import type { City } from "../../../../interface/World";
import RunwayStrip from "../../World/RunwayStrip";
import { snowCover, stone } from "../../World/surfaces";

function metricPlane(w: number, d: number) {
  const g = new PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as BufferAttribute;
  const uv = g.attributes.uv as BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i));
  return g;
}

export default function CityGround({ city }: { city: City }) {
  const { blocks, block, street } = city.grid;
  const half = (blocks * block) / 2;
  const ground = useMemo(() => metricPlane(city.bounds * 2 + 200, city.bounds * 2 + 200), [city.bounds]);
  const streets = useMemo(() => {
    const out: Array<{ x: number; z: number; geo: PlaneGeometry }> = [];
    for (let i = 0; i <= blocks; i++) {
      const c = -half + i * block;
      out.push({ x: c, z: 0, geo: metricPlane(street, blocks * block + street) });
      out.push({ x: 0, z: c, geo: metricPlane(blocks * block + street, street) });
    }
    return out;
  }, [blocks, block, street, half]);

  return (
    <group>
      <mesh geometry={ground} material={snowCover()} receiveShadow />
      {streets.map((s, i) => (
        <mesh key={i} geometry={s.geo} material={stone("#8d8984")} position={[s.x, 0.03 + (i % 2) * 0.005, s.z]} receiveShadow />
      ))}
      <RunwayStrip runway={city.runway} />
    </group>
  );
}
