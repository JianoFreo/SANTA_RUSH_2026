// Real, artist-sculpted models. Drop a .glb into game/public/models/ with the file
// name below and it replaces the procedural fallback automatically, no code changes.
// Rigged models play their own animations; static sculpts get procedural motion.

export type SlotId = "santa" | "elf" | "mrsClaus" | "snowman" | "reindeer" | "sleigh";

export interface ModelSlot {
  file: string;
  /** Fit the model to this real-world size (metres). */
  fit: { height: number } | { length: number };
  /** Extra turn (radians) if the model does not face +Z out of the box. */
  yaw?: number;
  /**
   * Materials whose name contains one of these (case-insensitive) take the
   * character's outfit colour, so one elf model can dress every elf differently.
   */
  tintMaterials?: string[];
  /** Animation clip name patterns, tried in order. */
  clips?: { idle?: RegExp; walk?: RegExp; work?: RegExp; talk?: RegExp };
}

export const SLOTS: Record<SlotId, ModelSlot> = {
  santa: { file: "/models/santa.glb", fit: { height: 2.35 } },
  elf: {
    file: "/models/elf.glb",
    fit: { height: 1.5 },
    tintMaterials: ["tunic", "shirt", "coat", "jacket", "outfit", "cloth", "top"],
  },
  mrsClaus: { file: "/models/mrs-claus.glb", fit: { height: 1.95 } },
  snowman: { file: "/models/snowman.glb", fit: { height: 3.1 } },
  reindeer: { file: "/models/reindeer.glb", fit: { height: 2.4 } },
  sleigh: { file: "/models/sleigh.glb", fit: { length: 5.6 } },
};

export const DEFAULT_CLIPS = {
  idle: /idle|stand|breath/i,
  walk: /walk|run|jog|trot|gallop/i,
  work: /hammer|work|craft|build|chop|attack|punch/i,
  talk: /talk|wave|greet|speak|gesture/i,
};
