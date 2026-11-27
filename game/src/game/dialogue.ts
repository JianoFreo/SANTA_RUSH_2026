// Builds what a villager says right now from their mission and the player's progress.
// Missions are repeatable: once done, the villager offers another batch.
import type { DialogueState } from "../interface/Game";
import type { Save } from "../interface/Save";
import type { Quest, Villager, World } from "../interface/World";

export type QuestPhase = "none" | "available" | "active" | "ready" | "done";

export function questFor(world: World, villager: Villager): Quest | undefined {
  return villager.quest_id ? world.quests.find((q) => q.quest_id === villager.quest_id) : undefined;
}

export function questPhase(quest: Quest | undefined, save: Save | null): QuestPhase {
  if (!quest) return "none";
  const status = save?.quests[quest.quest_id];
  if (!status) return "available";
  if (status === "done") return "done";
  return (save?.inventory[quest.item_id] ?? 0) >= quest.required ? "ready" : "active";
}

export function openingDialogue(world: World, villager: Villager, save: Save | null): DialogueState {
  const quest = questFor(world, villager);
  const phase = questPhase(quest, save);
  const base = { villager_id: villager.villager_id };
  const chat = villager.lines.length > 0 ? [{ label: "Tell me something", action: "chat" as const }] : [];

  switch (phase) {
    case "available":
      return {
        ...base,
        text: `${villager.greeting} ${quest!.dialogue.offer}`,
        choices: [{ label: "I will find them", action: "accept" }, ...chat, { label: "Not right now", action: "close" }],
      };
    case "ready":
      return {
        ...base,
        text: quest!.dialogue.ready,
        choices: [{ label: `Hand over ${quest!.required}`, action: "turn-in" }, { label: "In a moment", action: "close" }],
      };
    case "active": {
      const have = save?.inventory[quest!.item_id] ?? 0;
      return {
        ...base,
        text: `${quest!.dialogue.active} You have ${have} of ${quest!.required}.`,
        choices: [...chat, { label: "On my way", action: "close" }],
      };
    }
    case "done": {
      const times = save?.completions[quest!.quest_id] ?? 1;
      return {
        ...base,
        text: `${quest!.dialogue.after} ${times > 1 ? `That's ${times} batches so far!` : ""} Fancy making another batch? The children never run out of wishes.`,
        choices: [{ label: "Another batch!", action: "accept" }, ...chat, { label: "Goodbye", action: "close" }],
      };
    }
    default:
      return { ...base, text: villager.greeting, choices: [...chat, { label: "Goodbye", action: "close" }] };
  }
}
