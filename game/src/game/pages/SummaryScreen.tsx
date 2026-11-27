import type { CityRun, LeaderboardRow } from "../../interface/World";
import Leaderboard from "../components/Leaderboard";

interface Props {
  username: string;
  run: CityRun;
  returned: number;
  leaderboard: LeaderboardRow[];
  onBack: () => void;
}

/** End of a delivery night. */
export default function SummaryScreen({ username, run, returned, leaderboard, onBack }: Props) {
  const busted = run.status === "busted";
  const lost = busted ? run.gifts_taken - run.delivered : 0;
  return (
    <main className="absolute inset-0 flex items-center justify-center gap-8 overflow-y-auto bg-night-950/75 p-6">
      <section className="panel w-full max-w-md px-6 py-6 text-center">
        <p className={`text-sm font-semibold uppercase tracking-[0.25em] ${busted ? "text-danger" : "text-accent"}`}>
          {busted ? "Busted!" : "Night's work done"}
        </p>
        <div className="mt-2 font-display text-7xl font-bold tabular-nums text-text">{run.delivered}</div>
        <p className="text-sm text-text-muted">gift{run.delivered === 1 ? "" : "s"} delivered down chimneys</p>
        <ul className="mt-4 space-y-1 text-sm text-frost-200">
          <li>
            Times spotted: <span className="font-bold tabular-nums">{run.busted}</span>
          </li>
          {returned > 0 && <li>{returned} undelivered gift(s) went back in your sack.</li>}
          {lost > 0 && <li className="text-danger">{lost} gift(s) dropped while escaping the night watch.</li>}
        </ul>
        <button
          type="button"
          onClick={onBack}
          autoFocus
          className="mt-6 rounded-lg bg-accent px-6 py-2.5 text-sm font-bold text-night-950 shadow-lg hover:bg-accent-strong"
        >
          Fly back to the village
        </button>
      </section>
      <div className="hidden w-80 md:block">
        <Leaderboard rows={leaderboard} highlight={username} />
      </div>
    </main>
  );
}
