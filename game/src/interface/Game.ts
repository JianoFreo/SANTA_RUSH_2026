import type { SantaLook } from "./Look";
// Client-only game types shared between the 3D world and the HUD.

export type GamePage = "title" | "queue" | "play" | "city" | "summary";

export type DialogueAction = "accept" | "turn-in" | "chat" | "close";

export interface DialogueChoice {
  label: string;
  action: DialogueAction;
}

export interface DialogueState {
  villager_id: string;
  text: string;
  choices: DialogueChoice[];
  busy?: boolean;
}

export interface Toast {
  id: number;
  text: string;
  tone: "info" | "success" | "warning";
}

/**
 * Per-frame mutable state. Lives in a ref owned by the shell so the canvas can write
 * 60 times a second without re-rendering React; the HUD reads it on its own timer.
 */
export interface Runtime {
  player: { x: number; y: number; z: number; heading: number; speed: number; onIce: boolean };
  camera: { yaw: number };
  villagers: Map<string, { x: number; z: number; heading: number }>;
  pendingPickups: Set<string>;
  /** Where the sleigh is during the finale flight (the camera follows it). */
  sleigh: { x: number; y: number; z: number; heading: number };
  /** Trees (by forest index) between the camera and Santa; their canopies are hidden. */
  occludedTrees: Set<number>;
  /** The local sleigh while flying (village -> portal, and the city). */
  flight: FlightState;
  /** Gifts dropped from the sleigh, still falling (city). */
  drops: GiftDrop[];
  /** Where this client is and how it moves, sent to everyone ~10x a second. */
  scene: "village" | "city";
  mode: "walk" | "fly" | "ride";
  /** This client's player id (from the server's welcome). */
  selfId: string;
  /** Whose sleigh we're riding in, if any (player id). */
  riding: string | null;
  /** Other players, smoothed toward their latest broadcast pose. */
  remotes: Map<string, RemotePlayer>;
  /** serverTime ~= Date.now()/1000 + serverOffset (shared lit windows and searchlights). */
  serverOffset: number;
  /** The world every player shares (from the server): items someone took, chimneys done tonight. */
  shared: { taken: Set<string>; chimneys: Set<string> };
  /** Gifts other players dropped in the city, still falling (just for show). */
  remoteDrops: GiftDrop[];
}

export interface RemotePlayer {
  id: string;
  name: string;
  scene: "village" | "city";
  mode: "walk" | "fly" | "ride";
  /** mode "ride": whose sleigh. */
  ride?: string;
  /** Talking to this villager. */
  talk?: string;
  /** On foot in the city: their parked sleigh [x, y, z, heading]. */
  park?: [number, number, number, number];
  look: SantaLook;
  /** Latest pose from the server. */
  target: { x: number; y: number; z: number; h: number; s: number };
  /** What we draw (eases toward target). */
  current: { x: number; y: number; z: number; h: number; s: number };
  seen: number;
}

export interface FlightState {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  /** Nose up (+) / down (-), radians. */
  pitch: number;
  /** Bank: left (+) / right (-), radians. */
  roll: number;
  /** Vertical speed (m/s). */
  vy: number;
  /** 0..1 */
  throttle: number;
  onGround: boolean;
}

/** Where and how a flight begins. A new object (re)starts the flight. */
export interface FlightStart {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  throttle: number;
  onGround: boolean;
}

export interface GiftDrop {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}
