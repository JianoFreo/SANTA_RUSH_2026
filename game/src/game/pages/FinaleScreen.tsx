import type { Save } from "../../interface/Save";
import type { World } from "../../interface/World";

export default function FinaleScreen({ world, save, onContinue }: { world: World; save: Save; onContinue: () => void }) {
  return (
    <main className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end bg-linear-to-t from-night-950/85 via-transparent to-transparent p-8 pb-14">
      <div className="pointer-events-auto max-w-xl text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent">The Rush begins</p>
        <h1 className="mt-2 font-display text-5xl font-bold text-text">Up, up and away</h1>
        <p className="mt-3 text-base leading-relaxed text-frost-200">
          {save.gifts} gifts, {world.quests.length} toy batches, and every elf in {world.name} waving from the plaza.
          Well flown, Santa {save.player_name}.
        </p>
        <ul className="mt-4 flex flex-wrap justify-center gap-2">
          {world.quests.map((q) => (
            <li key={q.quest_id} className="panel px-3 py-1 text-xs text-frost-200">
              {q.reward_toy}
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={onContinue}
          autoFocus
          className="mt-6 rounded-lg bg-accent px-6 py-2.5 text-sm font-bold text-night-950 shadow-lg hover:bg-accent-strong"
        >
          Land and keep exploring
        </button>
      </div>
    </main>
  );
}
