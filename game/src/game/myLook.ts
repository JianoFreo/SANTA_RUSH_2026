// This player's own Santa look, readable from any component (including inside the
// R3F canvases, which do not see React context from outside them).
import { useSyncExternalStore } from "react";
import { DEFAULT_LOOK, normalizeLook, type SantaLook } from "../interface/Look";

let current: SantaLook = DEFAULT_LOOK;
const listeners = new Set<() => void>();

export function setMyLook(look: unknown): void {
  const next = normalizeLook(look);
  if (JSON.stringify(next) === JSON.stringify(current)) return;
  current = next;
  listeners.forEach((l) => l());
}

export function useMyLook(): SantaLook {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
