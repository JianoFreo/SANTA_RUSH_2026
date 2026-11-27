import type { Save } from "../../../../interface/Save";
import type { World } from "../../../../interface/World";

/** Gifts in the sack (ready for the city) and the player's delivery record. */
export default function SackMeter({ world, save }: { world: World; save: Save }) {
  const ready = save.gifts > 0;
  return (
    <section className="panel pointer-events-auto px-4 py-3" aria-label="Gift sack">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-lg font-bold text-text">Santa {save.username}</h2>
        <span className="text-xs text-text-muted">{world.name}</span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-night-950/50 px-2 py-1.5">
          <div className={`text-xl font-bold tabular-nums ${ready ? "text-accent" : "text-text"}`}>{save.gifts}</div>
          <div className="text-[11px] text-text-muted">in the sack</div>
        </div>
        <div className="rounded-lg bg-night-950/50 px-2 py-1.5">
          <div className="text-xl font-bold tabular-nums text-success">{save.total_delivered}</div>
          <div className="text-[11px] text-text-muted">delivered</div>
        </div>
        <div className="rounded-lg bg-night-950/50 px-2 py-1.5">
          <div className="text-xl font-bold tabular-nums text-text">{save.best_run}</div>
          <div className="text-[11px] text-text-muted">best night</div>
        </div>
      </div>
      <p className="mt-2 text-xs leading-snug text-text-muted">
        {ready
          ? "Your sack has gifts. Board the sleigh by the stable to fly them to the city."
          : "Help the elves make toys to fill your sack."}
      </p>
    </section>
  );
}
