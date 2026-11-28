// A small "press this key" chip shown where a hidden HUD group lives (PC only).
// Clicking it does the same as the key.
export default function KeyHint({ keyLabel, label, onClick }: { keyLabel: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="panel pointer-events-auto flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold text-text-muted opacity-80 transition hover:text-text hover:opacity-100"
      aria-label={`${label} (${keyLabel})`}
    >
      <span className="keycap !h-5 !min-w-5 text-[10px]">{keyLabel}</span>
      {label}
    </button>
  );
}
