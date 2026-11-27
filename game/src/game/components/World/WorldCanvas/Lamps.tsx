import { useLayoutEffect, useMemo, useRef } from "react";
import { CylinderGeometry, InstancedMesh, MeshStandardMaterial, Object3D, SphereGeometry } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { lampPositions } from "../../../../utils/paths";
import { heightAt } from "../../../../utils/terrain";

export default function Lamps() {
  const lamps = useMemo(() => lampPositions(), []);
  const posts = useRef<InstancedMesh>(null);
  const lights = useRef<InstancedMesh>(null);
  const caps = useRef<InstancedMesh>(null);

  const assets = useMemo(
    () => ({
      postGeo: new CylinderGeometry(0.06, 0.1, 2.6, 16),
      lightGeo: new RoundedBoxGeometry(0.34, 0.42, 0.34, 3, 0.06),
      capGeo: new SphereGeometry(0.28, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      postMat: new MeshStandardMaterial({ color: "#2a2a33", roughness: 0.5, metalness: 0.4 }),
      lightMat: new MeshStandardMaterial({ color: "#ffd88a", emissive: "#ffb347", emissiveIntensity: 3 }),
      capMat: new MeshStandardMaterial({ color: "#f4f8ff", roughness: 1 }),
    }),
    [],
  );

  useLayoutEffect(() => {
    const o = new Object3D();
    lamps.forEach((l, i) => {
      const y = heightAt(l.x, l.z);
      o.position.set(l.x, y + 1.3, l.z);
      o.updateMatrix();
      posts.current?.setMatrixAt(i, o.matrix);
      o.position.set(l.x, y + 2.75, l.z);
      o.updateMatrix();
      lights.current?.setMatrixAt(i, o.matrix);
      o.position.set(l.x, y + 2.96, l.z);
      o.updateMatrix();
      caps.current?.setMatrixAt(i, o.matrix);
    });
    for (const m of [posts, lights, caps]) {
      if (!m.current) continue;
      m.current.instanceMatrix.needsUpdate = true;
      m.current.computeBoundingSphere();
    }
  }, [lamps]);

  return (
    <group>
      <instancedMesh ref={posts} args={[assets.postGeo, assets.postMat, lamps.length]} castShadow />
      <instancedMesh ref={lights} args={[assets.lightGeo, assets.lightMat, lamps.length]} />
      <instancedMesh ref={caps} args={[assets.capGeo, assets.capMat, lamps.length]} />
    </group>
  );
}
