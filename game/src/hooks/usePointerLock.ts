// Desktop mouse-aim: while playing, the cursor is captured and mouse movement turns
// the camera (or steers the sleigh). Ctrl or Esc frees the cursor; clicking the game
// or pressing Ctrl again captures it back.
import { useEffect, useState } from "react";
import { addLook } from "../lib/input";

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
    const lock = () => {
      const canvas = document.querySelector("canvas");
      if (canvas && !document.pointerLockElement) {
        // some browsers return a promise that rejects if the user just pressed Esc
        Promise.resolve(canvas.requestPointerLock()).catch(() => undefined);
      }
    };
    // click on the 3D view (not on HUD buttons) captures the mouse
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.target instanceof HTMLCanvasElement) lock();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Control" || e.repeat) return;
      if (document.pointerLockElement) document.exitPointerLock();
      else lock();
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [enabled]);

  return locked;
}
