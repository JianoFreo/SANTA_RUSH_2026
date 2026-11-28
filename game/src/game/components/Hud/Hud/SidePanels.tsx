// The left HUD stack (sack, tasks, Santas online). It collapses to a slim rail of
// icons with live badges so the world stays visible; any icon expands it again.
// The choice is remembered, and H toggles it from the keyboard.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ChevronLeftIcon, PeopleIcon, SackIcon, TasksIcon } from "./SidePanels/icons";

const KEY = "santa-rush:hud-collapsed";

interface Props {
  gifts: number;
  activeTasks: number;
  online: number;
  /** Used when the player has never chosen (phones start collapsed). */
  defaultCollapsed?: boolean;
  /** PC: the key that hides the panels entirely (shown as a guide), and what it does. */
  hideKey?: string;
  onHide?: () => void;
  children: ReactNode;
}

function HideButton({ hideKey, onHide }: { hideKey: string; onHide: () => void }) {
  return (
    <button
      type="button"
      onClick={onHide}
      className="panel pointer-events-auto flex items-center gap-1.5 self-start px-2.5 py-1.5 text-xs font-semibold text-text-muted hover:text-text"
      aria-label={`Hide panels (${hideKey})`}
    >
      Hide
      <span className="keycap !h-5 !min-w-5 text-[10px]">{hideKey}</span>
    </button>
  );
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

export default function SidePanels({ gifts, activeTasks, online, defaultCollapsed = false, hideKey, onHide, children }: Props) {
  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem(KEY);
    return saved === null ? defaultCollapsed : saved === "1";
  });

  const set = useCallback((value: boolean) => {
    setCollapsed(value);
    localStorage.setItem(KEY, value ? "1" : "0");
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.code !== "KeyH") return;
      set(!collapsed);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [collapsed, set]);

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
        {hideKey && onHide && <HideButton hideKey={hideKey} onHide={onHide} />}
      </nav>
    );
  }

  return (
    <div className="flex w-80 max-w-[42vw] flex-col gap-3">
      {children}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => set(true)}
          className="panel pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-text-muted hover:text-text"
          aria-label="Collapse panels to icons (H)"
        >
          <ChevronLeftIcon />
          Collapse
          <span className="keycap !h-5 !min-w-5 text-[10px]">H</span>
        </button>
        {hideKey && onHide && <HideButton hideKey={hideKey} onHide={onHide} />}
      </div>
    </div>
  );
}
