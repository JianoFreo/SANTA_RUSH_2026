import { createApp } from "./app.js";
import { ENV } from "./config/env.js";
import { flushStore, loadStore } from "./config/store.js";
import { closeAllVillageStreams } from "./services/village-sse/index.js";

loadStore();

const server = createApp().listen(ENV.PORT, () => {
  console.log(`Santa Rush server on http://localhost:${ENV.PORT} (${ENV.NODE_ENV})`);
});

function shutdown(signal: string) {
  console.log(`${signal} received, saving and closing`);
  flushStore();
  closeAllVillageStreams();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
