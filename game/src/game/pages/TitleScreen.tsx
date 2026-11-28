import type { LeaderboardRow, World } from "../../interface/World";
import Leaderboard from "../components/Leaderboard";
import { useEffect, useState } from "react";
import AuthForm from "./TitleScreen/AuthForm";
import SantaCustomizer from "./TitleScreen/SantaCustomizer";
import type { SantaLook } from "../../interface/Look";
import { useMyLook } from "../myLook";

interface Props {
  world: World;
  /** Signed-in username, if this browser already has an account. */
  username: string | null;
  lobby: { playing: number; queued: number; max: number } | null;
  leaderboard: LeaderboardRow[];
  busy: boolean;
  error: string | null;
  onSignUp: (name: string, password: string, look: SantaLook) => void;
  /** Saves a new outfit for the signed-in player; resolves to an error message, if any. */
  onSaveLook: (look: SantaLook) => Promise<string | null>;
  onLogin: (name: string, password: string) => void;
  onPlay: () => void;
  onSignOut: () => void;
}

export default function TitleScreen({ world, username, lobby, leaderboard, busy, error, onSignUp, onLogin, onPlay, onSignOut, onSaveLook }: Props) {
  const full = lobby ? lobby.playing >= lobby.max : false;
  // after a few seconds of "Connecting...", explain the wait (a sleeping server)
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) {
      setSlow(false);
      return;
    }
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, [busy]);
  const myLook = useMyLook();
  const [dressing, setDressing] = useState<SantaLook | null>(null);
  const [saving, setSaving] = useState(false);
  const [lookError, setLookError] = useState<string | null>(null);
  const saveLook = async () => {
    if (!dressing) return;
    setSaving(true);
    const err = await onSaveLook(dressing);
    setSaving(false);
    setLookError(err);
    if (!err) setDressing(null);
  };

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
          <div className="panel mt-5 flex max-w-sm flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-text-muted">Signed in as</div>
              <div className="mt-1 truncate font-display text-2xl font-bold leading-none">{username}</div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <button
                type="button"
                onClick={onPlay}
                disabled={busy}
                autoFocus
                className="min-h-11 rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-night-950 shadow-lg transition hover:bg-accent-strong active:translate-y-px disabled:opacity-60 disabled:active:translate-y-0"
              >
                {busy ? "Connecting..." : full ? "Join the queue" : "Play"}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="whitespace-nowrap text-xs text-text-muted underline-offset-4 transition hover:text-text hover:underline"
              >
                Not you? Log out
              </button>
            </div>
            {dressing ? (
              <div className="w-full border-t border-line pt-3">
                <SantaCustomizer value={dressing} onChange={setDressing} />
                {lookError && <p className="mt-2 text-xs text-danger">{lookError}</p>}
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDressing(null)}
                    disabled={saving}
                    className="min-h-10 rounded-lg border border-line px-4 text-sm font-semibold text-text-muted hover:text-text disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void saveLook()}
                    disabled={saving}
                    className="min-h-10 flex-1 rounded-lg bg-accent px-4 text-sm font-bold text-night-950 hover:bg-accent-strong disabled:opacity-50"
                  >
                    {saving ? "Saving..." : "Save outfit"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setLookError(null);
                  setDressing(myLook);
                }}
                className="flex min-h-9 items-center gap-2 text-xs font-semibold text-text-muted transition hover:text-text"
              >
                <span aria-hidden className="h-3 w-3 rounded-full border border-line" style={{ background: myLook.coat }} />
                Change outfit
              </button>
            )}
          </div>
        ) : (
          <AuthForm busy={busy} onSignUp={onSignUp} onLogin={onLogin} />
        )}
        {slow && !error && (
          <p className="mt-3 max-w-sm text-xs leading-relaxed text-text-muted" aria-live="polite">
            Still connecting... the village server may be waking up (it naps when nobody is playing). This can take up to a minute.
          </p>
        )}
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}

        <p className="mt-6 text-xs text-text-muted">
          WASD to walk · Shift to run · Space to hop · E to talk · drag to look around
        </p>
      </div>

      <div className="hidden w-72 shrink-0 lg:block">
        <Leaderboard rows={leaderboard} highlight={username ?? undefined} />
      </div>
    </main>
  );
}
