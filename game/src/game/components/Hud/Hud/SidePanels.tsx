// The left HUD stack (sack, tasks, Santas online). It collapses to a slim rail of
// icons with live badges so the world stays visible; any icon expands it again.
// Tab (or H) switches between the two. The choice is remembered; going full screen
// on PC starts on the rail so the world fills the screen.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useFullscreen } from "../../../../hooks/useFullscreen";
import { ChevronLeftIcon, PeopleIcon, SackIcon, TasksIcon } from "./SidePanels/icons";

const KEY = "santa-rush:hud-collapsed";

interface Props {
  gifts: number;
  activeTasks: number;
  online: number;
  /** Used when the player has never chosen (phones start collapsed). */
  defaultCollapsed?: boolean;
  /** PC: show key guides, take Tab, and collapse on entering full screen. */
  keyboard?: boolean;
  children: ReactNode;
}

function RailButton({ label, badge, onClick, children }: { label: string; badge: number; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label}: ${badge}. Show panels`}
      title={label}
      className="panel pointer-events-auto relative flex h-12 w-12 items-center justify-center text-text transition hover:border-accent/60 hover:text-accent"
    >
      {children}
      {badge > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold tabular-nums text-night-950">
          {badge}
        </span>
      )}
    </button>
  );
}

export default function SidePanels({ gifts, activeTasks, online, defaultCollapsed = false, keyboard = false, children }: Props) {
  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem(KEY);
    return saved === null ? defaultCollapsed : saved === "1";
  });
  const current = useRef(collapsed);

  const set = useCallback((value: boolean, remember = true) => {
    current.current = value;
    setCollapsed(value);
    if (remember) localStorage.setItem(KEY, value ? "1" : "0");
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const tab = keyboard && e.code === "Tab";
      if (!tab && e.code !== "KeyH") return;
      if (tab) e.preventDefault(); // keep Tab from moving focus around the page
      set(!current.current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboard, set]);

  // full screen on PC starts on the rail (not remembered: leaving full screen keeps the choice)
  const { active: fullscreen } = useFullscreen();
  useEffect(() => {
    if (keyboard && fullscreen) set(true, false);
  }, [keyboard, fullscreen, set]);

  if (collapsed) {
    return (
      <nav className="flex flex-col gap-2.5" aria-label="HUD panels (collapsed)">
        <RailButton label="Gifts in the sack" badge={gifts} onClick={() => set(false)}>
          <SackIcon />
        </RailButton>
        <RailButton label="Active tasks" badge={activeTasks} onClick={() => set(false)}>
          <TasksIcon />
        </RailButton>
        <RailButton label="Santas online" badge={online} onClick={() => set(false)}>
          <PeopleIcon />
        </RailButton>
        {keyboard && (
          <button
            type="button"
            onClick={() => set(false)}
            className="panel pointer-events-auto flex items-center gap-1.5 self-start px-2.5 py-1.5 text-xs font-semibold text-text-muted hover:text-text"
            aria-label="Expand panels (Tab)"
          >
            Expand
            <span className="keycap !h-5 !min-w-5 text-[10px]">Tab</span>
          </button>
        )}
      </nav>
    );
  }

  return (
    <div className="flex w-80 max-w-[42vw] flex-col gap-3">
      {children}
      <button
        type="button"
        onClick={() => set(true)}
        className="panel pointer-events-auto flex items-center gap-1.5 self-start px-3 py-1.5 text-xs font-semibold text-text-muted hover:text-text"
        aria-label={keyboard ? "Collapse panels to icons (Tab)" : "Collapse panels to icons"}
      >
        <ChevronLeftIcon />
        Collapse
        {keyboard && <span className="keycap !h-5 !min-w-5 text-[10px]">Tab</span>}
      </button>
    </div>
  );
}
