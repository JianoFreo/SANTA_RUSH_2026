// One input channel for every device. The keyboard, the on-screen touch controls and
// the locked mouse all write here; the player and the sleigh read from here, so they
// never need to know which device is in use.

/** Held "keys" (KeyboardEvent.code). Touch buttons add the same codes. */
export const heldKeys = new Set<string>();

/** Accumulated look movement in pixels since the last frame (mouse-lock or touch drag). */
const look = { dx: 0, dy: 0 };

export function addLook(dx: number, dy: number): void {
  look.dx += dx;
  look.dy += dy;
}

/** Read and reset the look movement (call once per frame). */
export function takeLook(): { dx: number; dy: number } {
  const out = { dx: look.dx, dy: look.dy };
  look.dx = 0;
  look.dy = 0;
  return out;
}

/** Fire a one-shot key press (touch "E" button -> the same handlers as the keyboard). */
export function tapKey(code: string, key: string): void {
  window.dispatchEvent(new KeyboardEvent("keydown", { code, key, bubbles: true }));
  window.dispatchEvent(new KeyboardEvent("keyup", { code, key, bubbles: true }));
}

/**
 * Analog flight stick (touch): bank and pitch in -1..1. Left / nose-up are positive.
 * Zero when the stick is released.
 */
export const flightStick = { bank: 0, pitch: 0 };
