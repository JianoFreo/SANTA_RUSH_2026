import { useEffect, useState, type FormEvent } from "react";
import type { LeaderboardRow, World } from "../../interface/World";
import { gameApi } from "../gameApi";
import Leaderboard from "../components/Leaderboard";

interface Props {
  world: World;
  /** Signed-in username, if this browser already has an account. */
  username: string | null;
  lobby: { playing: number; queued: number; max: number } | null;
  leaderboard: LeaderboardRow[];
  busy: boolean;
  error: string | null;
  onSignUp: (name: string) => void;
  onPlay: () => void;
  onSignOut: () => void;
}

const RULE = /^[A-Za-z0-9_]{3,16}$/;

export default function TitleScreen({ world, username, lobby, leaderboard, busy, error, onSignUp, onPlay, onSignOut }: Props) {
  const [name, setName] = useState("");
  const [available, setAvailable] = useState<boolean | null>(null);
  const valid = RULE.test(name);

  // live "is this name free?" check, debounced
  useEffect(() => {
    setAvailable(null);
    if (!valid) return;
    const t = setTimeout(() => {
      gameApi.usernameAvailable(name).then(setAvailable).catch(() => setAvailable(null));
    }, 350);
    return () => clearTimeout(t);
  }, [name, valid]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid && available !== false) onSignUp(name);
  };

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
          <form onSubmit={submit} className="mt-5 flex flex-col gap-2">
            <label htmlFor="santa-name" className="text-sm text-text-muted">
              Pick a unique username to sign up
            </label>
            <div className="flex gap-2">
              <input
                id="santa-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nicholas"
                maxLength={16}
                autoFocus
                autoComplete="off"
                aria-describedby="name-help"
                className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2.5 text-text placeholder:text-text-muted/70 focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !valid || available === false}
                className="rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-night-950 shadow-lg hover:bg-accent-strong disabled:opacity-50"
              >
                {busy ? "Signing up..." : "Sign up"}
              </button>
            </div>
            <p id="name-help" className="text-xs" aria-live="polite">
              {name && !valid ? (
                <span className="text-danger">3-16 letters, numbers or underscores.</span>
              ) : available === false ? (
                <span className="text-danger">That name is taken.</span>
              ) : available ? (
                <span className="text-success">Available!</span>
              ) : (
                <span className="text-text-muted">Your name is how other Santas and the leaderboard see you.</span>
              )}
            </p>
          </form>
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
