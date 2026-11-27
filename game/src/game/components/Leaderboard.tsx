import type { LeaderboardRow } from "../../interface/World";

/** Top deliverers. Used on the title, queue and end-of-night screens. */
export default function Leaderboard({ rows, highlight, limit = 10 }: { rows: LeaderboardRow[]; highlight?: string; limit?: number }) {
  return (
    <section className="panel px-4 py-3" aria-label="Leaderboard">
      <h2 className="font-display text-base font-bold">Most gifts delivered</h2>
      {rows.length === 0 ? (
        <div className="mt-3 flex items-end gap-3 rounded-lg bg-night-950/50 px-3 py-2.5">
          <span className="font-display text-3xl font-bold leading-none text-accent">0</span>
          <p className="pb-0.5 text-sm leading-snug text-text-muted">
            No deliveries yet.
            <br />
            Be the first down a chimney.
          </p>
        </div>
      ) : (
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-text-muted">
              <th className="w-8 pb-1 font-semibold">#</th>
              <th className="pb-1 font-semibold">Santa</th>
              <th className="pb-1 text-right font-semibold">Total</th>
              <th className="pb-1 text-right font-semibold">Best</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map((r) => (
              <tr key={r.username} className={r.username === highlight ? "text-accent" : "text-text"}>
                <td className="py-0.5 tabular-nums text-text-muted">{r.rank}</td>
                <td className="truncate py-0.5 font-semibold">{r.username}</td>
                <td className="py-0.5 text-right tabular-nums">{r.total_delivered}</td>
                <td className="py-0.5 text-right tabular-nums text-text-muted">{r.best_run}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
