import type { LeaderboardRow, World } from "../../interface/World";
import Leaderboard from "../components/Leaderboard";
import AuthForm from "./TitleScreen/AuthForm";

interface Props {
  world: World;
  /** Signed-in username, if this browser already has an account. */
  username: string | null;
  lobby: { playing: number; queued: number; max: number } | null;
  leaderboard: LeaderboardRow[];
  busy: boolean;
  error: string | null;
  onSignUp: (name: string, password: string) => void;
  onLogin: (name: string, password: string) => void;
  onPlay: () => void;
  onSignOut: () => void;
}

export default function TitleScreen({ world, username, lobby, leaderboard, busy, error, onSignUp, onLogin, onPlay, onSignOut }: Props) {
  const full = lobby ? lobby.playing >= lobby.max : false;

  return (
    <main className="absolute inset-0 flex items-center justify-between gap-8 overflow-y-auto bg-linear-to-r from-night-950/90 via-night-950/55 to-transparent px-[7vw] py-6">
      <div className="w-full max-w-md">
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent">The night before the night</p>
        <h1 className="mt-2 font-display text-6xl font-bold leading-[0.95] text-text">
          Santa
          <br />
          Rush
        </h1>
        <p className="mt-4 text-base leading-relaxed text-frost-200">
          Help the elves of {world.name} make toys, fly the sleigh through the portal, and slip gifts down the chimneys of{" "}
          {world.city.name} without getting caught. Up to {lobby?.max ?? 5} Santas play at once.
        </p>

        {lobby && (
          <p className="mt-3 text-sm text-text-muted" aria-live="polite">
            <span className={`font-bold ${full ? "text-danger" : "text-success"}`}>
              {lobby.playing}/{lobby.max}
            </span>{" "}
            in the village{lobby.queued > 0 ? `, ${lobby.queued} waiting` : ""}.{full ? " You'll join the queue." : ""}
          </p>
        )}

        {username ? (
          <div className="panel mt-5 px-4 py-4">
            <div className="text-sm text-text-muted">Signed in as</div>
            <div className="font-display text-2xl font-bold">{username}</div>
            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                onClick={onPlay}
                disabled={busy}
                autoFocus
                className="rounded-lg bg-accent px-6 py-2.5 text-sm font-bold text-night-950 shadow-lg hover:bg-accent-strong disabled:opacity-60"
              >
                {busy ? "Connecting..." : full ? "Join the queue" : "Play"}
              </button>
              <button type="button" onClick={onSignOut} className="text-xs text-text-muted underline-offset-2 hover:text-text hover:underline">
                Not you? Sign out
              </button>
            </div>
          </div>
        ) : (
          <AuthForm busy={busy} onSignUp={onSignUp} onLogin={onLogin} />
        )}
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}

        <p className="mt-6 text-xs text-text-muted">
          WASD to walk · Shift to run · Space to hop · E to talk · drag to look around
        </p>
      </div>

      <div className="hidden w-80 shrink-0 lg:block">
        <Leaderboard rows={leaderboard} highlight={username ?? undefined} />
      </div>
    </main>
  );
}
