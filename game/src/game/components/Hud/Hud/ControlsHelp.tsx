import { useEffect, useState } from "react";

const ROWS: Array<[string[], string]> = [
  [["W", "A", "S", "D"], "Walk"],
  [["Shift"], "Run"],
  [["Space"], "Hop"],
  [["E"], "Talk"],
  [["Ctrl"], "Mouse-aim on / off"],
  [["Esc"], "Free the cursor"],
  [["Q", "R"], "Turn camera"],
  [["Wheel"], "Zoom"],
  [["Tab"], "Side panels: full / icons"],
  [["M"], "Show / hide this menu"],
  [["F"], "Full screen (aims with the mouse)"],
];

interface Props {
  open: boolean;
  onToggle: () => void;
  muted: boolean;
  onToggleMute: () => void;
  quality: "high" | "low";
  onToggleQuality: () => void;
  /** Back to the title screen, still signed in (logging out lives there). */
  onHome: () => void;
  /** Phones: no keyboard list, and the cluster sits under the minimap (touch buttons own the corner). */
  isPhone?: boolean;
  /** PC: hide the whole cluster (also the M key). */
  onHide?: () => void;
}

export default function ControlsHelp({ open, onToggle, muted, onToggleMute, quality, onToggleQuality, onHome, isPhone = false, onHide }: Props) {
  // two-step so a stray click does not drop you out of the world (and give up your slot)
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => setConfirming(false), 6000);
    return () => clearTimeout(t);
  }, [confirming]);

  return (
    <div className={`pointer-events-auto absolute right-4 flex flex-col items-end gap-2 ${isPhone ? "top-[214px]" : "bottom-4"}`}>
      {open && !isPhone && (
        <section className="panel px-4 py-3" aria-label="Controls">
          <ul className="grid grid-cols-[auto_auto] items-center gap-x-3 gap-y-1.5 text-xs">
            {ROWS.map(([keys, label]) => (
              <li key={label} className="contents">
                <span className="flex gap-1 justify-self-end">
                  {keys.map((k) => (
                    <span key={k} className="keycap">
                      {k}
                    </span>
                  ))}
                </span>
                <span className="text-text-muted">{label}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onToggleQuality}
          className="panel px-3 py-1.5 text-xs font-semibold text-text-muted hover:text-text"
          title="Low turns off ambient occlusion, bloom and high-res shadows"
        >
          Graphics: {quality === "high" ? "High" : "Low"}
        </button>
        <button type="button" onClick={onToggleMute} className="panel px-3 py-1.5 text-xs font-semibold text-text-muted hover:text-text">
          {muted ? "Sound off" : "Sound on"}
        </button>
        {!isPhone && (
          <button type="button" onClick={onToggle} className="panel px-3 py-1.5 text-xs font-semibold text-text-muted hover:text-text" aria-expanded={open}>
            {open ? "Hide controls" : "Controls"}
          </button>
        )}
        <button
          type="button"
          onClick={() => (confirming ? onHome() : setConfirming(true))}
          className={`panel px-3 py-1.5 text-xs font-semibold ${confirming ? "border-accent/70 text-accent" : "text-text-muted hover:text-text"}`}
          aria-live="polite"
          title="Back to the title screen (you stay signed in)"
        >
          {confirming ? "Leave for home? Click again" : "Home"}
        </button>
        {onHide && (
          <button
            type="button"
            onClick={onHide}
            className="panel flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-text-muted hover:text-text"
            aria-label="Hide menu (M)"
          >
            Hide
            <span className="keycap !h-5 !min-w-5 text-[10px]">M</span>
          </button>
        )}
      </div>
    </div>
  );
}
