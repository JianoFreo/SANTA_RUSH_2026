import type { QuestStatus } from "./World";
import type { SantaLook } from "./Look";

/** Mirrors Save in server/src/types/world.types.ts. */
export interface Save {
  player_id: string;
  username: string;
  /** "active" while a mission is in hand; "done" once completed (it can be repeated). */
  quests: Record<string, QuestStatus>;
  completions: Record<string, number>;
  inventory: Record<string, number>;
  collected_spawns: string[];
  /** Gifts in the sack, ready to deliver in the city. */
  gifts: number;
  position: { x: number; z: number; heading: number };
  /** Outfit and face colours. */
  look: SantaLook;
  total_delivered: number;
  best_run: number;
}
