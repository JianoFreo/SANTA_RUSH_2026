// A HUD group that a key shows and hides (PC only). Windowed, it starts shown; in full
// screen it starts hidden so the world fills the screen, and the key brings it back.
// Leaving or entering full screen resets it to that default.
import { useCallback, useEffect, useRef, useState } from "react";
import { useFullscreen } from "./useFullscreen";

interface Options {
  /** false on phones: always shown, no key. */
  enabled: boolean;
  /** Called after every show/hide by key or click (e.g. free or recapture the cursor). */
  onChange?: (visible: boolean) => void;
}

export function useHudToggle(code: "KeyM" | "Tab", { enabled, onChange }: Options) {
  const { active: fullscreen } = useFullscreen();
  const [visible, setVisible] = useState(!fullscreen);
  const current = useRef(visible);

  useEffect(() => {
    current.current = !fullscreen;
    setVisible(!fullscreen);
  }, [fullscreen]);

  const toggle = useCallback(() => {
    const next = !current.current;
    current.current = next;
    setVisible(next);
    onChange?.(next);
  }, [onChange]);

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== code || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      e.preventDefault(); // Tab would otherwise move keyboard focus around the page
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [code, enabled, toggle]);

  return { visible: enabled ? visible : true, toggle };
}
