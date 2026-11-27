import { createServer } from "node:http";
import { createApp } from "./app.js";
import { ENV } from "./config/env.js";
import { closeDb, connectNeon } from "./config/db.js";
import { attachRealtime, lobby } from "./services/lobby/index.js";

await connectNeon();

const server = createServer(createApp());
attachRealtime(server);

server.listen(ENV.PORT, () => {
  console.log(`Santa Rush server on http://localhost:${ENV.PORT} (${ENV.NODE_ENV}), max ${ENV.MAX_PLAYERS} players, realtime at /ws`);
});

async function shutdown(signal: string) {
  console.log(`${signal} received, closing`);
  lobby.stop();
  server.close(() => undefined);
  await closeDb();
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
