import { useEffect, useRef } from "react";
import { heldKeys } from "../lib/input";

let listeners = 0;
const isTyping = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
const down = (e: KeyboardEvent) => {
  if (isTyping(e)) return;
  heldKeys.add(e.code);
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
};
const up = (e: KeyboardEvent) => heldKeys.delete(e.code);
const clear = () => heldKeys.clear();

/**
 * Live set of held keys (KeyboardEvent.code), read inside useFrame without re-rendering.
 * Shared with the touch controls, which add the same codes.
 */
export function useKeyboard() {
  const keys = useRef(heldKeys);

  useEffect(() => {
    if (listeners++ === 0) {
      window.addEventListener("keydown", down);
      window.addEventListener("keyup", up);
      window.addEventListener("blur", clear);
    }
    return () => {
      if (--listeners === 0) {
        window.removeEventListener("keydown", down);
        window.removeEventListener("keyup", up);
        window.removeEventListener("blur", clear);
      }
    };
  }, []);

  return keys;
}
