// Builds what a villager says right now from their quest and the player's save.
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

export function allQuestsDone(world: World, save: Save | null): boolean {
  return !!save && world.quests.every((q) => save.quests[q.quest_id] === "done");
}

export function openingDialogue(world: World, villager: Villager, save: Save | null): DialogueState {
  const quest = questFor(world, villager);
  const phase = questPhase(quest, save);
  const base = { villager_id: villager.villager_id };
  const chat = villager.lines.length > 0 ? [{ label: "Tell me something", action: "chat" as const }] : [];

  if (villager.villager_id === "V-COMET" && allQuestsDone(world, save)) {
    return save?.launched
      ? {
          ...base,
          text: "Another lap of the sky, boss? The team never tires of it.",
          choices: [
            { label: "Fly again", action: "launch" },
            { label: "Later", action: "close" },
          ],
        }
      : {
          ...base,
          text: `The sack is full: ${save?.gifts ?? 0} gifts, every one made by the village tonight. The team is harnessed. Ready to start the Rush?`,
          choices: [
            { label: "Launch the sleigh", action: "launch" },
            { label: "Not yet", action: "close" },
          ],
        };
  }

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
    case "done":
      return { ...base, text: quest!.dialogue.after, choices: [...chat, { label: "Goodbye", action: "close" }] };
    default:
      return { ...base, text: villager.greeting, choices: [...chat, { label: "Goodbye", action: "close" }] };
  }
}
