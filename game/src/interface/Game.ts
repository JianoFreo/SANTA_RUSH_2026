// Client-only game types shared between the 3D world and the HUD.

export type GamePage = "title" | "play" | "finale";

export type DialogueAction = "accept" | "turn-in" | "chat" | "launch" | "close";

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
}
