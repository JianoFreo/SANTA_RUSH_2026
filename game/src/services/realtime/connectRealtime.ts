// Realtime client: one WebSocket for presence, everyone's poses (about 10/s), the
// queue and live events. Reconnects with backoff; the server keeps your slot for a
// few seconds, so a refresh or a network blip does not cost you your place.
import { API_BASE_URL } from "../../lib/env.config";
import type { ClientMessage, ServerMessage } from "../../interface/Realtime";

export type RealtimeStatus = "connecting" | "open" | "closed";

export interface RealtimeConnection {
  send: (msg: ClientMessage) => void;
  close: () => void;
}

function socketUrl(): string {
  const base = API_BASE_URL || window.location.origin;
  return base.replace(/^http/, "ws") + "/ws";
}

export function connectRealtime(
  token: string,
  onMessage: (msg: ServerMessage) => void,
  onStatus?: (status: RealtimeStatus) => void,
): RealtimeConnection {
  let socket: WebSocket | null = null;
  let closedByUs = false;
  let attempt = 0;
  let retryTimer: number | undefined;

  const open = () => {
    onStatus?.("connecting");
    socket = new WebSocket(socketUrl());
    socket.onopen = () => {
      attempt = 0;
      onStatus?.("open");
      socket?.send(JSON.stringify({ t: "hello", token } satisfies ClientMessage));
    };
    socket.onmessage = (e) => {
      try {
        onMessage(JSON.parse(e.data as string) as ServerMessage);
      } catch {
        /* ignore malformed */
      }
    };
    socket.onclose = (e) => {
      onStatus?.("closed");
      // 4003/4004: bad token or unknown player; kicked sockets are closed by the server too
      if (closedByUs || e.code === 4003 || e.code === 4004 || e.code === 1000) return;
      const delay = Math.min(15_000, 1000 * 2 ** attempt++);
      retryTimer = window.setTimeout(open, delay);
    };
  };
  open();

  return {
    send: (msg) => {
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
    },
    close: () => {
      closedByUs = true;
      window.clearTimeout(retryTimer);
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ t: "leave" } satisfies ClientMessage));
      socket?.close(1000, "bye");
    },
  };
}
