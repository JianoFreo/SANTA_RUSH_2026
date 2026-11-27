import { useEffect, useState } from "react";
import type { DialogueAction, DialogueState } from "../../../../interface/Game";
import type { Villager } from "../../../../interface/World";

/** Typewriter reveal; click or press a number to answer, Esc to leave. */
export default function DialogueBox({
  villager,
  dialogue,
  onChoose,
}: {
  villager: Villager;
  dialogue: DialogueState;
  onChoose: (action: DialogueAction) => void;
}) {
  const [shown, setShown] = useState(0);
  const text = dialogue.text;

  useEffect(() => {
    setShown(0);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(text.length);
      return;
    }
    const timer = setInterval(() => {
      setShown((n) => {
        if (n >= text.length) {
          clearInterval(timer);
          return n;
        }
        return n + 2;
      });
    }, 16);
    return () => clearInterval(timer);
  }, [text]);

  const done = shown >= text.length;

  return (
    <section
      className="panel pointer-events-auto w-full max-w-2xl px-5 pb-4 pt-3.5"
      role="dialog"
      aria-label={`Conversation with ${villager.name}`}
      onClick={() => !done && setShown(text.length)}
    >
      <header className="flex items-baseline gap-2">
        <h2 className="font-display text-xl font-bold text-accent">{villager.name}</h2>
        <span className="text-sm text-text-muted">{villager.title}</span>
      </header>
      <p className="mt-1.5 min-h-[3.5rem] text-[15px] leading-relaxed text-text" aria-live="polite">
        {text.slice(0, shown)}
        <span className="sr-only">{text.slice(shown)}</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {dialogue.choices.map((c, i) => (
          <button
            key={c.label}
            type="button"
            disabled={dialogue.busy}
            onClick={(e) => {
              e.stopPropagation();
              onChoose(c.action);
            }}
            className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${
              i === 0
                ? "border-accent/70 bg-accent/15 text-accent hover:bg-accent/25"
                : "border-line bg-surface-raised text-text hover:border-frost-400"
            }`}
          >
            <span className="keycap !h-5 !min-w-5 text-[10px]">{i + 1}</span>
            {c.label}
          </button>
        ))}
        <span className="ml-auto self-center text-xs text-text-muted">
          <span className="keycap !h-5 text-[10px]">Esc</span> leave
        </span>
      </div>
    </section>
  );
}
