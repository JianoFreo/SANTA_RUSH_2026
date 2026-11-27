export default function LoadingScreen({ loading, error, onRetry }: { loading: boolean; error: string | null; onRetry: () => void }) {
  return (
    <main className="flex h-full items-center justify-center bg-linear-to-b from-night-900 to-night-950 p-6">
      <div className="panel w-full max-w-md px-6 py-6 text-center">
        <h1 className="font-display text-3xl font-bold text-accent">Santa Rush</h1>
        {error ? (
          <>
            <p className="mt-3 text-sm text-danger">{error}</p>
            <p className="mt-1 text-xs text-text-muted">Start everything from the project root with npm run dev.</p>
            <button
              type="button"
              onClick={onRetry}
              disabled={loading}
              className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-night-950 hover:bg-accent-strong disabled:opacity-60"
            >
              {loading ? "Trying..." : "Try again"}
            </button>
          </>
        ) : (
          <p className="mt-3 text-sm text-text-muted">Lighting the lamps in Evergleam Village...</p>
        )}
      </div>
    </main>
  );
}
