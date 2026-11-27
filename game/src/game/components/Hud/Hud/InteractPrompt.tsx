import type { Villager } from "../../../../interface/World";

export default function InteractPrompt({ villager, onTalk }: { villager: Villager; onTalk: () => void }) {
  return (
    <button
      type="button"
      onClick={onTalk}
      className="panel pointer-events-auto flex items-center gap-3 px-4 py-2.5 text-left transition hover:border-accent/60"
    >
      <span className="keycap">E</span>
      <span className="text-sm">
        Talk to <span className="font-bold text-accent">{villager.name}</span>
        <span className="text-text-muted"> &middot; {villager.title}</span>
      </span>
    </button>
  );
}
