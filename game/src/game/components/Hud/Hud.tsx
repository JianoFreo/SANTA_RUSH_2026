import { useState, type RefObject } from "react";
import type { DialogueAction, DialogueState, Runtime, Toast } from "../../../interface/Game";
import type { Save } from "../../../interface/Save";
import type { BoardEntry, Villager, World } from "../../../interface/World";
import SackMeter from "./Hud/SackMeter";
import QuestLog from "./Hud/QuestLog";
import Minimap from "./Hud/Minimap";
import InteractPrompt from "./Hud/InteractPrompt";
import DialogueBox from "./Hud/DialogueBox";
import Toasts from "./Hud/Toasts";
import ControlsHelp from "./Hud/ControlsHelp";

export interface HudProps {
  world: World;
  save: Save;
  runtime: RefObject<Runtime>;
  nearest: Villager | null;
  dialogue: DialogueState | null;
  toasts: Toast[];
  board: BoardEntry[];
  muted: boolean;
  onTalk: (villagerId: string) => void;
  onChoose: (action: DialogueAction) => void;
  onToggleMute: () => void;
  quality: "high" | "low";
  onToggleQuality: () => void;
}

export default function Hud({ world, save, runtime, nearest, dialogue, toasts, board, muted, onTalk, onChoose, onToggleMute, quality, onToggleQuality }: HudProps) {
  const [helpOpen, setHelpOpen] = useState(true);
  const speaker = dialogue ? world.villagers.find((v) => v.villager_id === dialogue.villager_id) : undefined;

  return (
    <div className="pointer-events-none absolute inset-0 p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex w-80 max-w-[42vw] flex-col gap-3">
          <SackMeter world={world} save={save} />
          <QuestLog world={world} save={save} board={board} />
        </div>
        <Minimap world={world} save={save} runtime={runtime} />
      </div>

      <Toasts toasts={toasts} />

      <div className="absolute inset-x-0 bottom-6 flex flex-col items-center gap-3 px-4">
        {dialogue && speaker ? (
          <DialogueBox villager={speaker} dialogue={dialogue} onChoose={onChoose} />
        ) : (
          nearest && <InteractPrompt villager={nearest} onTalk={() => onTalk(nearest.villager_id)} />
        )}
      </div>

      <ControlsHelp
        open={helpOpen}
        onToggle={() => setHelpOpen((o) => !o)}
        muted={muted}
        onToggleMute={onToggleMute}
        quality={quality}
        onToggleQuality={onToggleQuality}
      />
    </div>
  );
}
