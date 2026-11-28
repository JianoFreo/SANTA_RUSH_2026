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
  /** Outfit colours (unchanged between snapshots, but tiny next to the pose rate). */
  look: SantaLook;
}

export type ClientMessage =
  | { t: "hello"; token: string }
  | { t: "pose"; x: number; y: number; z: number; h: number; s: number; scene: Scene; mode: Mode; ride?: string }
  | { t: "leave" };

export type ServerMessage =
  | { t: "welcome"; you: { player_id: string; username: string }; status: "playing" | "queued"; position: number; max: number; server_time: number }
  | { t: "queue"; position: number; playing: number; max: number }
  | { t: "admitted" }
  | { t: "snapshot"; players: PlayerPose[]; server_time: number }
  | { t: "event"; kind: "board" | "leaderboard" | "joined" | "left"; text?: string }
  | { t: "kicked"; reason: "idle" | "elsewhere" | "server" }
  | { t: "error"; message: string };
