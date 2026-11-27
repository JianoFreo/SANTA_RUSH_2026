import type { LeaderboardRow } from "../../interface/World";
import Leaderboard from "../components/Leaderboard";

interface Props {
  username: string;
  position: number;
  playing: number;
  max: number;
  leaderboard: LeaderboardRow[];
  onLeave: () => void;
}

/** Waiting room while the village is full. Updates live as people leave. */
export default function QueueScreen({ username, position, playing, max, leaderboard, onLeave }: Props) {
  return (
    <main className="absolute inset-0 flex items-center justify-center gap-8 overflow-y-auto bg-night-950/70 p-6">
      <section className="panel w-full max-w-sm px-6 py-6 text-center" aria-live="polite">
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent">The village is full</p>
        <div className="mt-3 font-display text-7xl font-bold tabular-nums text-text">#{position}</div>
        <p className="mt-1 text-sm text-text-muted">in line, Santa {username}</p>
        <p className="mt-4 text-sm text-frost-200">
          {playing}/{max} Santas are delivering right now. You'll be let in automatically the moment a spot opens.
        </p>
        <div className="mx-auto mt-4 h-1.5 w-40 overflow-hidden rounded-full bg-night-800">
          <div className="h-full w-1/3 animate-pulse rounded-full bg-accent" />
        </div>
        <button type="button" onClick={onLeave} className="mt-5 text-xs text-text-muted underline-offset-2 hover:text-text hover:underline">
          Leave the queue
        </button>
      </section>
      <div className="hidden w-80 md:block">
        <Leaderboard rows={leaderboard} highlight={username} />
      </div>
    </main>
  );
}
