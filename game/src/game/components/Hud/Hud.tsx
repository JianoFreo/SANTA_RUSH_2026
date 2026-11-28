import { useCallback, useState, type RefObject } from "react";
import { isAimAllowed, isFullscreen } from "../../../hooks/useFullscreen";
import { useHudToggle } from "../../../hooks/useHudToggle";
import { lock } from "../../../hooks/usePointerLock";
import KeyHint from "./KeyHint";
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
import FullscreenButton from "./FullscreenButton";
import SidePanels from "./Hud/SidePanels";
import FlightGauge from "./FlightGauge";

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
  /** Standing by the parked sleigh. */
  nearSleigh: boolean;
  /** In the air, heading for the portal. */
  flying: boolean;
  /** The flight carries gifts (a delivery night) rather than a free flight. */
  delivering: boolean;
  onBoard: () => void;
  /** Usernames of everyone in the world (incl. this player). */
  online: string[];
  /** Phone layout: touch controls, panels start collapsed, no keyboard help. */
  isPhone?: boolean;
  onLogout: () => void;
  /** A cottage door within reach (E opens / closes it). */
  door?: { open: boolean } | null;
  onDoor?: () => void;
}

export default function Hud({ world, save, runtime, nearest, dialogue, toasts, board, muted, onTalk, onChoose, onToggleMute, quality, onToggleQuality, nearSleigh, flying, onBoard, online, isPhone = false, onLogout, delivering, door = null, onDoor }: HudProps) {
  const [helpOpen, setHelpOpen] = useState(false);
  // PC: M shows/hides the menu buttons, Tab the side panels (both hidden in full screen).
  // Opening the menu frees the cursor so the buttons can be clicked; closing it in full
  // screen goes back to mouse-aim.
  const onMenuChange = useCallback((visible: boolean) => {
    if (visible) {
      if (document.pointerLockElement) document.exitPointerLock();
    } else if (isFullscreen() && isAimAllowed()) {
      lock();
    }
  }, []);
  const menu = useHudToggle("KeyM", { enabled: !isPhone, onChange: onMenuChange });
  const panels = useHudToggle("Tab", { enabled: !isPhone });
  const activeTasks = world.quests.filter((q) => save.quests[q.quest_id] === "active").length;
  const speaker = dialogue ? world.villagers.find((v) => v.villager_id === dialogue.villager_id) : undefined;

  return (
    <div className="pointer-events-none absolute inset-0 p-4">
      <div className="flex items-start justify-between gap-4">
        {panels.visible ? (
        <SidePanels gifts={save.gifts} activeTasks={activeTasks} online={online.length} defaultCollapsed={isPhone} hideKey={isPhone ? undefined : "Tab"} onHide={panels.toggle}>
          <SackMeter world={world} save={save} />
          <QuestLog world={world} save={save} board={board} />
          <section className="panel pointer-events-auto px-4 py-2.5" aria-label="Santas online">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">Santas online · {online.length}</h2>
            <p className="mt-0.5 text-sm leading-snug">
              {online.map((n, i) => (
                <span key={n} className={n === save.username ? "font-bold text-accent" : "text-text"}>
                  {n}
                  {i < online.length - 1 ? ", " : ""}
                </span>
              ))}
            </p>
          </section>
        </SidePanels>
        ) : (
          <KeyHint keyLabel="Tab" label="Panels" onClick={panels.toggle} />
        )}
        <div className="flex items-start gap-2">
          <FullscreenButton isPhone={isPhone} />
          <Minimap world={world} save={save} runtime={runtime} />
        </div>
      </div>

      <Toasts toasts={toasts} />

      <div className="absolute inset-x-0 bottom-6 flex flex-col items-center gap-3 px-4">
        {flying ? (
          <div className="flex flex-col items-center gap-2">
            <FlightGauge runtime={runtime} compact={isPhone} />
            <div className={`panel px-4 py-1.5 text-center text-xs text-text-muted ${isPhone ? "hidden" : ""}`}>
              {delivering ? "Fly to the portal past the far end of the runway to deliver" : "Free flight: anywhere you like, or the portal to the city"}
              {" · "}
              {isPhone ? "left stick banks and pitches · throttle lever on the right · drag the screen to aim · land, stop, Get out" : "A/D or mouse bank · Space/Shift throttle · W/S pitch · land, stop, E to get out"}
            </div>
          </div>
        ) : dialogue && speaker ? (
          <DialogueBox villager={speaker} dialogue={dialogue} onChoose={onChoose} />
        ) : door ? (
          <button
            type="button"
            onClick={onDoor}
            className="panel pointer-events-auto flex items-center gap-3 px-4 py-2.5 text-left transition hover:border-accent/60"
          >
            <span className="keycap">E</span>
            <span className="text-sm">{door.open ? "Close the door" : "Open the door"}</span>
          </button>
        ) : nearSleigh ? (
          <button
            type="button"
            onClick={onBoard}
            className="panel pointer-events-auto flex items-center gap-3 px-4 py-2.5 text-left"
          >
            <span className="keycap">E</span>
            <span className="text-sm">
              {save.gifts > 0 ? (
                <>
                  Board the sleigh with <span className="font-bold text-accent">{save.gifts} gifts</span> and fly to the city
                </>
              ) : (
                <>
                  Take the sleigh for a <span className="font-bold text-accent">free flight</span>
                  <span className="text-text-muted"> (no gifts yet)</span>
                </>
              )}
            </span>
          </button>
        ) : (
          nearest && <InteractPrompt villager={nearest} onTalk={() => onTalk(nearest.villager_id)} />
        )}
      </div>

      {menu.visible ? (
        <ControlsHelp
          open={helpOpen}
          onToggle={() => setHelpOpen((o) => !o)}
          muted={muted}
          onToggleMute={onToggleMute}
          quality={quality}
          onToggleQuality={onToggleQuality}
          onLogout={onLogout}
          isPhone={isPhone}
          onHide={isPhone ? undefined : menu.toggle}
        />
      ) : (
        <div className="absolute bottom-4 right-4">
          <KeyHint keyLabel="M" label="Menu" onClick={menu.toggle} />
        </div>
      )}
    </div>
  );
}
