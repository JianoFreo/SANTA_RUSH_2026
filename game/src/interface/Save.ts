import type { QuestStatus } from "./World";

export interface Save {
  save_id: string;
  player_name: string;
  quests: Record<string, QuestStatus>;
  inventory: Record<string, number>;
  collected_spawns: string[];
  gifts: number;
  position: { x: number; z: number; heading: number };
  launched: boolean;
  created_at: string;
  updated_at: string;
}
