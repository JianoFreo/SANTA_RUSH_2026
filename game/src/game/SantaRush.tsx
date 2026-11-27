// Shell: owns page state (?page=), data loading and every game action. The 3D world and
// the HUD receive data and callbacks as props, as in TechCare's role shells.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { apiErrorMessage } from "../lib/axios";
import { connectVillageStream } from "../services/village-sse/connectVillageStream";
import { groundAt } from "../utils/terrain";
import { sfx } from "../utils/sfx";
import type { DialogueAction, DialogueState, GamePage, Runtime, Toast } from "../interface/Game";
import type { Save } from "../interface/Save";
import type { BoardEntry, Spawn, World } from "../interface/World";
import { gameApi, saveSlot } from "./gameApi";
import { allQuestsDone, openingDialogue } from "./dialogue";
import WorldCanvas, { type Quality } from "./components/World/WorldCanvas";
import TitleScreen from "./pages/TitleScreen";
import PlayScreen from "./pages/PlayScreen";
import FinaleScreen from "./pages/FinaleScreen";
import LoadingScreen from "./pages/LoadingScreen";

const PAGES: GamePage[] = ["title", "play", "finale"];
const AUTOSAVE_MS = 8000;

function createRuntime(): Runtime {
  return {
    player: { x: 0, y: 0, z: 18, heading: Math.PI, speed: 0, onIce: false },
    camera: { yaw: 0 },
    villagers: new Map(),
    pendingPickups: new Set(),
    sleigh: { x: 44, y: 0, z: 26, heading: 0 },
    occludedTrees: new Set(),
  };
}

