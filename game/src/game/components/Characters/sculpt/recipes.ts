// Every sculpted piece by id, with its marching-cubes cell size. Shared by the worker
// (which builds them) and the main thread (which asks for them by id).
import * as F from "./figures";
import type { Part } from "./sdf";

export const RECIPES = {
  santaTorso: [F.santaTorso, 0.024],
  santaHead: [F.santaHead, 0.013],
  santaArm: [F.santaArm, 0.016],
  santaLeg: [F.santaLeg, 0.018],
  santaSack: [F.santaSack, 0.028],
  elfTorso0: [() => F.elfTorso(0), 0.018],
  elfTorso1: [() => F.elfTorso(1), 0.018],
  elfHead0: [() => F.elfHead(0), 0.013],
  elfHead1: [() => F.elfHead(1), 0.013],
  elfHead2: [() => F.elfHead(2), 0.013],
  elfArm: [F.elfArm, 0.013],
  elfLeg: [F.elfLeg, 0.013],
  clausTorso: [F.clausTorso, 0.024],
  clausHead: [F.clausHead, 0.013],
  clausArm: [F.clausArm, 0.014],
  snowmanBody: [F.snowmanBody, 0.034],
  snowmanHead: [F.snowmanHead, 0.02],
  reindeerBody: [F.reindeerBody, 0.024],
  reindeerHarness: [F.reindeerHarness, 0.016],
  reindeerHead: [F.reindeerHead, 0.013],
  reindeerLeg: [F.reindeerLeg, 0.014],
  sleigh: [F.sleigh, 0.03],
} satisfies Record<string, [() => Part[], number]>;

export type SculptId = keyof typeof RECIPES;

/** Build order: the player's own character first, then the most common villagers. */
export const PRIORITY: SculptId[] = [
  "santaTorso",
  "santaHead",
  "santaArm",
  "santaLeg",
  "santaSack",
  "elfTorso0",
  "elfHead0",
  "elfHead1",
  "elfTorso1",
  "elfHead2",
  "elfArm",
  "elfLeg",
  "snowmanBody",
  "snowmanHead",
  "clausTorso",
  "clausHead",
  "clausArm",
  "reindeerBody",
  "reindeerHead",
  "reindeerLeg",
  "reindeerHarness",
  "sleigh",
];
