import { useEffect, useState } from "react";

/**
 * First load. If the server is asleep (free hosting naps when nobody is playing) it says
 * so and counts the seconds, instead of looking stuck or failing straight away.
 */
export default function LoadingScreen({
  loading,
  error,
  onRetry,
  wakingSince = null,
}: {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  /** When we started waiting on a sleeping server, or null. */
  wakingSince?: number | null;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (wakingSince === null) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [wakingSince]);
  const waited = wakingSince === null ? 0 : Math.max(0, Math.round((now - wakingSince) / 1000));

  return (
    <main className="flex h-full items-center justify-center bg-linear-to-b from-night-900 to-night-950 p-6">
      <div className="panel w-full max-w-md px-6 py-6 text-center">
        <h1 className="font-display text-3xl font-bold text-accent">Santa Rush</h1>
        {error ? (
          <>
            <p className="mt-3 text-sm text-danger">{error}</p>
            <p className="mt-1 text-xs text-text-muted">Playing locally? Start everything from the project root with npm run dev.</p>
            <button
              type="button"
              onClick={onRetry}
              disabled={loading}
              className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-night-950 hover:bg-accent-strong disabled:opacity-60"
            >
              {loading ? "Trying..." : "Try again"}
            </button>
          </>
        ) : wakingSince !== null ? (
          <div aria-live="polite">
            <p className="mt-3 text-sm text-text">Waking up the village server...</p>
            <p className="mt-1 text-xs leading-relaxed text-text-muted">
              It naps when nobody is playing, so the first visit can take up to a minute. Hang tight, it will load on its own.
            </p>
            <p className="mt-3 font-mono text-sm tabular-nums text-accent">{waited}s</p>
          </div>
        ) : (
          <p className="mt-3 text-sm text-text-muted">Lighting the lamps in Evergleam Village...</p>
        )}
      </div>
    </main>
  );
}