export default function SantaRush() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("page") as GamePage | null;
  const page: GamePage = requested && PAGES.includes(requested) ? requested : "title";
  const setPage = useCallback((next: GamePage) => setParams({ page: next }, { replace: true }), [setParams]);

  const [world, setWorld] = useState<World | null>(null);
  const [save, setSave] = useState<Save | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [nearest, setNearest] = useState<string | null>(null);
  const [dialogue, setDialogue] = useState<DialogueState | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [board, setBoard] = useState<BoardEntry[]>([]);
  const [muted, setMuted] = useState(false);
  const [quality, setQuality] = useState<Quality>(() =>
    localStorage.getItem("santa-rush:quality") === "low" ? "low" : "high",
  );
  const toggleQuality = useCallback(() => {
    setQuality((q) => {
      const next = q === "high" ? "low" : "high";
      localStorage.setItem("santa-rush:quality", next);
      return next;
    });
  }, []);

  const runtime = useRef<Runtime>(createRuntime());
  const chatIndex = useRef(new Map<string, number>());
  const seenBoard = useRef<Set<string> | null>(null);
  const toastId = useRef(0);
  const saveRef = useRef<Save | null>(null);
  saveRef.current = save;

  // ------------------------------------------------------------------ helpers
  const toast = useCallback((text: string, tone: Toast["tone"] = "info") => {
    const id = ++toastId.current;
    setToasts((list) => [...list.slice(-3), { id, text, tone }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4200);
  }, []);

  const placePlayer = useCallback((s: Save) => {
    const p = runtime.current.player;
    p.x = s.position.x;
    p.z = s.position.z;
    p.y = groundAt(p.x, p.z);
    p.heading = s.position.heading;
    runtime.current.camera.yaw = s.position.heading + Math.PI;
  }, []);

  // ---------------------------------------------------------------- load data
  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const savedId = saveSlot.get();
    const [worldResult, saveResult] = await Promise.allSettled([
      gameApi.getWorld(),
      savedId ? gameApi.getSave(savedId) : Promise.resolve(null),
    ]);
    if (worldResult.status === "fulfilled") setWorld(worldResult.value);
    else setLoadError(apiErrorMessage(worldResult.reason, "Could not load the village"));

    if (saveResult.status === "fulfilled" && saveResult.value) {
      setSave(saveResult.value);
      placePlayer(saveResult.value);
    } else if (saveResult.status === "rejected") {
      saveSlot.clear(); // stale id (server data reset): start fresh
    }
    setLoading(false);
  }, [placePlayer]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // A deep link to ?page=play without a save goes back to the title.
  useEffect(() => {
    if (!loading && !save && page !== "title") setPage("title");
  }, [loading, save, page, setPage]);

  // --------------------------------------------------- workshop board (SSE)
  useEffect(() => {
    if (!world) return;
    return connectVillageStream(async () => {
      try {
        const entries = await gameApi.getBoard();
        setBoard(entries);
        if (seenBoard.current === null) {
          seenBoard.current = new Set(entries.map((e) => e.entry_id));
          return;
        }
        for (const entry of entries) {
          if (seenBoard.current.has(entry.entry_id)) continue;
          seenBoard.current.add(entry.entry_id);
          if (entry.player_name !== saveRef.current?.player_name) {
            toast(`Workshop board: ${entry.villager_name} finished ${entry.toy} with ${entry.player_name}`);
          }
        }
      } catch {
        /* board is cosmetic; ignore */
      }
    });
  }, [world, toast]);

  // ----------------------------------------------------------------- autosave
  useEffect(() => {
    if (page !== "play" || !save) return;
    let last = "";
    const timer = setInterval(() => {
      const p = runtime.current.player;
      const position = { x: +p.x.toFixed(2), z: +p.z.toFixed(2), heading: +p.heading.toFixed(3) };
      const key = JSON.stringify(position);
      if (key === last) return;
      last = key;
      gameApi.updatePosition(save.save_id, position).catch(() => undefined);
    }, AUTOSAVE_MS);
    return () => clearInterval(timer);
  }, [page, save?.save_id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ------------------------------------------------------------------ actions
  const startNew = useCallback(
    async (name: string) => {
      try {
        const created = await gameApi.createSave(name);
        saveSlot.set(created.save_id);
        setSave(created);
        placePlayer(created);
        setPage("play");
        toast("Welcome to Evergleam Village. Talk to the elves to see who needs help.");
      } catch (error) {
        toast(apiErrorMessage(error), "warning");
      }
    },
    [placePlayer, setPage, toast],
  );

  const continueGame = useCallback(() => {
    if (save) placePlayer(save);
    setPage("play");
  }, [save, placePlayer, setPage]);

  const villagerById = useCallback((id: string) => world?.villagers.find((v) => v.villager_id === id), [world]);

  const openDialogue = useCallback(
    (villagerId: string) => {
      const villager = villagerById(villagerId);
      if (!world || !villager) return;
      sfx.talk();
      setDialogue(openingDialogue(world, villager, save));
    },
    [world, save, villagerById],
  );

  const choose = useCallback(
    async (action: DialogueAction) => {
      if (!world || !save || !dialogue || dialogue.busy) return;
      const villager = villagerById(dialogue.villager_id);
      if (!villager) return;
      const quest = world.quests.find((q) => q.quest_id === villager.quest_id);

      if (action === "close") {
        setDialogue(null);
        return;
      }
      if (action === "chat") {
        const i = chatIndex.current.get(villager.villager_id) ?? 0;
        chatIndex.current.set(villager.villager_id, i + 1);
        sfx.talk();
        setDialogue({ ...openingDialogue(world, villager, save), text: villager.lines[i % villager.lines.length] });
        return;
      }

      setDialogue({ ...dialogue, busy: true });
      try {
        if (action === "accept" && quest) {
          const { save: next } = await gameApi.accept(save.save_id, quest.quest_id);
          setSave(next);
          sfx.quest();
          toast(`New task: ${quest.title}`, "info");
          setDialogue({
            villager_id: villager.villager_id,
            text: `Thank you, Santa! ${quest.dialogue.active}`,
            choices: [{ label: "On my way", action: "close" }],
          });
        } else if (action === "turn-in" && quest) {
          const { save: next } = await gameApi.turnIn(save.save_id, quest.quest_id);
          setSave(next);
          sfx.complete();
          toast(`${quest.reward_toy} added to the sack (+${quest.reward_gifts} gifts)`, "success");
          if (allQuestsDone(world, next)) toast("The sack is full! Find Comet by the sleigh.", "success");
          setDialogue({
            villager_id: villager.villager_id,
            text: quest.dialogue.complete,
            choices: [{ label: "Wonderful", action: "close" }],
          });
        } else if (action === "launch") {
          const { save: next } = await gameApi.launch(save.save_id);
          setSave(next);
          sfx.complete();
          setDialogue(null);
          setPage("finale");
        }
      } catch (error) {
        sfx.error();
        toast(apiErrorMessage(error), "warning");
        setDialogue((d) => (d ? { ...d, busy: false } : d));
      }
    },
    [world, save, dialogue, villagerById, toast, setPage],
  );

  const pickUp = useCallback(
    async (spawn: Spawn) => {
      const current = saveRef.current;
      if (!world || !current) return;
      const pending = runtime.current.pendingPickups;
      if (pending.has(spawn.spawn_id)) return;
      pending.add(spawn.spawn_id);
      try {
        const p = runtime.current.player;
        const { save: next } = await gameApi.collect(current.save_id, spawn.spawn_id, p.x, p.z);
        setSave(next);
        sfx.pickup();
        const item = world.items.find((i) => i.item_id === spawn.item_id);
        const quest = world.quests.find((q) => q.item_id === spawn.item_id);
        const have = next.inventory[spawn.item_id] ?? 0;
        const status = quest ? next.quests[quest.quest_id] : undefined;
        const giver = quest ? villagerById(quest.giver_id) : undefined;
        if (quest && status === "active") {
          toast(
            have >= quest.required
              ? `${item?.name}: ${have}/${quest.required}. Bring them to ${giver?.name}!`
              : `${item?.name}: ${have}/${quest.required}`,
            have >= quest.required ? "success" : "info",
          );
        } else {
          toast(`Found a ${item?.name}. Someone in the village might need it.`);
        }
      } catch (error) {
        pending.delete(spawn.spawn_id);
        toast(apiErrorMessage(error), "warning");
      } finally {
        // keep it hidden while the save is the source of truth
        setTimeout(() => pending.delete(spawn.spawn_id), 1000);
      }
    },
    [world, toast, villagerById],
  );

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      sfx.setMuted(!m);
      return !m;
    });
  }, []);

  // ---------------------------------------------------------------- keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (page !== "play") return;
      if (dialogue) {
        if (e.code === "Escape") setDialogue(null);
        const n = Number(e.key);
        if (n >= 1 && n <= dialogue.choices.length) void choose(dialogue.choices[n - 1].action);
        return;
      }
      if ((e.code === "KeyE" || e.code === "Enter") && nearest) openDialogue(nearest);
      if (e.code === "KeyM") toggleMute();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, dialogue, nearest, choose, openDialogue, toggleMute]);

  // Walking away ends the conversation.
  useEffect(() => {
    if (dialogue && nearest !== dialogue.villager_id) setDialogue(null);
  }, [nearest, dialogue]);

  const nearestVillager = useMemo(() => (nearest ? villagerById(nearest) : undefined), [nearest, villagerById]);

  // ------------------------------------------------------------------ render
  if (!world) return <LoadingScreen error={loadError} loading={loading} onRetry={loadData} />;

  return (
    <div className="relative h-full w-full select-none">
      <WorldCanvas
        world={world}
        save={save}
        runtime={runtime}
        mode={page === "play" ? "play" : page === "finale" ? "finale" : "attract"}
        locked={page !== "play" || !!dialogue}
        talkingTo={dialogue?.villager_id ?? null}
        onNearestChange={setNearest}
        onPickup={pickUp}
        quality={quality}
      />

      {page === "title" && (
        <TitleScreen world={world} save={save} onNew={startNew} onContinue={continueGame} />
      )}
      {page === "play" && save && (
        <PlayScreen
          world={world}
          save={save}
          runtime={runtime}
          nearest={nearestVillager ?? null}
          dialogue={dialogue}
          toasts={toasts}
          board={board}
          muted={muted}
          onTalk={openDialogue}
          onChoose={choose}
          onToggleMute={toggleMute}
          quality={quality}
          onToggleQuality={toggleQuality}
        />
      )}
      {page === "finale" && save && (
        <FinaleScreen world={world} save={save} onContinue={() => setPage("play")} />
      )}
    </div>
  );
}
