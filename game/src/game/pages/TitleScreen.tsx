import { useState, type FormEvent } from "react";
import type { Save } from "../../interface/Save";
import type { World } from "../../interface/World";

interface Props {
  world: World;
  save: Save | null;
  onNew: (name: string) => Promise<void>;
  onContinue: () => void;
}

const NAME = /^[\p{L}\p{N} .'-]{1,24}$/u;

export default function TitleScreen({ world, save, onNew, onContinue }: Props) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim() || "Nicholas";
    if (!NAME.test(clean)) {
      setError("Use up to 24 letters, numbers or spaces.");
      return;
    }
    setError(null);
    setBusy(true);
    await onNew(clean);
    setBusy(false);
  };

  const done = save ? world.quests.filter((q) => save.quests[q.quest_id] === "done").length : 0;

  return (
    <main className="absolute inset-0 flex items-center bg-linear-to-r from-night-950/90 via-night-950/55 to-transparent px-[7vw]">
      <div className="w-full max-w-md">
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent">The night before the night</p>
        <h1 className="mt-2 font-display text-6xl font-bold leading-[0.95] text-text">
          Santa
          <br />
          Rush
        </h1>
        <p className="mt-4 text-base leading-relaxed text-frost-200">
          {world.name} has {world.quests.length} toy batches left to make and {world.gifts_goal} gifts to fill your
          sack. Roam the valley, help the elves find what they lost, then take off with the sleigh.
        </p>

        {save && (
          <div className="panel mt-6 flex items-center justify-between gap-4 px-4 py-3">
            <div>
              <div className="font-display text-lg font-bold">Santa {save.player_name}</div>
              <div className="text-xs text-text-muted tabular-nums">
                {save.gifts}/{world.gifts_goal} gifts &middot; {done}/{world.quests.length} batches
              </div>
            </div>
            <button
              type="button"
              onClick={onContinue}
              autoFocus
              className="rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-night-950 shadow-lg hover:bg-accent-strong"
            >
              Continue
            </button>
          </div>
        )}

        <form onSubmit={submit} className="mt-4 flex flex-col gap-2">
          <label htmlFor="santa-name" className="text-sm text-text-muted">
            {save ? "Or start a new journey as" : "Your name, Santa"}
          </label>
          <div className="flex gap-2">
            <input
              id="santa-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nicholas"
              maxLength={24}
              autoFocus={!save}
              className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2.5 text-text placeholder:text-text-muted/70 focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className={`rounded-lg px-5 py-2.5 text-sm font-bold shadow-lg disabled:opacity-60 ${
                save ? "border border-line bg-surface-raised text-text hover:border-frost-400" : "bg-accent text-night-950 hover:bg-accent-strong"
              }`}
            >
              {busy ? "Starting..." : save ? "New game" : "Start"}
            </button>
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
        </form>

        <p className="mt-6 text-xs text-text-muted">
          WASD to walk &middot; Shift to run &middot; Space to hop &middot; E to talk &middot; drag to look around
        </p>
      </div>
    </main>
  );
}
