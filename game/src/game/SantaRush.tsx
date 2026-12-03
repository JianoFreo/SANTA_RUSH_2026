// Shell: owns page state (?page=), data loading, the realtime connection and every
// game action. The 3D scenes and the HUDs receive data and callbacks as props, as in
// TechCare's role shells.
//
//   title  -> sign up / play      queue  -> waiting for one of the 5 slots
//   play   -> the village (walk, missions, board the sleigh, fly to the portal)
//   city   -> the delivery night  summary -> results + leaderboard, back to the village
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { apiErrorMessage, apiStatus } from "../lib/axios";
import { untilAwake, WAKE_LIMIT_MS } from "../lib/wake";
import { session } from "../lib/session";
import { connectRealtime, type RealtimeConnection } from "../services/realtime/connectRealtime";
import { groundAt } from "../utils/terrain";
import { sfx } from "../utils/sfx";
import type { DialogueAction, DialogueState, FlightStart, GamePage, Runtime, Toast } from "../interface/Game";
import type { Drop, ServerMessage } from "../interface/Realtime";
import type { Save } from "../interface/Save";
import type { BoardEntry, CityHouse, CityRun, LeaderboardRow, Spawn, World } from "../interface/World";
import { gameApi } from "./gameApi";
import { DEFAULT_LOOK, normalizeLook, type SantaLook } from "../interface/Look";
import { setMyLook } from "./myLook";
import { PORTAL } from "./components/World/Portal";
import { sleighVelocity } from "./components/City/CityCanvas/GiftDrops";
import type { Pose } from "./components/City/CityCanvas/CityWalker";
import { VILLAGE_RUNWAY } from "../utils/runway";
import { openingDialogue } from "./dialogue";
import type { Quality } from "./components/World/WorldCanvas";
import CityHud from "./components/Hud/CityHud";
import TitleScreen from "./pages/TitleScreen";
import QueueScreen from "./pages/QueueScreen";
import PlayScreen from "./pages/PlayScreen";
import SummaryScreen from "./pages/SummaryScreen";
import LoadingScreen from "./pages/LoadingScreen";
import TouchControls from "./components/Touch/TouchControls";
import RotatePhone from "./components/Touch/RotatePhone";
import { useDevice } from "../hooks/useDevice";
import { usePointerLock } from "../hooks/usePointerLock";
import { setAimAllowed, toggleFullscreen } from "../hooks/useFullscreen";
import { isDoorOpen, onDoorsChange, setDoorSender, setOpenDoors, toggleDoor } from "../utils/cottages";

const WorldCanvas = lazy(() => import("./components/World/WorldCanvas"));
const CityCanvas = lazy(() => import("./components/City/CityCanvas"));

const PAGES: GamePage[] = ["title", "queue", "play", "city", "summary"];
const AUTOSAVE_MS = 8000;
const POSE_MS = 100;
const SPOT_COOLDOWN_MS = 2500;

function createRuntime(): Runtime {
  return {
    player: { x: 0, y: 0, z: 18, heading: Math.PI, speed: 0, onIce: false },
    camera: { yaw: 0 },
    villagers: new Map(),
    pendingPickups: new Set(),
    sleigh: { x: 44, y: 0, z: 26, heading: 0 },
    occludedTrees: new Set(),
    flight: { x: 0, y: 0, z: 0, heading: 0, speed: 0, pitch: 0, roll: 0, vy: 0, throttle: 0, onGround: true },
    drops: [],
    scene: "village",
    mode: "walk",
    remotes: new Map(),
    serverOffset: 0,
    selfId: "",
    riding: null,
    shared: { taken: new Set(), chimneys: new Set() },
    remoteDrops: [],
  };
}

/** Where new Santas appear (the save's default position). */
const DEFAULT_SPAWN = { x: 0, z: 18 };
/** New arrivals land somewhere in this ring around the spawn, not on each other. */
const SPAWN_RING = { min: 3, max: 12 };
/** Closer than this to another Santa counts as stacked. */
const SPAWN_CLEARANCE = 2.5;

/**
 * Where to put a joining player. A fresh (or never-moved) Santa is scattered over a
 * ring around the spawn; anyone else stays put unless another Santa is on that spot.
 * Of a few random candidates, the one farthest from everyone else wins.
 */
function spreadSpawn(x: number, z: number, others: Array<{ x: number; z: number }>): { x: number; z: number } {
  const nearest = (px: number, pz: number) => others.reduce((d, o) => Math.min(d, Math.hypot(o.x - px, o.z - pz)), Infinity);
  const atSpawn = Math.hypot(x - DEFAULT_SPAWN.x, z - DEFAULT_SPAWN.z) < 1.5;
  if (!atSpawn && nearest(x, z) > SPAWN_CLEARANCE) return { x, z };
  const [cx, cz, min, max] = atSpawn ? [DEFAULT_SPAWN.x, DEFAULT_SPAWN.z, SPAWN_RING.min, SPAWN_RING.max] : [x, z, SPAWN_CLEARANCE, 6];
  let best = { x, z };
  let bestGap = -1;
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(min * min + Math.random() * (max * max - min * min)); // even over the ring's area
    const c = { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r };
    const gap = Math.min(nearest(c.x, c.z), 50);
    if (gap > bestGap) {
      best = c;
      bestGap = gap;
    }
    if (gap > SPAWN_CLEARANCE * 2) break;
  }
  return best;
}

/** How close (m) you must be to another player's sleigh to hop on. */
const HOP_ON_RADIUS = 5.5;

const KICK_REASONS: Record<string, string> = {
  idle: "You were idle for a while, so your spot went to the next Santa in line.",
  elsewhere: "You signed in from another tab or device.",
  server: "The server restarted. Press Play to rejoin.",
};

