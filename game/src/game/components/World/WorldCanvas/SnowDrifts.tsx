// Wind-blown snow: lopsided drifts banked against the back and windward walls of
// buildings, and low swells across open ground. They break up the flat terrain and
// the hard line where every wall meets the snow.
import { useLayoutEffect, useMemo, useRef } from "react";
import { BufferAttribute, InstancedMesh, Object3D, PlaneGeometry } from "three";
import type { World } from "../../../../interface/World";
import { fbm } from "../../../../utils/noise";
import { pathDistance } from "../../../../utils/paths";
import { runwayDistance, VILLAGE_RUNWAY } from "../../../../utils/runway";
import { mulberry32 } from "../../../../utils/random";
import { heightAt, LAKE } from "../../../../utils/terrain";
import { snowCover } from "../surfaces";

interface Drift {
  x: number;
  z: number;
  rot: number;
  len: number;
  h: number;
  depth: number;
}

/**
 * A drift as a height field over a ragged footprint: it rises smoothly out of the
 * ground (no visible edge), with a steep lee face and a long windward tail.
 */
function driftGeometry(seed: number) {
  const g = new PlaneGeometry(2.4, 2.4, 44, 44);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const zz = z > 0 ? z * 1.7 : z * 0.75; // lee side (+z) drops off faster
    const outline = 1 + fbm(Math.atan2(z, x) * 1.3 + seed, seed, 0.5, 3) * 0.3;
    const r = Math.hypot(x, zz) / outline;
    const t = Math.max(0, 1 - r * r);
    const ripple = 1 + fbm(x * 3 + seed, z * 3, seed, 3) * 0.12;
    pos.setY(i, t > 0 ? Math.pow(t, 1.7) * ripple : -0.06);
  }
  g.computeVertexNormals();
  return g;
}

function placeDrifts(world: World): Drift[] {
  const rand = mulberry32(4242);
  const out: Drift[] = [];
  const BUILDINGS = new Set(["cottage", "workshop", "stable", "station", "lumber-camp"]);

  for (const l of world.landmarks) {
    if (!BUILDINGS.has(l.type) || l.collider.shape !== "box") continue;
    const hw = l.collider.width / 2;
    const hd = l.collider.depth / 2;
    const cos = Math.cos(l.rotation);
    const sin = Math.sin(l.rotation);
    const toWorld = (lx: number, lz: number) => ({ x: l.x + lx * cos + lz * sin, z: l.z - lx * sin + lz * cos });
    const windward = rand() < 0.5 ? -1 : 1;
    // back wall: a long uneven bank
    for (let x = -hw; x < hw; x += 1.8 + rand() * 1.2) {
      const p = toWorld(x + rand() * 0.6, -(hd + 0.3 + rand() * 0.3));
      out.push({ ...p, rot: l.rotation + Math.PI + (rand() - 0.5) * 0.25, len: 2.8 + rand() * 2.4, h: 0.22 + rand() * 0.3, depth: 1.6 + rand() * 1.2 });
    }
    // windward side wall
    for (let z = -hd; z < hd; z += 2 + rand() * 1.2) {
      const p = toWorld(windward * (hw + 0.3 + rand() * 0.3), z + rand() * 0.5);
      out.push({ ...p, rot: l.rotation + windward * Math.PI / 2 + (rand() - 0.5) * 0.25, len: 2.4 + rand() * 2, h: 0.18 + rand() * 0.28, depth: 1.4 + rand() * 1 });
    }
  }

  // open-ground swells, kept off the paths, the lake and the plaza
  for (let tries = 0; tries < 900 && out.length < 260; tries++) {
    const x = (rand() * 2 - 1) * 150;
    const z = (rand() * 2 - 1) * 150;
    if (Math.hypot(x, z) < 14 || pathDistance(x, z) < 3.5) continue;
    if (runwayDistance(VILLAGE_RUNWAY, x, z) < 8) continue;
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 2) continue;
    if (world.spawns.some((s) => Math.hypot(s.x - x, s.z - z) < 2.5)) continue;
    out.push({ x, z, rot: 0.6 + (rand() - 0.5) * 0.5, len: 6 + rand() * 8, h: 0.12 + rand() * 0.22, depth: 3 + rand() * 4 });
  }
  return out;
}

export default function SnowDrifts({ world }: { world: World }) {
  const drifts = useMemo(() => placeDrifts(world), [world]);
  const geometries = useMemo(() => [driftGeometry(1), driftGeometry(2)], []);
  const groups = useMemo(() => [drifts.filter((_, i) => i % 2 === 0), drifts.filter((_, i) => i % 2 === 1)], [drifts]);
  return (
    <group>
      {groups.map((list, i) => (
        <DriftLayer key={i} drifts={list} geometry={geometries[i]} />
      ))}
    </group>
  );
}

function DriftLayer({ drifts, geometry }: { drifts: Drift[]; geometry: ReturnType<typeof driftGeometry> }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new Object3D();
    drifts.forEach((d, i) => {
      o.position.set(d.x, heightAt(d.x, d.z) - 0.04, d.z);
      o.rotation.set(0, d.rot, 0);
      o.scale.set(d.len / 2, d.h * 1.4, d.depth / 2);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [drifts]);
  return <instancedMesh ref={ref} args={[geometry, snowCover(), drifts.length]} castShadow receiveShadow />;
}
