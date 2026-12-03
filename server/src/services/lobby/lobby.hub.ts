// The lobby: who is in the world (max ENV.MAX_PLAYERS), who is waiting in the queue,
// and everyone's latest pose. In memory: Render's free tier runs a single instance.
//
//  connect   -> playing if a slot is free, otherwise appended to the queue
//  drop      -> the slot is held for RECONNECT_GRACE_MS so a refresh does not lose it
//  leave     -> slot freed, the head of the queue is admitted
//  idle      -> players idle for IDLE_KICK_MS are moved out, but only while others wait
import type { WebSocket } from "ws";
import { ENV } from "../../config/env.js";
import type { Drop, Mode, PlayerPose, Scene, ServerMessage, SharedWorld } from "../../types/realtime.types.js";
import { DEFAULT_LOOK, type SantaLook } from "../../types/look.types.js";
import { world } from "../../seed/world.seed.js";
import { city } from "../../seed/city.seed.js";

/** A picked-up item grows back for everyone after this long. */
export const RESPAWN_MS = 60_000;
/** A delivered chimney stays done for everyone for one night. */
const CHIMNEY_MS = city.night_seconds * 1000;
/** At most one relayed gift drop per player this often. */
const DROP_GAP_MS = 400;
const COTTAGES = new Set(world.landmarks.filter((l) => l.type === "cottage").map((l) => l.landmark_id));

interface Session {
  player_id: string;
  username: string;
  look: SantaLook;
  socket: WebSocket | null;
  status: "playing" | "queued";
  pose: PlayerPose | null;
  lastInput: number;
  droppedAt: number | null;
  lastDrop?: number;
}

const OPEN = 1;

function send(socket: WebSocket | null, msg: ServerMessage): void {
  if (socket && socket.readyState === OPEN) socket.send(JSON.stringify(msg));
}

class Lobby {
  private sessions = new Map<string, Session>();
  private queue: string[] = [];
  private timers: NodeJS.Timeout[] = [];
  // the shared world: every player sees the same doors, items and chimneys
  private doors = new Set<string>();
  private taken = new Map<string, number>();
  private chimneys = new Map<string, number>();

  start(): void {
    if (this.timers.length) return;
    this.timers.push(setInterval(() => this.broadcastSnapshot(), 100));
    this.timers.push(setInterval(() => this.sweep(), 2000));
    for (const t of this.timers) t.unref?.();
  }

  stop(): void {
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
    for (const s of this.sessions.values()) {
      send(s.socket, { t: "kicked", reason: "server" });
      s.socket?.close();
    }
    this.sessions.clear();
    this.queue = [];
    this.doors.clear();
    this.taken.clear();
    this.chimneys.clear();
  }

  /** A player changed their outfit: everyone sees it on the next snapshot. */
  setLook(playerId: string, look: SantaLook): void {
    const s = this.sessions.get(playerId);
    if (!s) return;
    s.look = look;
    if (s.pose) s.pose.look = look;
  }

  // ------------------------------------------------------------- membership
  connect(player: { player_id: string; username: string; look?: SantaLook }, socket: WebSocket): void {
    const look = player.look ?? DEFAULT_LOOK;
    let s = this.sessions.get(player.player_id);
    let fresh = false;
    if (s) {
      // same account again: the newest connection wins
      if (s.socket && s.socket !== socket) {
        send(s.socket, { t: "kicked", reason: "elsewhere" });
        s.socket.close();
      }
      s.socket = socket;
      s.look = look;
      if (s.pose) s.pose.look = look;
      s.droppedAt = null;
      s.lastInput = Date.now();
    } else {
      const free = this.playingCount() < ENV.MAX_PLAYERS && this.queue.length === 0;
      s = {
        player_id: player.player_id,
        username: player.username,
        look,
        socket,
        status: free ? "playing" : "queued",
        pose: null,
        lastInput: Date.now(),
        droppedAt: null,
      };
      this.sessions.set(s.player_id, s);
      if (!free) this.queue.push(s.player_id);
      fresh = true;
    }
    send(socket, {
      t: "welcome",
      you: { player_id: s.player_id, username: s.username },
      status: s.status,
      position: this.queuePosition(s.player_id),
      max: ENV.MAX_PLAYERS,
      server_time: Date.now() / 1000,
    });
    if (s.status === "playing") send(socket, this.worldMessage());
    // tell everyone else only after the newcomer has their own welcome
    if (fresh && s.status === "playing") this.announce(`${s.username} joined the village`, "joined");
    this.broadcastQueue();
  }

