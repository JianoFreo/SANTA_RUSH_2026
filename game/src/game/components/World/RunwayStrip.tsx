// A landing strip: packed snow-and-stone surface, a dashed centre line and edge
// lights (white along the sides, blue at the ends) so it reads from the air at night.
import { useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, BufferAttribute, InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry } from "three";
import type { Runway } from "../../../utils/runway";
import { stone } from "./surfaces";

export default function RunwayStrip({ runway, y = 0.05 }: { runway: Runway; y?: number }) {
  const length = runway.x2 - runway.x1;
  const cx = (runway.x1 + runway.x2) / 2;

  const surface = useMemo(() => {
    const g = new PlaneGeometry(length, runway.width);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as BufferAttribute;
    const uv = g.attributes.uv as BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i));
    return g;
  }, [length, runway.width]);

  const dashes = useMemo(() => {
    const out: number[] = [];
    for (let x = runway.x1 + 6; x < runway.x2 - 6; x += 9) out.push(x);
    return out;
  }, [runway.x1, runway.x2]);

  const lights = useMemo(() => {
    const out: Array<{ x: number; z: number; end: boolean }> = [];
    for (let x = runway.x1; x <= runway.x2 + 0.01; x += 8) {
      const end = x - runway.x1 < 1 || runway.x2 - x < 8;
      out.push({ x, z: runway.z - runway.width / 2 - 0.6, end }, { x, z: runway.z + runway.width / 2 + 0.6, end });
    }
    return out;
  }, [runway]);

  const dashRef = useRef<InstancedMesh>(null);
  const whiteRef = useRef<InstancedMesh>(null);
  const blueRef = useRef<InstancedMesh>(null);
  const assets = useMemo(
    () => ({
      dash: new BoxGeometry(5, 0.04, 0.45),
      bulb: new BoxGeometry(0.35, 0.35, 0.35),
      paint: new MeshBasicMaterial({ color: "#e9eef7" }),
      white: new MeshBasicMaterial({ color: "#fff3cf", toneMapped: false }),
      blue: new MeshBasicMaterial({ color: "#6fb6ff", toneMapped: false }),
    }),
    [],
  );

  useLayoutEffect(() => {
    const o = new Object3D();
    dashes.forEach((x, i) => {
      o.position.set(x, y + 0.03, runway.z);
      o.updateMatrix();
      dashRef.current?.setMatrixAt(i, o.matrix);
    });
    let w = 0;
    let b = 0;
    for (const l of lights) {
      o.position.set(l.x, y + 0.25, l.z);
      o.updateMatrix();
      if (l.end) blueRef.current?.setMatrixAt(b++, o.matrix);
      else whiteRef.current?.setMatrixAt(w++, o.matrix);
    }
    for (const r of [dashRef, whiteRef, blueRef]) {
      if (!r.current) continue;
      r.current.instanceMatrix.needsUpdate = true;
      r.current.computeBoundingSphere();
    }
  }, [dashes, lights, runway.z, y]);

  const whiteCount = lights.filter((l) => !l.end).length;
  const blueCount = lights.length - whiteCount;

  return (
    <group>
      <mesh geometry={surface} material={stone("#6d6a66")} position={[cx, y, runway.z]} receiveShadow />
      <instancedMesh ref={dashRef} args={[assets.dash, assets.paint, dashes.length]} />
      <instancedMesh ref={whiteRef} args={[assets.bulb, assets.white, whiteCount]} />
      <instancedMesh ref={blueRef} args={[assets.bulb, assets.blue, blueCount]} />
    </group>
  );
}
