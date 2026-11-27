// Boulders scattered through the valley: denser on hillsides and near the valley walls.
import type { World } from "../interface/World";
import type { TreeSpec } from "./forest";
import { pathDistance } from "./paths";
import { runwayDistance, VILLAGE_RUNWAY } from "./runway";
import { mulberry32 } from "./random";
import { LAKE } from "./terrain";

export interface RockSpec {
  x: number;
  z: number;
  size: number;
  rot: number;
  tilt: number;
  variant: number;
  /** Big enough to block the player. */
  solid: boolean;
}

export function generateRocks(world: World, trees: TreeSpec[], target = 340): RockSpec[] {
  const rand = mulberry32(777);
  const out: RockSpec[] = [];
  const clear = (x: number, z: number, r: number) =>
    !world.landmarks.some((l) => {
      const reach =
        l.collider.shape === "circle"
          ? l.collider.radius
          : l.collider.shape === "box"
            ? Math.hypot(l.collider.width, l.collider.depth) / 2
            : (l.size ?? 0);
      return Math.hypot(x - l.x, z - l.z) < reach + r + 2;
    }) &&
    !world.spawns.some((s) => Math.hypot(x - s.x, z - s.z) < r + 2.5) &&
    !trees.some((t) => Math.abs(t.x - x) < r + 1.4 && Math.abs(t.z - z) < r + 1.4);

  for (let attempt = 0; attempt < 6000 && out.length < target; attempt++) {
    const x = (rand() * 2 - 1) * 178;
    const z = (rand() * 2 - 1) * 178;
    const d = Math.hypot(x, z);
    const edge = Math.max(Math.abs(x), Math.abs(z));
    let p = d < 50 ? 0.04 : 0.35;
    if (edge > 140) p = 0.9;
    if (rand() > p) continue;
    const size = 0.35 + Math.pow(rand(), 2.2) * (edge > 140 ? 4.5 : 2.6);
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + size + 1) continue;
    if (pathDistance(x, z) < 2.6 + size) continue;
    if (runwayDistance(VILLAGE_RUNWAY, x, z) < 10 + size) continue;
    if (!clear(x, z, size)) continue;
    out.push({
      x,
      z,
      size,
      rot: rand() * Math.PI * 2,
      tilt: (rand() - 0.5) * 0.4,
      variant: Math.floor(rand() * 3),
      solid: size > 0.9,
    });
  }
  return out;
}