  /** The socket closed: keep the slot for a grace period. */
  drop(socket: WebSocket): void {
    for (const s of this.sessions.values()) {
      if (s.socket === socket) {
        s.socket = null;
        s.droppedAt = Date.now();
      }
    }
  }

  leave(playerId: string): void {
    const s = this.sessions.get(playerId);
    if (!s) return;
    this.sessions.delete(playerId);
    this.queue = this.queue.filter((id) => id !== playerId);
    if (s.status === "playing") this.announce(`${s.username} left the village`, "left");
    this.promote();
    this.broadcastQueue();
  }

  /** The player on this socket chose to leave (no grace period). */
  leaveBySocket(socket: WebSocket): void {
    for (const s of [...this.sessions.values()]) if (s.socket === socket) this.leave(s.player_id);
  }

  private promote(): void {
    while (this.playingCount() < ENV.MAX_PLAYERS && this.queue.length) {
      const id = this.queue.shift()!;
      const s = this.sessions.get(id);
      if (!s) continue;
      s.status = "playing";
      s.lastInput = Date.now();
      send(s.socket, { t: "admitted" });
      send(s.socket, this.worldMessage());
      this.announce(`${s.username} joined the village`, "joined");
    }
  }

  // ------------------------------------------------------------------ poses
  pose(
    socket: WebSocket,
    p: { x: number; y: number; z: number; h: number; s: number; scene: Scene; mode: Mode; ride?: string; talk?: string; park?: [number, number, number, number] },
  ): void {
    for (const s of this.sessions.values()) {
      if (s.socket !== socket || s.status !== "playing") continue;
      const prev = s.pose;
      const moved = !prev || Math.hypot(prev.x - p.x, prev.z - p.z) > 0.05 || Math.abs(prev.y - p.y) > 0.05 || Math.abs(prev.h - p.h) > 0.05;
      if (moved) s.lastInput = Date.now();
      s.pose = { id: s.player_id, name: s.username, ...p, look: s.look };
    }
  }

  private broadcastSnapshot(): void {
    const playing = [...this.sessions.values()].filter((s) => s.status === "playing");
    if (!playing.length) return;
    const msg: ServerMessage = {
      t: "snapshot",
      players: playing.filter((s) => s.pose).map((s) => s.pose!),
      server_time: Date.now() / 1000,
    };
    const raw = JSON.stringify(msg);
    for (const s of playing) if (s.socket && s.socket.readyState === OPEN) s.socket.send(raw);
  }

  // --------------------------------------------------------- shared world
  private playingBySocket(socket: WebSocket): Session | undefined {
    for (const s of this.sessions.values()) if (s.socket === socket && s.status === "playing") return s;
    return undefined;
  }

  sharedWorld(): SharedWorld {
    return { doors: [...this.doors], taken: [...this.taken.keys()], chimneys: [...this.chimneys.keys()] };
  }

  private worldMessage(): ServerMessage {
    return { t: "world", ...this.sharedWorld() };
  }

  private broadcastWorld(): void {
    this.publish(this.worldMessage());
  }

  /** A player opened or shut a cottage door: it is open or shut for everyone. */
  setDoor(socket: WebSocket, id: string, open: boolean): void {
    if (!this.playingBySocket(socket) || !COTTAGES.has(id)) return;
    if (open === this.doors.has(id)) return;
    if (open) this.doors.add(id);
    else this.doors.delete(id);
    this.broadcastWorld();
  }

  isTaken(spawnId: string): boolean {
    return this.taken.has(spawnId);
  }

