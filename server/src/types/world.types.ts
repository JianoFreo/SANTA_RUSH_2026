import type { SantaLook } from "./look.types.js";
// Domain types for the village. The server is the single source of truth for
// world content (like TABLES in TechCare's db.ts); the client mirrors these in
// game/src/interface/.

export type VillagerKind = "elf" | "reindeer" | "snowman" | "mrs-claus";
export type QuestStatus = "active" | "done";

export interface Vec2 {
  x: number;
  z: number;
}

export interface Villager {
  villager_id: string;
  name: string;
  kind: VillagerKind;
  title: string;
  /** Tunic / coat colour as a hex string. */
  color: string;
  home: Vec2;
  /** 0 means the villager stays put (works at a station or stands still). */
  wander_radius: number;
  station_id: string | null;
  quest_id: string | null;
  greeting: string;
  lines: string[];
}

export interface Item {
  item_id: string;
  name: string;
  color: string;
  shape: "gear" | "log" | "paint" | "ribbon" | "mint" | "carrot";
}

export interface Zone {
  zone_id: string;
  name: string;
  center: Vec2;
  radius: number;
}

export interface Quest {
  quest_id: string;
  giver_id: string;
  title: string;
  summary: string;
  item_id: string;
  required: number;
  zone_id: string;
  reward_toy: string;
  reward_gifts: number;
  dialogue: {
    offer: string;
    active: string;
    ready: string;
    complete: string;
    after: string;
  };
}

export interface Spawn {
  spawn_id: string;
  item_id: string;
  x: number;
  z: number;
}

export type LandmarkType =
  | "workshop"
  | "christmas-tree"
  | "station"
  | "cottage"
  | "stable"
  | "sleigh"
  | "lumber-camp"
  | "ice-cave"
  | "signpost"
  | "frozen-lake";

export type Collider =
  | { shape: "circle"; radius: number }
  | { shape: "box"; width: number; depth: number }
  | { shape: "none" };

export interface Landmark {
  landmark_id: string;
  type: LandmarkType;
  name: string;
  x: number;
  z: number;
  /** Radians around Y. */
  rotation: number;
  collider: Collider;
  /** Optional free-form styling hint (station kind, roof colour...). */
  variant?: string;
  /** Lake radius, cave size etc. */
  size?: number;
}

export interface World {
  name: string;
  bounds: number;
  /** The valley runs further east (the airfield): walkable x goes up to here. */
  bounds_east: number;
  gifts_goal: number;
  villagers: Villager[];
  items: Item[];
  zones: Zone[];
  quests: Quest[];
  spawns: Spawn[];
  landmarks: Landmark[];
  city: City;
}

/** A player's progress (one row per player in player_progress, joined with totals). */
export interface Save {
  player_id: string;
  username: string;
  /** "active" while a mission is in hand; "done" once completed (it can be repeated). */
  quests: Record<string, QuestStatus>;
  /** How many times each mission has been completed. */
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

export interface BoardEntry {
  entry_id: string;
  player_name: string;
  villager_name: string;
  toy: string;
  at: string;
}

// ------------------------------------------------------------------- city
export interface CityHouse {
  house_id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  /** Wall height (m). */
  height: number;
  rotation: number;
  roof: "gable" | "flat";
  wall_color: string;
  roof_color: string;
  /** Chimney position (world) and the height of its opening. */
  chimney: { x: number; z: number; top: number };
  /** Phase for the "kids awake" window-light cycle. */
  awake_phase: number;
}

export interface CityWatchtower {
  tower_id: string;
  x: number;
  z: number;
  height: number;
  /** Searchlight sweep: angle = phase + t * speed; spot distance oscillates within reach. */
  phase: number;
  speed: number;
  reach: number;
}

export interface City {
  name: string;
  size: number;
  /** Street grid: blocks per side, block size incl. street, street width, park blocks. */
  grid: { blocks: number; block: number; street: number; park: Array<[number, number]> };
  /** How far from the centre the sleigh may fly. */
  bounds: number;
  /** Landing strip along X at the given Z. */
  runway: { x1: number; x2: number; z: number; width: number };
  /** The portal back to the village. */
  portal: { x: number; y: number; z: number; radius: number };
  /** Seconds a delivery night lasts. */
  night_seconds: number;
  max_busts: number;
  spawn: { x: number; y: number; z: number };
  houses: CityHouse[];
  towers: CityWatchtower[];
}

export interface CityRun {
  run_id: string;
  player_id: string;
  status: "active" | "finished" | "busted";
  gifts_taken: number;
  delivered: number;
  busted: number;
  delivered_houses: string[];
  started_at: string;
  ended_at: string | null;
}

export interface LeaderboardRow {
  rank: number;
  username: string;
  total_delivered: number;
  best_run: number;
  runs: number;
}
