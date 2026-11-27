// Which model files are actually present. Checked once at startup with HEAD requests.
// Both Vite and the Express SPA fallback answer missing files with index.html and a
// 200, so a slot only counts as present when the response is not HTML.
import { useSyncExternalStore } from "react";
import { SLOTS, type SlotId } from "./modelSlots";

const present = new Set<SlotId>();
const listeners = new Set<() => void>();
let checked = false;

function check() {
  if (checked) return;
  checked = true;
  for (const id of Object.keys(SLOTS) as SlotId[]) {
    fetch(SLOTS[id].file, { method: "HEAD" })
      .then((res) => {
        const type = res.headers.get("content-type") ?? "";
        if (res.ok && !type.includes("text/html")) {
          present.add(id);
          listeners.forEach((l) => l());
        }
      })
      .catch(() => undefined);
  }
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** True once a real model file for this slot has been found. */
export function useModelPresent(id: SlotId): boolean {
  check();
  return useSyncExternalStore(subscribe, () => present.has(id));
}
