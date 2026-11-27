import type { LeaderboardRow } from "../../interface/World";

/** Top deliverers. Used on the title, queue and end-of-night screens. */
export default function Leaderboard({ rows, highlight, limit = 10 }: { rows: LeaderboardRow[]; highlight?: string; limit?: number }) {
  return (
    <section className="panel px-4 py-3" aria-label="Leaderboard">
      <h2 className="font-display text-base font-bold">Most gifts delivered</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-text-muted">No deliveries yet. Be the first down a chimney.</p>
      ) : (
        <table className="mt-2 w-full text-sm">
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
