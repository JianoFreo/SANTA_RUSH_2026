// The lobby: who is in the world (max ENV.MAX_PLAYERS), who is waiting in the queue,
// and everyone's latest pose. In memory: Render's free tier runs a single instance.
//
//  connect   -> playing if a slot is free, otherwise appended to the queue
//  drop      -> the slot is held for RECONNECT_GRACE_MS so a refresh does not lose it
//  leave     -> slot freed, the head of the queue is admitted
//  idle      -> players idle for IDLE_KICK_MS are moved out, but only while others wait
import type { WebSocket } from "ws";
import { ENV } from "../../config/env.js";
import type { Mode, PlayerPose, Scene, ServerMessage } from "../../types/realtime.types.js";
import { DEFAULT_LOOK, type SantaLook } from "../../types/look.types.js";

interface Session {
  player_id: string;
  username: string;
  look: SantaLook;
  socket: WebSocket | null;
  status: "playing" | "queued";
  pose: PlayerPose | null;
  lastInput: number;
  droppedAt: number | null;
}

const OPEN = 1;

function send(socket: WebSocket | null, msg: ServerMessage): void {
  if (socket && socket.readyState === OPEN) socket.send(JSON.stringify(msg));
}

class Lobby {
  private sessions = new Map<string, Session>();
  private queue: string[] = [];
  private timers: NodeJS.Timeout[] = [];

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
      this.announce(`${s.username} joined the village`, "joined");
    }
  }

  // ------------------------------------------------------------------ poses
  pose(socket: WebSocket, p: { x: number; y: number; z: number; h: number; s: number; scene: Scene; mode: Mode; ride?: string }): void {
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

  // --------------------------------------------------------------- upkeep
  private sweep(): void {
    const now = Date.now();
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
