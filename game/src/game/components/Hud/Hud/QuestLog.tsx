import type { Save } from "../../../../interface/Save";
import type { BoardEntry, World } from "../../../../interface/World";

export default function QuestLog({ world, save, board }: { world: World; save: Save; board: BoardEntry[] }) {
  const active = world.quests.filter((q) => save.quests[q.quest_id] === "active");
  const done = world.quests.filter((q) => save.quests[q.quest_id] === "done").length;
  const untouched = world.quests.length - active.length - done;

  return (
    <section className="panel pointer-events-auto px-4 py-3" aria-label="Tasks">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-base font-bold">Tasks</h2>
        <span className="text-xs text-text-muted tabular-nums">
          {done} of {world.quests.length} toy batches made
        </span>
      </div>

      {active.length === 0 ? (
        <p className="mt-2 text-sm leading-snug text-text-muted">
          {untouched > 0
            ? "No task in hand. Look for elves with a gold marker over their head and press E to talk."
            : "Every batch is made."}
        </p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2.5">
          {active.map((q) => {
            const have = Math.min(q.required, save.inventory[q.item_id] ?? 0);
            const ready = have >= q.required;
            const item = world.items.find((i) => i.item_id === q.item_id);
            const giver = world.villagers.find((v) => v.villager_id === q.giver_id);
            const zone = world.zones.find((z) => z.zone_id === q.zone_id);
            return (
              <li key={q.quest_id}>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: item?.color }} aria-hidden />
                  <span className="text-sm font-semibold leading-tight">{q.title}</span>
                </div>
                <div className="mt-0.5 pl-[18px] text-xs leading-snug text-text-muted">
                  {ready ? (
                    <span className="text-success">Return to {giver?.name}</span>
                  ) : (
                    <>
                      {item?.name}: <span className="font-bold text-text tabular-nums">{have}/{q.required}</span>
                      {zone && <> &middot; {zone.name}</>}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {board.length > 0 && (
        <div className="mt-3 border-t border-line pt-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">Workshop board</h3>
          <ul className="mt-1 flex flex-col gap-0.5">
            {board.slice(0, 3).map((e) => (
              <li key={e.entry_id} className="truncate text-xs text-text-muted">
                <span className="text-text">{e.villager_name}</span> made {e.toy} with {e.player_name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
