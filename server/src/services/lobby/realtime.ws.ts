// WebSocket endpoint (/ws) on the same HTTP server as the API, so a single Render
// web service hosts everything. The first message must be { t: "hello", token }.
import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, type WebSocket } from "ws";
import { query } from "../../config/db.js";
import { verifyToken } from "../../utils/token.js";
import { finite } from "../../utils/validation.js";
import type { ClientMessage, ServerMessage } from "../../types/realtime.types.js";
import { lobby } from "./lobby.hub.js";
import { normalizeLook } from "../../types/look.types.js";

const HELLO_TIMEOUT_MS = 5000;
const HEARTBEAT_MS = 25_000;

function reply(socket: WebSocket, msg: ServerMessage) {
  if (socket.readyState === 1) socket.send(JSON.stringify(msg));
}

function parse(raw: unknown): ClientMessage | null {
  try {
    const msg = JSON.parse(String(raw)) as ClientMessage;
    return msg && typeof msg === "object" && typeof msg.t === "string" ? msg : null;
  } catch {
    return null;
  }
}

export function attachRealtime(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 });
  lobby.start();

  server.on("upgrade", (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    if (!req.url?.startsWith("/ws")) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  });

  wss.on("connection", (socket: WebSocket) => {
    let authed = false;
    let alive = true;
    const helloTimer = setTimeout(() => {
      if (!authed) socket.close(4001, "hello timeout");
    }, HELLO_TIMEOUT_MS);
    const heartbeat = setInterval(() => {
      if (!alive) return socket.terminate();
      alive = false;
      socket.ping();
    }, HEARTBEAT_MS);
    socket.on("pong", () => (alive = true));

    socket.on("message", async (raw) => {
      const msg = parse(raw);
      if (!msg) return;

      if (msg.t === "hello") {
        if (authed) return;
        const claims = verifyToken(msg.token);
        if (!claims) {
          reply(socket, { t: "error", message: "Your session expired. Please sign up again." });
          socket.close(4003, "bad token");
          return;
        }
        const rows = await query<{ username: string; look: unknown }>("SELECT username, look FROM players WHERE player_id = $1", [claims.player_id]);
        if (!rows[0]) {
          reply(socket, { t: "error", message: "That player no longer exists." });
          socket.close(4004, "unknown player");
          return;
        }
        authed = true;
        clearTimeout(helloTimer);
        lobby.connect({ player_id: claims.player_id, username: rows[0].username, look: normalizeLook(rows[0].look) }, socket);
        return;
      }

      if (!authed) return;
      if (msg.t === "pose") {
        const ok =
          [msg.x, msg.y, msg.z, msg.h, msg.s].every(finite) &&
          (msg.scene === "village" || msg.scene === "city") &&
          (msg.mode === "walk" || msg.mode === "fly" || msg.mode === "ride") &&
          (msg.ride === undefined || (typeof msg.ride === "string" && msg.ride.length <= 64)) &&
          (msg.talk === undefined || (typeof msg.talk === "string" && msg.talk.length <= 64)) &&
          (msg.park === undefined || (Array.isArray(msg.park) && msg.park.length === 4 && msg.park.every(finite)));
        if (ok) {
          const ride = msg.mode === "ride" && msg.ride ? msg.ride : undefined;
          lobby.pose(socket, {
            x: msg.x,
            y: msg.y,
            z: msg.z,
            h: msg.h,
            s: msg.s,
            scene: msg.scene,
            mode: msg.mode,
            ...(ride ? { ride } : {}),
            ...(msg.talk ? { talk: msg.talk } : {}),
            ...(msg.park ? { park: msg.park } : {}),
          });
        }
      } else if (msg.t === "door") {
        if (typeof msg.id === "string" && typeof msg.open === "boolean") lobby.setDoor(socket, msg.id, msg.open);
      } else if (msg.t === "drop") {
        const d = { x: msg.x, y: msg.y, z: msg.z, vx: msg.vx, vy: msg.vy, vz: msg.vz };
        if (Object.values(d).every(finite)) lobby.relayDrop(socket, d);
      } else if (msg.t === "leave") {
        lobby.leaveBySocket(socket);
        socket.close(1000, "left");
      }
    });

    socket.on("close", () => {
      clearTimeout(helloTimer);
      clearInterval(heartbeat);
      lobby.drop(socket);
    });
  });

  return wss;
}