export default function SantaRush() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("page") as GamePage | null;
  const page: GamePage = requested && PAGES.includes(requested) ? requested : "title";
  const setPage = useCallback((next: GamePage) => setParams({ page: next }, { replace: true }), [setParams]);

  const [world, setWorld] = useState<World | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  /** When the first load started waiting on a sleeping server (shows "waking up" + a timer). */
  const [wakingSince, setWakingSince] = useState<number | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [save, setSave] = useState<Save | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [lobby, setLobby] = useState<{ playing: number; queued: number; max: number } | null>(null);
  const [queue, setQueue] = useState({ position: 0, playing: 0, max: 5 });
  const [online, setOnline] = useState<string[]>([]);
  const [nearest, setNearest] = useState<string | null>(null);
  /** The cottage door within reach (E opens / closes it). */
  const [nearDoor, setNearDoor] = useState<string | null>(null);
  // re-render when a door opens or closes, so the prompt says "Open" or "Close"
  const [, setDoorTick] = useState(0);
  useEffect(() => onDoorsChange(() => setDoorTick((n) => n + 1)), []);
  const [nearSleigh, setNearSleigh] = useState(false);
  const [dialogue, setDialogue] = useState<DialogueState | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [board, setBoard] = useState<BoardEntry[]>([]);
  const [muted, setMuted] = useState(false);
  // no saved choice yet: phones and tablets (touch-first) start on low, desktops on high
  const [quality, setQuality] = useState<Quality>(() => {
    const saved = localStorage.getItem("santa-rush:quality");
    if (saved === "low" || saved === "high") return saved;
    return window.matchMedia("(pointer: coarse)").matches ? "low" : "high";
  });
  // flight + city
  const [flightStart, setFlightStart] = useState<FlightStart | null>(null);
  const [cityStart, setCityStart] = useState<FlightStart | null>(null);
  /** On foot in the city: where Santa stepped out and where the sleigh is parked. */
  const [cityWalk, setCityWalk] = useState<{ start: Pose; sleigh: Pose } | null>(null);
  const [nearChimney, setNearChimney] = useState<CityHouse | null>(null);
  const [nearCitySleigh, setNearCitySleigh] = useState(false);
  /** Riding in another player's sleigh. */
  const [riding, setRiding] = useState<{ id: string; name: string } | null>(null);
  const ridingRef = useRef(riding);
  ridingRef.current = riding;
  /** Another player's sleigh close enough to hop on. */
  const [nearRide, setNearRide] = useState<{ id: string; name: string } | null>(null);
  const hostLostAt = useRef(0);
  const [run, setRun] = useState<CityRun | null>(null);
  /** Chimneys any Santa delivered tonight (shared by the server). */
  const [sharedChimneys, setSharedChimneys] = useState<string[]>([]);
  const [bustFlash, setBustFlash] = useState(0);
  const [summary, setSummary] = useState<{ run: CityRun; returned: number } | null>(null);

  const runtime = useRef<Runtime>(createRuntime());
  const conn = useRef<RealtimeConnection | null>(null);
  const meId = useRef<string | null>(null);
  const chatIndex = useRef(new Map<string, number>());
  const toastId = useRef(0);
  const saveRef = useRef<Save | null>(null);
  saveRef.current = save;
  const runRef = useRef<CityRun | null>(null);
  runRef.current = run;
  const lastSpot = useRef(0);
  const lastDrop = useRef(0);
  const lastHint = useRef(0);
  const portalBusy = useRef(false);
  const finishing = useRef(false);

  const { isPhone, portrait } = useDevice();

  const sleighSpot = useMemo(() => world?.landmarks.find((l) => l.type === "sleigh") ?? null, [world]);

  // ------------------------------------------------------------------ helpers
  const toast = useCallback((text: string, tone: Toast["tone"] = "info") => {
    const id = ++toastId.current;
    setToasts((list) => [...list.slice(-3), { id, text, tone }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4200);
  }, []);

  const placePlayer = useCallback((x: number, z: number, heading: number) => {
    const p = runtime.current.player;
    p.x = x;
    p.z = z;
    p.y = groundAt(x, z);
    p.heading = heading;
    runtime.current.camera.yaw = heading + Math.PI;
    runtime.current.scene = "village";
    runtime.current.mode = "walk";
  }, []);

  const refreshLeaderboard = useCallback(() => {
    gameApi.getLeaderboard().then(setLeaderboard).catch(() => undefined);
  }, []);

  // ---------------------------------------------------------------- load data
  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setWakingSince(null);
    // the world first, patiently: a free-tier server may still be waking up
    const started = Date.now();
    try {
      const w = await untilAwake(gameApi.getWorld, () => setWakingSince(started));
      setWorld(w);
    } catch (error) {
      setLoadError(apiErrorMessage(error, "Could not load the village"));
      setWakingSince(null);
      setLoading(false);
      return;
    }
    setWakingSince(null);
    const [lb, lo] = await Promise.allSettled([gameApi.getLeaderboard(), gameApi.getLobby()]);
    if (lb.status === "fulfilled") setLeaderboard(lb.value);
    if (lo.status === "fulfilled") setLobby({ playing: lo.value.playing.length, queued: lo.value.queued, max: lo.value.max });
    if (session.get()) {
      try {
        const me = await gameApi.me();
        setUsername(me.username);
        setMyLook(me.look);
      } catch (error) {
        if (apiStatus(error) === 401 || apiStatus(error) === 404) session.clear();
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Not connected (e.g. a refresh on ?page=city): back to the title.
  useEffect(() => {
    if (!loading && !conn.current && page !== "title") setPage("title");
  }, [loading, page, setPage]);

  // keep the lobby counter on the title fresh
  useEffect(() => {
    if (page !== "title") return;
    const id = setInterval(() => {
      gameApi
        .getLobby()
        .then((lo) => setLobby({ playing: lo.playing.length, queued: lo.queued, max: lo.max }))
        .catch(() => undefined);
    }, 5000);
    return () => clearInterval(id);
  }, [page]);

  // ------------------------------------------------------------ enter world
  const enterWorld = useCallback(async () => {
    try {
      const s = await gameApi.progress();
      setSave(s);
      setMyLook(s.look);
      gameApi.getBoard().then(setBoard).catch(() => undefined);
      const others = [...runtime.current.remotes.values()].filter((r) => r.scene === "village" && r.mode === "walk").map((r) => r.target);
      const spot = spreadSpawn(s.position.x, s.position.z, others);
      placePlayer(spot.x, spot.z, s.position.heading);
      setFlightStart(null);
      setRun(null);
      setPage("play");
      toast(`Welcome, Santa ${s.username}! Help the elves, then fly the gifts to the city.`);
    } catch (error) {
      toast(apiErrorMessage(error), "warning");
    }
  }, [placePlayer, setPage, toast]);

  const disconnect = useCallback(() => {
    conn.current?.close();
    conn.current = null;
    runtime.current.remotes.clear();
    setOnline([]);
  }, []);

  const onMessage = useCallback(
    (msg: ServerMessage) => {
      const rt = runtime.current;
      switch (msg.t) {
        case "welcome":
          meId.current = msg.you.player_id;
          rt.selfId = msg.you.player_id;
          rt.serverOffset = msg.server_time - Date.now() / 1000;
          setAuthBusy(false);
          if (msg.status === "playing") void enterWorld();
          else {
            setQueue({ position: msg.position, playing: msg.max, max: msg.max });
            setPage("queue");
          }
          break;
        case "queue":
          setQueue({ position: msg.position, playing: msg.playing, max: msg.max });
          break;
        case "admitted":
          sfx.quest();
          void enterWorld();
          break;
        case "snapshot": {
          rt.serverOffset = rt.serverOffset * 0.9 + (msg.server_time - Date.now() / 1000) * 0.1;
          const seen = new Set<string>();
          for (const p of msg.players) {
            if (p.id === meId.current) continue;
            seen.add(p.id);
            const pose = { x: p.x, y: p.y, z: p.z, h: p.h, s: p.s };
            const existing = rt.remotes.get(p.id);
            // someone hopped on (or off) our sleigh
            const wasRiding = existing?.ride === meId.current;
            const nowRiding = p.mode === "ride" && p.ride === meId.current;
            if (nowRiding && !wasRiding) toast(`${p.name} hopped on your sleigh!`, "success");
            if (wasRiding && !nowRiding && existing) toast(`${p.name} hopped off.`);
            if (existing) {
              existing.ride = p.mode === "ride" ? p.ride : undefined;
              existing.talk = p.talk;
              existing.park = p.park;
              if (existing.scene !== p.scene) existing.current = { ...pose };
              existing.target = pose;
              existing.scene = p.scene;
              existing.mode = p.mode;
              existing.name = p.name;
              if (p.look && JSON.stringify(p.look) !== JSON.stringify(existing.look)) existing.look = normalizeLook(p.look);
              existing.seen = Date.now();
            } else {
              rt.remotes.set(p.id, {
                id: p.id,
                name: p.name,
                scene: p.scene,
                mode: p.mode,
                ride: p.ride,
                talk: p.talk,
                park: p.park,
                look: normalizeLook(p.look),
                target: pose,
                current: { ...pose },
                seen: Date.now(),
              });
            }
          }
          for (const id of [...rt.remotes.keys()]) if (!seen.has(id)) rt.remotes.delete(id);
          const names = msg.players.map((p) => p.name).sort();
          setOnline((prev) => (prev.join("|") === names.join("|") ? prev : names));
          break;
        }
        case "world":
          // the shared world: same doors, items and chimneys on every screen
          setOpenDoors(msg.doors);
          rt.shared.taken = new Set(msg.taken);
          rt.shared.chimneys = new Set(msg.chimneys);
          setSharedChimneys((prev) => (prev.join("|") === msg.chimneys.join("|") ? prev : msg.chimneys));
          break;
        case "drop":
          if (rt.remoteDrops.length < 24) rt.remoteDrops.push({ id: Date.now() + Math.random(), x: msg.x, y: msg.y, z: msg.z, vx: msg.vx, vy: msg.vy, vz: msg.vz });
          break;
        case "event":
          if (msg.text) toast(msg.text, msg.kind === "leaderboard" ? "success" : "info");
          if (msg.kind === "leaderboard") refreshLeaderboard();
          if (msg.kind === "board") gameApi.getBoard().then(setBoard).catch(() => undefined);
          break;
        case "kicked":
          disconnect();
          setAuthError(KICK_REASONS[msg.reason] ?? "Disconnected.");
          setPage("title");
          break;
        case "error":
          setAuthBusy(false);
          setAuthError(msg.message);
          session.clear();
          setUsername(null);
          disconnect();
          setPage("title");
          break;
      }
    },
    [enterWorld, disconnect, refreshLeaderboard, setPage, toast],
  );

  // the socket keeps retrying while the server wakes; give up eventually instead of
  // leaving "Connecting..." up forever
  useEffect(() => {
    if (!authBusy) return;
    const t = setTimeout(() => {
      disconnect();
      setAuthBusy(false);
      setAuthError("The village server didn't answer. It may still be waking up: press Play to try again.");
    }, WAKE_LIMIT_MS + 30_000);
    return () => clearTimeout(t);
  }, [authBusy, disconnect]);

  const play = useCallback(() => {
    const token = session.get();
    if (!token) return;
    setAuthError(null);
    setAuthBusy(true);
    disconnect();
    conn.current = connectRealtime(token, onMessage);
  }, [disconnect, onMessage]);

  const authenticate = useCallback(
    async (kind: "sign-up" | "login", name: string, password: string, look?: SantaLook) => {
      setAuthBusy(true);
      setAuthError(null);
      try {
        const res =
          kind === "sign-up"
            ? await untilAwake(() => gameApi.signUp(name, password, look ?? DEFAULT_LOOK), undefined, { safeToRepeat: false })
            : await untilAwake(() => gameApi.login(name, password));
        session.set(res.token);
        setUsername(res.save.username);
        setMyLook(res.save.look);
        play();
      } catch (error) {
        setAuthBusy(false);
        setAuthError(apiErrorMessage(error));
      }
    },
    [play],
  );

  const saveLook = useCallback(async (look: SantaLook) => {
    try {
      const s = await gameApi.updateLook(look);
      setMyLook(s.look);
      return null;
    } catch (error) {
      return apiErrorMessage(error, "Could not save your outfit");
    }
  }, []);

  const leaveToTitle = useCallback(() => {
    disconnect();
    setPage("title");
  }, [disconnect, setPage]);

  const signOut = useCallback(() => {
    disconnect();
    session.clear();
    setUsername(null);
    setSave(null);
  }, [disconnect]);

  /**
   * Home from inside the game: free the slot and go back to the title, still signed in
   * (the title shows "Signed in as", Play, and "Not you? Log out").
   */
  const goHome = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock();
    disconnect();
    setDialogue(null);
    setFlightStart(null);
    setRun(null);
    setSummary(null);
    setAuthError(null);
    setAuthBusy(false);
    setPage("title");
  }, [disconnect, setPage]);

  useEffect(() => () => conn.current?.close(), []);
  // door toggles go to the server, which shares them with everyone
  useEffect(() => {
    setDoorSender((id, open) => conn.current?.send({ t: "door", id, open }));
    return () => setDoorSender(null);
  }, []);

  // dev builds only: lets automated browser tests steer the sleigh
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __santa: Runtime }).__santa = runtime.current;
  }, []);

  // ------------------------------------------------------- broadcast my pose
  // who I'm talking to and where my city sleigh is parked ride along with the pose
  const talkRef = useRef<string | null>(null);
  talkRef.current = dialogue?.villager_id ?? null;
  const parkRef = useRef<[number, number, number, number] | null>(null);
  parkRef.current = page === "city" && cityWalk ? [+cityWalk.sleigh.x.toFixed(2), +cityWalk.sleigh.y.toFixed(2), +cityWalk.sleigh.z.toFixed(2), +cityWalk.sleigh.heading.toFixed(3)] : null;
  useEffect(() => {
    if (page !== "play" && page !== "city") return;
    const id = setInterval(() => {
      const rt = runtime.current;
      const p = rt.player;
      conn.current?.send({
        t: "pose",
        x: +p.x.toFixed(2),
        y: +p.y.toFixed(2),
        z: +p.z.toFixed(2),
        h: +p.heading.toFixed(3),
        s: +p.speed.toFixed(2),
        scene: page === "city" ? "city" : "village",
        mode: rt.mode,
        ...(rt.mode === "ride" && rt.riding ? { ride: rt.riding } : {}),
        ...(page === "play" && talkRef.current ? { talk: talkRef.current } : {}),
        ...(parkRef.current ? { park: parkRef.current } : {}),
      });
    }, POSE_MS);
    return () => clearInterval(id);
  }, [page]);

  // ----------------------------------------------------------------- autosave
  useEffect(() => {
    if (page !== "play" || flightStart) return;
    let last = "";
    const timer = setInterval(() => {
      if (runtime.current.riding) return; // the position belongs to someone else's sleigh
      const p = runtime.current.player;
      const position = { x: +p.x.toFixed(2), z: +p.z.toFixed(2), heading: +p.heading.toFixed(3) };
      const key = JSON.stringify(position);
      if (key === last) return;
      last = key;
      gameApi.updatePosition(position).catch(() => undefined);
    }, AUTOSAVE_MS);
    return () => clearInterval(timer);
  }, [page, flightStart]);

  // standing by the parked sleigh?
  useEffect(() => {
    if (page !== "play" || flightStart || !sleighSpot) {
      setNearSleigh(false);
      return;
    }
    const id = setInterval(() => {
      const p = runtime.current.player;
      setNearSleigh(Math.hypot(p.x - sleighSpot.x, p.z - sleighSpot.z) < 5.5);
    }, 250);
    return () => clearInterval(id);
  }, [page, flightStart, sleighSpot]);

  // -------------------------------------------------------- village actions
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
          const { save: next } = await gameApi.accept(quest.quest_id);
          setSave(next);
          sfx.quest();
          toast(`New task: ${quest.title}`);
          setDialogue({ villager_id: villager.villager_id, text: `Thank you, Santa! ${quest.dialogue.active}`, choices: [{ label: "On my way", action: "close" }] });
        } else if (action === "turn-in" && quest) {
          const { save: next } = await gameApi.turnIn(quest.quest_id);
          setSave(next);
          sfx.complete();
          toast(`${quest.reward_toy} added to the sack (+${quest.reward_gifts} gifts)`, "success");
          setDialogue({ villager_id: villager.villager_id, text: quest.dialogue.complete, choices: [{ label: "Wonderful", action: "close" }] });
        }
      } catch (error) {
        sfx.error();
        toast(apiErrorMessage(error), "warning");
        setDialogue((d) => (d ? { ...d, busy: false } : d));
      }
    },
    [world, save, dialogue, villagerById, toast],
  );

  const pickUp = useCallback(
    async (spawn: Spawn) => {
      if (!world || !saveRef.current) return;
      const pending = runtime.current.pendingPickups;
      if (pending.has(spawn.spawn_id)) return;
      pending.add(spawn.spawn_id);
      try {
        const p = runtime.current.player;
        const { save: next } = await gameApi.collect(spawn.spawn_id, p.x, p.z);
        runtime.current.shared.taken.add(spawn.spawn_id);
        setSave(next);
        sfx.pickup();
        const item = world.items.find((i) => i.item_id === spawn.item_id);
        const quest = world.quests.find((q) => q.item_id === spawn.item_id);
        const have = next.inventory[spawn.item_id] ?? 0;
        const giver = quest ? villagerById(quest.giver_id) : undefined;
        if (quest && next.quests[quest.quest_id] === "active") {
          toast(
            have >= quest.required ? `${item?.name}: ${have}/${quest.required}. Bring them to ${giver?.name}!` : `${item?.name}: ${have}/${quest.required}`,
            have >= quest.required ? "success" : "info",
          );
        } else {
          toast(`Found a ${item?.name}. Someone in the village might need it.`);
        }
      } catch (error) {
        pending.delete(spawn.spawn_id);
        toast(apiErrorMessage(error), "warning");
      } finally {
        setTimeout(() => pending.delete(spawn.spawn_id), 1000);
      }
    },
    [world, toast, villagerById],
  );

  const boardSleigh = useCallback(async () => {
    if (!save || !sleighSpot) return;
    const takeoff: FlightStart = {
      x: sleighSpot.x,
      y: groundAt(sleighSpot.x, sleighSpot.z),
      z: sleighSpot.z,
      heading: sleighSpot.rotation,
      speed: 0,
      throttle: 0,
      onGround: true,
    };
    if (save.gifts <= 0) {
      // free flight: no gifts, no night run, just the joy of flying
      setRun(null);
      setDialogue(null);
      setFlightStart(takeoff);
      sfx.quest();
      toast("Free flight! Space for throttle, roll down the runway, then pull up with W or the mouse.", "success");
      return;
    }
    try {
      const res = await gameApi.startRun();
      setSave(res.save);
      setRun(res.run);
      runtime.current.serverOffset = res.server_time - Date.now() / 1000;
      setDialogue(null);
      setFlightStart(takeoff);
      sfx.quest();
      toast(`${res.run.gifts_taken} gifts aboard! Take off down the runway: the portal waits in the sky past its far end.`, "success");
    } catch (error) {
      toast(apiErrorMessage(error), "warning");
    }
  }, [save, sleighSpot, toast]);

  const onPortal = useCallback(() => {
    sfx.complete();
    runtime.current.scene = "city";
    runtime.current.drops = [];
    setFlightStart(null);
    setCityWalk(null);
    if (world) {
      setCityStart({ ...world.city.spawn, heading: Math.PI, speed: 26, throttle: 0.75, onGround: false });
    }
    portalBusy.current = false;
    finishing.current = false;
    setPage("city");
    toast(
      runRef.current
        ? `Welcome to ${world?.city.name}. Fly over a gold marker and press E to drop a gift: the ring shows where it will land.`
        : `Free flight over ${world?.city.name}. The portal home is in the northern sky.`,
    );
  }, [setPage, toast, world]);

  /** Climb out of the sleigh once it has landed and stopped. An unfinished night returns its gifts. */
  const land = useCallback(async () => {
    const f = runtime.current.flight;
    if (!f.onGround || f.speed > 3) {
      if (Date.now() - lastHint.current > 2500) {
        lastHint.current = Date.now();
        toast("Land first: touch down gently and roll to a stop (Shift brakes), then press E.");
      }
      return;
    }
    const r = runRef.current;
    setFlightStart(null);
    placePlayer(f.x, f.z, f.heading);
    if (r) {
      try {
        const res = await gameApi.endRun(r.run_id);
        setSave(res.save);
        if (res.returned) toast(`Landed. ${res.returned} gift(s) went back in your sack.`);
      } catch {
        /* the next take-off finishes any open run anyway */
      }
      setRun(null);
    } else {
      toast("Out of the sleigh. It will taxi itself back to the runway.");
    }
  }, [placePlayer, toast]);

  // ----------------------------------------------------------- city actions
  const finishNight = useCallback(async () => {
    const r = runRef.current;
    if (!r || finishing.current) return;
    finishing.current = true;
    try {
      const res = await gameApi.endRun(r.run_id);
      setSave(res.save);
      setLeaderboard(res.leaderboard);
      setSummary({ run: res.run, returned: res.returned });
      setRun(null);
      setPage("summary");
    } catch (error) {
      finishing.current = false;
      toast(apiErrorMessage(error), "warning");
    }
  }, [setPage, toast]);

  const flashBust = useCallback(() => {
    sfx.error();
    setBustFlash(1);
    setTimeout(() => setBustFlash(0), 700);
  }, []);

  /** Let a gift fall (scored here), and show it falling on everyone else's screen too. */
  const dropGift = useCallback((d: Drop) => {
    const r = (n: number) => +n.toFixed(2);
    runtime.current.drops.push({ id: lastDrop.current, ...d });
    conn.current?.send({ t: "drop", x: r(d.x), y: r(d.y), z: r(d.z), vx: r(d.vx), vy: r(d.vy), vz: r(d.vz) });
  }, []);

  /** Is there a gift left that isn't already falling? (1 s between drops.) */
  const canDropNow = useCallback(() => {
    const r = runRef.current;
    if (!r) return false;
    return r.delivered + runtime.current.drops.length < r.gifts_taken && Date.now() - lastDrop.current >= 1000;
  }, []);

  /**
   * E in the city. Flying: drop a gift (it falls with the sleigh's momentum, see
   * GiftDrops). Landed and stopped: climb out. On foot: drop the gift down the chimney
   * beside you, or climb back into the sleigh.
   */
  const cityAction = useCallback(() => {
    const rt = runtime.current;
    const r = runRef.current;
    if (ridingRef.current) {
      hopOffRef.current();
      return;
    }
    if (cityWalk && nearRide && !nearChimney) {
      hopOnRef.current(nearRide);
      return;
    }
    if (cityWalk) {
      if (nearChimney && r) {
        if (!canDropNow()) return;
        lastDrop.current = Date.now();
        // lift the gift over the stack and let it drop in: the same path as a sleigh drop
        const c = nearChimney.chimney;
        dropGift({ x: c.x, y: c.top + 1.4, z: c.z, vx: 0, vy: 1.5, vz: 0 });
        sfx.talk();
        return;
      }
      if (nearCitySleigh) {
        const s = cityWalk.sleigh;
        setCityWalk(null);
        setCityStart({ x: s.x, y: s.y, z: s.z, heading: s.heading, speed: 0, throttle: 0, onGround: true });
        sfx.quest();
        return;
      }
      return;
    }
    const f = rt.flight;
    if (f.onGround) {
      if (f.speed > 3) {
        if (Date.now() - lastHint.current > 2500) {
          lastHint.current = Date.now();
          toast("Roll to a stop first (throttle all the way down), then press E to climb out.");
        }
        return;
      }
      // park and step out beside the sleigh
      const side = { x: Math.cos(f.heading) * 2.6, z: -Math.sin(f.heading) * 2.6 };
      const sleigh = { x: f.x, y: f.y, z: f.z, heading: f.heading };
      setCityWalk({ start: { x: f.x + side.x, y: f.y, z: f.z + side.z, heading: f.heading }, sleigh });
      toast(r ? "On foot! Walk up beside a chimney and press E to drop a gift in. Back to the sleigh and E to fly." : "On foot! Explore, then walk back to the sleigh and press E to fly.");
      return;
    }
    if (!r || !canDropNow()) return;
    lastDrop.current = Date.now();
    const { vx, vy, vz } = sleighVelocity(rt);
    dropGift({ x: f.x, y: f.y - 1, z: f.z, vx, vy, vz });
    sfx.talk();
  }, [cityWalk, nearChimney, nearCitySleigh, nearRide, canDropNow, dropGift, toast]);

  // ----------------------------------------------------------- riding along
  /** Climb into the back of another player's sleigh. */
  const hopOn = useCallback(
    (host: { id: string; name: string }) => {
      const rt = runtime.current;
      rt.riding = host.id;
      rt.mode = "ride";
      hostLostAt.current = 0;
      setRiding(host);
      setNearRide(null);
      sfx.quest();
      toast(`You hopped on ${host.name}'s sleigh! Press E to hop off once it has landed.`, "success");
    },
    [toast],
  );

  /** Climb out beside the host's sleigh. Only once it has stopped, unless forced. */
  const hopOff = useCallback(
    (force = false) => {
      const ride = ridingRef.current;
      if (!ride) return;
      const rt = runtime.current;
      const host = rt.remotes.get(ride.id);
      if (!force && host && host.mode === "fly" && host.target.s > 3) {
        if (Date.now() - lastHint.current > 2500) {
          lastHint.current = Date.now();
          toast(`Hold on! Wait for ${ride.name} to land and stop.`);
        }
        return;
      }
      const at = host ? host.current : { x: rt.player.x, y: rt.player.y, z: rt.player.z, h: rt.player.heading };
      const side = { x: Math.cos(at.h) * 3, z: -Math.sin(at.h) * 3 };
      rt.riding = null;
      rt.mode = "walk";
      setRiding(null);
      if (rt.scene === "city" && world) {
        const rw = world.city.runway;
        setCityWalk((prev) => ({
          start: { x: at.x + side.x, y: at.y, z: at.z + side.z, heading: at.h },
          // our own sleigh stays where we left it; if we came as a passenger, it's on the runway
          sleigh: prev?.sleigh ?? { x: rw.x1 + 12, y: 0, z: rw.z, heading: Math.PI / 2 },
        }));
      } else {
        placePlayer(at.x + side.x, at.z + side.z, at.h);
      }
      toast(force ? `${ride.name} is gone, so you hopped off.` : `You hopped off ${ride.name}'s sleigh.`);
    },
    [placePlayer, toast, world],
  );
  const hopOnRef = useRef(hopOn);
  hopOnRef.current = hopOn;
  const hopOffRef = useRef(() => hopOff());
  hopOffRef.current = () => hopOff();

  // standing by someone else's sleigh?
  useEffect(() => {
    const walking = (page === "play" && !flightStart && !dialogue) || (page === "city" && !!cityWalk);
    if (!walking || riding) {
      setNearRide(null);
      return;
    }
    const id = setInterval(() => {
      const rt = runtime.current;
      const p = rt.player;
      let best: { id: string; name: string } | null = null;
      let bestD = HOP_ON_RADIUS;
      for (const r of rt.remotes.values()) {
        if (r.mode !== "fly" || r.scene !== rt.scene) continue;
        const d = Math.hypot(r.current.x - p.x, r.current.z - p.z);
        if (d < bestD && Math.abs(r.current.y - p.y) < 3.5) {
          best = { id: r.id, name: r.name };
          bestD = d;
        }
      }
      setNearRide((prev) => (prev?.id === best?.id ? prev : best));
    }, 250);
    return () => clearInterval(id);
  }, [page, flightStart, dialogue, cityWalk, riding]);

  // follow the host: through portals, and off the sleigh if they leave the game
  useEffect(() => {
    if (!riding) return;
    const id = setInterval(() => {
      const rt = runtime.current;
      const host = rt.remotes.get(riding.id);
      if (!host || host.mode !== "fly") {
        // they climbed out, or vanished: give it a moment (network), then hop off
        if (!hostLostAt.current) hostLostAt.current = Date.now();
        if (Date.now() - hostLostAt.current > (host ? 600 : 3000)) hopOff(true);
        return;
      }
      hostLostAt.current = 0;
      if (host.scene !== rt.scene) {
        if (host.scene === "city" && world) {
          rt.scene = "city";
          setFlightStart(null);
          setCityWalk(null);
          setCityStart({ ...world.city.spawn, heading: Math.PI, speed: 0, throttle: 0, onGround: false });
          setPage("city");
          toast(`Through the portal with ${riding.name}!`);
        } else if (host.scene === "village") {
          rt.scene = "village";
          setCityWalk(null);
          setPage("play");
          toast(`Back to the village with ${riding.name}.`);
        }
      }
    }, 200);
    return () => clearInterval(id);
  }, [riding, world, hopOff, setPage, toast]);

  const onGiftHit = useCallback(
    async (house: CityHouse, point: { x: number; y: number; z: number }) => {
      const r = runRef.current;
      if (!r) return;
      try {
        const res = await gameApi.deliver(r.run_id, house.house_id, point.x, point.y, point.z);
        setRun(res.run);
        if (res.result === "delivered") {
          sfx.pickup();
          toast(`Right down the chimney of ${house.house_id}!`, "success");
        } else {
          flashBust();
          toast(res.message, "warning");
        }
        if (res.run.status !== "active" || res.run.delivered >= res.run.gifts_taken) void finishNight();
      } catch (error) {
        toast(apiErrorMessage(error), "warning");
      }
    },
    [toast, flashBust, finishNight],
  );

  const onGiftMiss = useCallback(() => {
    if (Date.now() - lastHint.current < 2000) return;
    lastHint.current = Date.now();
    toast("Missed! No harm done. Line up the ring until it turns green, then drop.");
  }, [toast]);

  const onSpotted = useCallback(
    (towerId: string) => {
      const r = runRef.current;
      if (!r) {
        // free flight: the watch cannot bust a sleigh with nothing in it
        if (Date.now() - lastSpot.current < 8000) return;
        lastSpot.current = Date.now();
        toast("The night watch spotted you. Lucky your sack is empty!");
        return;
      }
      if (Date.now() - lastSpot.current < SPOT_COOLDOWN_MS) return;
      lastSpot.current = Date.now();
      flashBust();
      toast("Spotted by the night watch! Climb above the searchlights.", "warning");
      gameApi
        .busted(r.run_id, towerId)
        .then((res) => {
          setRun(res.run);
          if (res.run.status !== "active") void finishNight();
        })
        .catch(() => undefined);
    },
    [flashBust, toast, finishNight],
  );

  // the night ends when the clock runs out
  useEffect(() => {
    if (page !== "city" || !run || !world) return;
    const id = setInterval(() => {
      const r = runRef.current;
      if (r && (Date.now() - Date.parse(r.started_at)) / 1000 > world.city.night_seconds) {
        toast("Dawn is breaking. Home to the village!");
        void finishNight();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [page, run, world, finishNight, toast]);

  /** Come home through the village portal, flying, pointed at the runway. */
  const backToVillage = useCallback(() => {
    const target = { x: (VILLAGE_RUNWAY.x1 + VILLAGE_RUNWAY.x2) / 2, z: VILLAGE_RUNWAY.z };
    const heading = Math.atan2(target.x - PORTAL.x, target.z - PORTAL.z);
    runtime.current.scene = "village";
    setFlightStart({
      x: PORTAL.x + Math.sin(heading) * 22,
      y: PORTAL.y - 4,
      z: PORTAL.z + Math.cos(heading) * 22,
      heading,
      speed: 26,
      throttle: 0.7,
      onGround: false,
    });
    setSummary(null);
    setPage("play");
    toast("Home again! The runway is ahead of you: line up, throttle down and land.");
  }, [setPage, toast]);

  /** Leave the city (portal or button): a delivery night ends with its summary; free flight goes home. */
  const flyHome = useCallback(() => {
    if (portalBusy.current) return;
    portalBusy.current = true;
    if (runRef.current) void finishNight();
    else backToVillage();
  }, [finishNight, backToVillage]);

  /** Crashed: dust off and start again on the nearest runway. */
  const onCrash = useCallback(() => {
    sfx.error();
    toast("Crash! Everyone's fine. Back to the runway, try a gentler landing.", "warning");
    const rt = runtime.current;
    rt.drops = [];
    if (page === "city" && world) {
      setCityWalk(null);
      const rw = world.city.runway;
      setCityStart({ x: rw.x1 + 10, y: 0, z: rw.z, heading: Math.PI / 2, speed: 0, throttle: 0, onGround: true });
    } else if (sleighSpot) {
      setFlightStart({ x: sleighSpot.x, y: groundAt(sleighSpot.x, sleighSpot.z), z: sleighSpot.z, heading: sleighSpot.rotation, speed: 0, throttle: 0, onGround: true });
    }
  }, [page, world, sleighSpot, toast]);

  // ------------------------------------------------------------------- misc
  const toggleMute = useCallback(() => {
    setMuted((m) => {
      sfx.setMuted(!m);
      return !m;
    });
  }, []);
  const toggleQuality = useCallback(() => {
    setQuality((q) => {
      const next = q === "high" ? "low" : "high";
      localStorage.setItem("santa-rush:quality", next);
      return next;
    });
  }, []);

  // ---------------------------------------------------------------- keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      // (M shows/hides the menu now: sound is toggled from the menu's Sound button)
      if (isPhone && e.code === "KeyM") toggleMute();
      if (page === "city") {
        if (e.code === "KeyE" || e.code === "Enter") cityAction();
        return;
      }
      if (page === "play" && flightStart) {
        if (e.code === "KeyE" || e.code === "Enter") void land();
        return;
      }
      if (page !== "play") return;
      if (dialogue) {
        if (e.code === "Escape") setDialogue(null);
        const n = Number(e.key);
        if (n >= 1 && n <= dialogue.choices.length) void choose(dialogue.choices[n - 1].action);
        return;
      }
      if (e.code === "KeyE" || e.code === "Enter") {
        if (ridingRef.current) hopOffRef.current();
        else if (nearDoor) toggleDoor(nearDoor);
        else if (nearRide) hopOnRef.current(nearRide);
        else if (nearSleigh) void boardSleigh();
        else if (nearest) openDialogue(nearest);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, flightStart, dialogue, nearest, nearSleigh, nearRide, nearDoor, choose, openDialogue, toggleMute, cityAction, boardSleigh, land, isPhone]);

  // walking away ends the conversation
  useEffect(() => {
    if (dialogue && nearest !== dialogue.villager_id) setDialogue(null);
  }, [nearest, dialogue]);

  // F toggles full screen anywhere (except while typing, e.g. on the sign-in form)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "KeyF" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      void toggleFullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // desktop mouse-aim: cursor captured while playing, freed for dialogue and menus
  const aiming = !isPhone && (page === "play" || page === "city") && !dialogue;
  const { locked: mouseLocked, requestLock } = usePointerLock(aiming);
  // going full screen on PC captures the cursor for mouse-aim when it's allowed
  useEffect(() => {
    setAimAllowed(aiming);
  }, [aiming]);

  // the "press Ctrl to aim" hint shows once per switch into play/city, then fades out
  const [aimHint, setAimHint] = useState<"shown" | "fading" | "hidden">("hidden");
  useEffect(() => {
    if (isPhone || (page !== "play" && page !== "city")) {
      setAimHint("hidden");
      return;
    }
    setAimHint("shown");
    const fade = window.setTimeout(() => setAimHint("fading"), 3500);
    const hide = window.setTimeout(() => setAimHint("hidden"), 4200);
    return () => {
      window.clearTimeout(fade);
      window.clearTimeout(hide);
    };
  }, [page, isPhone]);
  useEffect(() => {
    if (mouseLocked) setAimHint("hidden");
  }, [mouseLocked]);

  const nearestVillager = useMemo(() => (nearest ? villagerById(nearest) : undefined), [nearest, villagerById]);
  // mine, plus every chimney another Santa got to first tonight
  const delivered = useMemo(() => new Set([...(run?.delivered_houses ?? []), ...sharedChimneys]), [run?.delivered_houses, sharedChimneys]);

  // ------------------------------------------------------------------ render
  if (!world) return <LoadingScreen error={loadError} loading={loading} onRetry={loadData} wakingSince={wakingSince} />;

  return (
    <div className="relative h-full w-full select-none">
      <Suspense fallback={null}>
        {page === "city" && cityStart ? (
          <>
            <CityCanvas
              city={world.city}
              runtime={runtime}
              delivered={delivered}
              quality={quality}
              locked={false}
              sackFill={run ? Math.min(1, (run.gifts_taken - run.delivered) / Math.max(1, run.gifts_taken)) : 0}
              deliveries={!!run}
              flightStart={cityStart}
              walk={cityWalk}
              riding={riding?.id ?? null}
              onNearChimney={setNearChimney}
              onNearSleigh={setNearCitySleigh}
              onHit={(h, pt) => void onGiftHit(h, pt)}
              onMiss={onGiftMiss}
              onSpotted={onSpotted}
              onPortalHome={flyHome}
              onCrash={onCrash}
            />
            <CityHud
              city={world.city}
              run={run}
              runtime={runtime}
              bustFlash={bustFlash}
              toasts={toasts}
              onAction={cityAction}
              onEnd={flyHome}
              isPhone={isPhone}
              walking={!!cityWalk}
              nearChimney={nearChimney}
              nearSleigh={nearCitySleigh}
            />
          </>
        ) : (
          <WorldCanvas
            world={world}
            save={save}
            runtime={runtime}
            mode={page === "play" ? (flightStart ? "fly" : "play") : "attract"}
            locked={page !== "play" || !!dialogue}
            talkingTo={dialogue?.villager_id ?? null}
            onNearestChange={setNearest}
            onPickup={pickUp}
            quality={quality}
            flightStart={flightStart ?? undefined}
            onPortal={onPortal}
            onCrash={onCrash}
            riding={riding?.id ?? null}
            onNearDoorChange={setNearDoor}
          />
        )}
      </Suspense>

      {page === "title" && (
        <TitleScreen
          world={world}
          username={username}
          lobby={lobby}
          leaderboard={leaderboard}
          busy={authBusy}
          error={authError}
          onSignUp={(n, pw, look) => void authenticate("sign-up", n, pw, look)}
          onSaveLook={saveLook}
          onLogin={(n, pw) => void authenticate("login", n, pw)}
          onPlay={play}
          onSignOut={signOut}
        />
      )}
      {page === "queue" && username && (
        <QueueScreen
          username={username}
          position={queue.position}
          playing={queue.playing}
          max={queue.max}
          leaderboard={leaderboard}
          onLeave={leaveToTitle}
        />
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
          nearSleigh={nearSleigh}
          flying={!!flightStart}
          delivering={!!run}
          onBoard={() => void boardSleigh()}
          online={online}
          isPhone={isPhone}
          onHome={goHome}
          door={nearDoor && !flightStart && !riding ? { open: isDoorOpen(nearDoor) } : null}
          onDoor={() => nearDoor && toggleDoor(nearDoor)}
        />
      )}
      {isPhone && !dialogue && ((page === "play" && save) || page === "city") && (
        <TouchControls
          runtime={runtime}
          mode={!riding && ((page === "city" && !cityWalk) || (page === "play" && flightStart)) ? "fly" : "walk"}
          canDrop={!riding && page === "city" && !cityWalk && !!run}
          canLand={!riding && ((page === "play" && !!flightStart) || (page === "city" && !cityWalk))}
        />
      )}
      {/* riding along / hop-on prompt */}
      {(page === "play" || page === "city") && (riding || nearRide) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-44 z-20 flex justify-center">
          <button
            type="button"
            onClick={() => (riding ? hopOffRef.current() : nearRide && hopOnRef.current(nearRide))}
            className="panel pointer-events-auto flex items-center gap-3 border-accent/70 px-4 py-2 text-sm"
          >
            <span className="keycap">E</span>
            {riding ? (
              <span>
                Riding with <span className="font-bold">{riding.name}</span> · hop off once landed
              </span>
            ) : (
              <span>
                Hop on <span className="font-bold">{nearRide?.name}</span>'s sleigh
              </span>
            )}
          </button>
        </div>
      )}
      {aiming && !mouseLocked && aimHint !== "hidden" && (
        <div
          className={`pointer-events-none absolute inset-x-0 top-16 flex justify-center transition-opacity duration-700 ${
            aimHint === "fading" ? "opacity-0" : "opacity-100"
          }`}
        >
          <div
            className={`panel flex items-center gap-2 px-3 py-1.5 text-xs text-text-muted ${
              aimHint === "fading" ? "" : "pointer-events-auto"
            }`}
          >
            <span>
              Press <span className="keycap !h-5 text-[10px]">Ctrl</span> to aim with the mouse
            </span>
            <button
              type="button"
              onClick={requestLock}
              className="rounded-md border border-line bg-surface-raised px-2 py-0.5 font-semibold text-text hover:border-accent/60"
            >
              Aim
            </button>
          </div>
        </div>
      )}
      {isPhone && portrait && <RotatePhone />}
      {page === "summary" && summary && save && (
        <SummaryScreen username={save.username} run={summary.run} returned={summary.returned} leaderboard={leaderboard} onBack={backToVillage} />
      )}
    </div>
  );
}
