// Procedural, deterministic forest: dense in the Whispering Pines and at the lumber
// camp, candy-cane trees in the Peppermint Grove, almost none inside the village.
import type { World } from "../interface/World";
import { LAKE } from "./terrain";
import { pathDistance } from "./paths";
import { runwayDistance, VILLAGE_RUNWAY } from "./runway";
import { mulberry32 } from "./random";

export type TreeKind = "pine" | "fir" | "cane";

export interface TreeSpec {
  x: number;
  z: number;
  scale: number;
  rot: number;
  kind: TreeKind;
}

function within(x: number, z: number, cx: number, cz: number, r: number) {
  return Math.hypot(x - cx, z - cz) < r;
}

export function generateForest(world: World, target = 1150): TreeSpec[] {
  const rand = mulberry32(20261225);
  const trees: TreeSpec[] = [];
  const zone = (id: string) => world.zones.find((z) => z.zone_id === id);
  const pines = zone("Z-PINES");
  const lumber = zone("Z-LUMBER");
  const grove = zone("Z-GROVE");
  const hills = zone("Z-HILLS");

  const blocked = (x: number, z: number) =>
    world.landmarks.some((l) => {
      const r =
        l.collider.shape === "circle"
          ? l.collider.radius
          : l.collider.shape === "box"
            ? Math.hypot(l.collider.width, l.collider.depth) / 2
            : (l.size ?? 0);
      return within(x, z, l.x, l.z, r + 3);
    }) || world.spawns.some((s) => within(x, z, s.x, s.z, 2.6));

  for (let attempt = 0; attempt < 9000 && trees.length < target; attempt++) {
    const x = (rand() * 2 - 1) * 182;
    const z = (rand() * 2 - 1) * 182;
    const d = Math.hypot(x, z);

    let p = 0.32;
    let kind: TreeKind = rand() < 0.55 ? "pine" : "fir";
    if (d < 58) p = d > 40 ? 0.05 : 0.01;
    if (pines && within(x, z, pines.center.x, pines.center.z, pines.radius + 14)) p = 1;
    if (lumber && within(x, z, lumber.center.x, lumber.center.z, lumber.radius + 10)) p = 0.85;
    if (hills && within(x, z, hills.center.x, hills.center.z, hills.radius)) p = 0.12;
    if (grove && within(x, z, grove.center.x, grove.center.z, grove.radius + 6)) {
      p = 0.95;
      kind = rand() < 0.7 ? "cane" : "pine";
    }
    if (Math.max(Math.abs(x), Math.abs(z)) > 158) p = 0.7;

    if (rand() > p) continue;
    if (within(x, z, LAKE.x, LAKE.z, LAKE.r + 3)) continue;
    if (pathDistance(x, z) < 3.2) continue;
    if (runwayDistance(VILLAGE_RUNWAY, x, z) < 14) continue; // clear approach either side
    if (blocked(x, z)) continue;
    if (trees.some((t) => within(x, z, t.x, t.z, 2.2))) continue;

    trees.push({
      x,
      z,
      kind,
      rot: rand() * Math.PI * 2,
      scale: kind === "cane" ? 0.8 + rand() * 0.5 : 0.8 + rand() * 0.9,
    });
  }

  // the long eastern airfield valley: scattered pines, thicker toward the mountains
  for (let attempt = 0; attempt < 2600; attempt++) {
    const x = 175 + rand() * 450;
    const z = (rand() * 2 - 1) * 185;
    const edge = Math.abs(z) / 185;
    if (rand() > 0.12 + edge * edge * 0.55) continue;
    if (runwayDistance(VILLAGE_RUNWAY, x, z) < 30) continue;
    trees.push({ x, z, kind: rand() < 0.6 ? "pine" : "fir", rot: rand() * Math.PI * 2, scale: 0.9 + rand() * 1.0 });
  }
  return trees;
}

export function treeColliderRadius(t: TreeSpec): number {
  return t.kind === "cane" ? 0.35 * t.scale : 0.55 * t.scale;
}

/** Widest part of the tree, used to keep the camera out of the branches. */
export function treeCanopyRadius(t: TreeSpec): number {
  if (t.kind === "cane") return 1.1 * t.scale;
  return 2.3 * (t.kind === "fir" ? 1.25 : 1) * t.scale;
}
