// Desktop mouse-aim. Ctrl toggles it (Esc also frees the cursor). Clicking the world
// never captures the cursor. `requestLock` is for an explicit "Aim" button, as a
// fallback for browsers that do not let a Ctrl press start a pointer lock.
import { useCallback, useEffect, useState } from "react";
import { addLook } from "../lib/input";

/** Capture the cursor on the game canvas (needs a user gesture: a click or key press). */
export function lock() {
  const canvas = document.querySelector("canvas");
  if (!canvas || document.pointerLockElement) return;
  try {
    // some browsers return a promise that rejects without a user gesture
    Promise.resolve(canvas.requestPointerLock()).catch(() => undefined);
  } catch {
    /* not allowed right now */
  }
}

export function usePointerLock(enabled: boolean) {
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const onChange = () => setLocked(document.pointerLockElement !== null);
    const onMove = (e: MouseEvent) => {
      if (document.pointerLockElement) addLook(e.movementX, e.movementY);
    };
    document.addEventListener("pointerlockchange", onChange);
    document.addEventListener("mousemove", onMove);
    return () => {
      document.removeEventListener("pointerlockchange", onChange);
      document.removeEventListener("mousemove", onMove);
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      if (document.pointerLockElement) document.exitPointerLock();
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Control" || e.repeat) return;
      if (document.pointerLockElement) document.exitPointerLock();
      else lock();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);

  const requestLock = useCallback(() => {
    if (enabled) lock();
  }, [enabled]);

  return { locked, requestLock };
}
