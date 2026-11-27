import type { Save } from "../../../../interface/Save";
import type { World } from "../../../../interface/World";

export default function SackMeter({ world, save }: { world: World; save: Save }) {
  const pct = Math.round((save.gifts / world.gifts_goal) * 100);
  const full = save.gifts >= world.gifts_goal;
  return (
    <section className="panel pointer-events-auto px-4 py-3" aria-label="Gift sack">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-lg font-bold text-text">Santa {save.player_name}</h2>
        <span className="text-xs text-text-muted">{world.name}</span>
      </div>
      <div className="mt-2 flex items-center justify-between text-sm">
        <span className="text-text-muted">Gift sack</span>
        <span className={`font-bold tabular-nums ${full ? "text-success" : "text-accent"}`}>
          {save.gifts} / {world.gifts_goal}
        </span>
      </div>
      <div
        className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-night-950/70"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={world.gifts_goal}
        aria-valuenow={save.gifts}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-700 ${full ? "bg-success" : "bg-linear-to-r from-berry-600 to-accent"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {full && <p className="mt-2 text-sm text-success">The sack is full. Find Comet by the sleigh.</p>}
    </section>
  );
}
