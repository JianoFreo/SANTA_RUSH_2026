// Full-screen mode for the whole page, on PC and phones.
// Handles the webkit-prefixed API (older Safari / iPad) and, on phones, locks the
// screen to landscape while full screen (Android Chrome allows that only in full screen).
// iPhone Safari has no full-screen API for pages: `supported` is false there, and the
// game instead runs full screen when launched from the home screen (see index.html).
import { useCallback, useEffect, useState } from "react";
import { lock } from "./usePointerLock";

type WebkitDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
};
type WebkitElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type LockableOrientation = ScreenOrientation & { lock?: (o: "landscape") => Promise<void> };

const doc = () => document as WebkitDocument;

function currentElement() {
  return doc().fullscreenElement ?? doc().webkitFullscreenElement ?? null;
}

export const fullscreenSupported = () =>
  typeof document !== "undefined" && !!(doc().fullscreenEnabled || doc().webkitFullscreenEnabled);

/**
 * Whether mouse-aim is allowed right now (desktop, in the world, no dialogue). The game
 * keeps this current; going full screen then captures the cursor straight away, in the
 * same key press or click, which browsers require for a pointer lock.
 */
let aimAllowed = false;
export function setAimAllowed(value: boolean) {
  aimAllowed = value;
}
export function isAimAllowed() {
  return aimAllowed;
}
export function isFullscreen() {
  return !!currentElement();
}

export async function enterFullscreen() {
  const el = document.documentElement as WebkitElement;
  if (aimAllowed) lock(); // same gesture as the full-screen request
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" });
    else await el.webkitRequestFullscreen?.();
  } catch {
    return; // refused (no user gesture, or blocked): stay windowed
  }
  // some browsers drop the lock while switching to full screen: try once more
  if (aimAllowed && !document.pointerLockElement) lock();
  // phones play in landscape; ignore browsers that refuse the lock
  const orientation = screen.orientation as LockableOrientation | undefined;
  if (window.matchMedia("(pointer: coarse)").matches) orientation?.lock?.("landscape").catch(() => {});
}

export async function exitFullscreen() {
  try {
    if (document.exitFullscreen) await document.exitFullscreen();
    else await doc().webkitExitFullscreen?.();
  } catch {
    /* already windowed */
  }
}

export function toggleFullscreen() {
  return currentElement() ? exitFullscreen() : enterFullscreen();
}

/** Whether the page is full screen right now, kept in sync with Esc / the system back gesture. */
export function useFullscreen() {
  const [active, setActive] = useState(() => !!currentElement());
  useEffect(() => {
    const update = () => setActive(!!currentElement());
    document.addEventListener("fullscreenchange", update);
    document.addEventListener("webkitfullscreenchange", update);
    return () => {
      document.removeEventListener("fullscreenchange", update);
      document.removeEventListener("webkitfullscreenchange", update);
    };
  }, []);
  const toggle = useCallback(() => void toggleFullscreen(), []);
  return { active, supported: fullscreenSupported(), toggle };
}