  /** Someone picked an item up: it is gone for everyone until it grows back. */
  take(spawnId: string): void {
    this.taken.set(spawnId, Date.now() + RESPAWN_MS);
    this.broadcastWorld();
  }

  /** These items grow back now (a mission was turned in, so it can be done again). */
  release(spawnIds: Iterable<string>): void {
    let changed = false;
    for (const id of spawnIds) changed = this.taken.delete(id) || changed;
    if (changed) this.broadcastWorld();
  }

  chimneyDone(houseId: string): boolean {
    return this.chimneys.has(houseId);
  }

  /** A gift went down this chimney: it is done for everyone tonight. */
  markChimney(houseId: string): void {
    this.chimneys.set(houseId, Date.now() + CHIMNEY_MS);
    this.broadcastWorld();
  }

  /** Show a dropped gift to everyone else in the city (the dropper's client scores it). */
  relayDrop(socket: WebSocket, d: Drop): void {
    const from = this.playingBySocket(socket);
    if (!from || from.pose?.scene !== "city") return;
    const now = Date.now();
    if (from.lastDrop && now - from.lastDrop < DROP_GAP_MS) return;
    from.lastDrop = now;
    const raw = JSON.stringify({ t: "drop", from: from.player_id, ...d } satisfies ServerMessage);
    for (const s of this.sessions.values()) {
      if (s === from || s.status !== "playing" || s.pose?.scene !== "city") continue;
      if (s.socket && s.socket.readyState === OPEN) s.socket.send(raw);
    }
  }

  // --------------------------------------------------------------- upkeep
  private sweep(): void {
    const now = Date.now();
    let changed = false;
    for (const [id, at] of this.taken) if (at <= now) changed = this.taken.delete(id) || changed;
    for (const [id, at] of this.chimneys) if (at <= now) changed = this.chimneys.delete(id) || changed;
    if (changed) this.broadcastWorld();
    for (const s of [...this.sessions.values()]) {
      if (s.droppedAt && now - s.droppedAt > ENV.RECONNECT_GRACE_MS) {
        this.leave(s.player_id);
        continue;
      }
      if (s.status === "playing" && this.queue.length > 0 && now - s.lastInput > ENV.IDLE_KICK_MS) {
        send(s.socket, { t: "kicked", reason: "idle" });
        s.socket?.close();
        this.leave(s.player_id);
      }
    }
  }

  private broadcastQueue(): void {
    const playing = this.playingCount();
    this.queue.forEach((id, i) => {
      send(this.sessions.get(id)?.socket ?? null, { t: "queue", position: i + 1, playing, max: ENV.MAX_PLAYERS });
    });
  }

  private announce(text: string, kind: "joined" | "left"): void {
    this.publish({ t: "event", kind, text });
  }

  /** Send an event to everyone currently in the world. */
  publish(msg: ServerMessage): void {
    const raw = JSON.stringify(msg);
    for (const s of this.sessions.values()) {
      if (s.status === "playing" && s.socket && s.socket.readyState === OPEN) s.socket.send(raw);
    }
  }

  // -------------------------------------------------------------- queries
  isPlaying(playerId: string): boolean {
    return this.sessions.get(playerId)?.status === "playing";
  }

  /** Tests and admin: any player marked playing without a socket. */
  admitForTest(player: { player_id: string; username: string }): void {
    this.sessions.set(player.player_id, {
      ...player,
      look: DEFAULT_LOOK,
      socket: null,
      status: "playing",
      pose: null,
      lastInput: Date.now(),
      droppedAt: null,
    });
  }

  playingCount(): number {
    let n = 0;
    for (const s of this.sessions.values()) if (s.status === "playing") n++;
    return n;
  }

  queuePosition(playerId: string): number {
    const i = this.queue.indexOf(playerId);
    return i < 0 ? 0 : i + 1;
  }

  stats() {
    return {
      playing: [...this.sessions.values()].filter((s) => s.status === "playing").map((s) => s.username),
      queued: this.queue.length,
      max: ENV.MAX_PLAYERS,
    };
  }
}

export const lobby = new Lobby();
