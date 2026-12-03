// WebSocket protocol between the game and the server. Mirrored in
// game/src/interface/Realtime.ts; keep the two in sync.

import type { SantaLook } from "./look.types.js";

export type Scene = "village" | "city";
/** walk, fly a sleigh, or ride in someone else's sleigh. */
export type Mode = "walk" | "fly" | "ride";

/** One player's pose as broadcast to everyone (compact keys: sent ~10x a second). */
export interface PlayerPose {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  /** Heading (radians). */
  h: number;
  /** Ground speed, drives the walk animation. */
  s: number;
  scene: Scene;
  mode: Mode;
  /** mode "ride": whose sleigh (player id). */
  ride?: string;
  /** Talking to this villager (everyone sees them stop and turn to this player). */
  talk?: string;
  /** On foot in the city: where their sleigh is parked [x, y, z, heading]. */
  park?: [number, number, number, number];
  /** Outfit colours (unchanged between snapshots, but tiny next to the pose rate). */
  look: SantaLook;
}

/** What every player shares: open cottage doors, items someone just took, chimneys done tonight. */
export interface SharedWorld {
  doors: string[];
  /** Spawn ids picked up and not yet grown back. */
  taken: string[];
  /** House ids that got a gift this night (from anyone). */
  chimneys: string[];
}

/** A gift falling in the city: position and velocity when it left the sleigh / hand. */
export interface Drop {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export type ClientMessage =
  | { t: "hello"; token: string }
  | {
      t: "pose";
      x: number;
      y: number;
      z: number;
      h: number;
      s: number;
      scene: Scene;
      mode: Mode;
      ride?: string;
      talk?: string;
      park?: [number, number, number, number];
    }
  | { t: "door"; id: string; open: boolean }
  | ({ t: "drop" } & Drop)
  | { t: "leave" };

export type ServerMessage =
  | { t: "welcome"; you: { player_id: string; username: string }; status: "playing" | "queued"; position: number; max: number; server_time: number }
  | { t: "queue"; position: number; playing: number; max: number }
  | { t: "admitted" }
  | { t: "snapshot"; players: PlayerPose[]; server_time: number }
  | ({ t: "world" } & SharedWorld)
  /** Someone else dropped a gift (just for show: their client scores it). */
  | ({ t: "drop"; from: string } & Drop)
  | { t: "event"; kind: "board" | "leaderboard" | "joined" | "left"; text?: string }
  | { t: "kicked"; reason: "idle" | "elsewhere" | "server" }
  | { t: "error"; message: string };
