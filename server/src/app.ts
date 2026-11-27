import express from "express";
import cors from "cors";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { ENV } from "./config/env.js";
import authRouter from "./routes/auth.route.js";
import worldRouter from "./routes/world.route.js";
import playerRouter from "./routes/player.route.js";
import cityRouter from "./routes/city.route.js";
import { apiNotFound, errorHandler } from "./middlewares/error.middleware.js";

export function createApp() {
  const app = express();

  app.use(cors({ origin: ENV.CORS_ORIGIN }));
  app.use(express.json({ limit: "16kb" }));

  app.get("/api/ping", (_req, res) => {
    res.json({ message: "pong" });
  });
  app.use("/api/auth", authRouter);
  app.use("/api/world", worldRouter);
  app.use("/api/player", playerRouter);
  app.use("/api/city", cityRouter);
  app.use("/api", apiNotFound);

  // Monolith mode: serve the built game, SPA fallback for GET only.
  const here = path.dirname(fileURLToPath(import.meta.url));
  const dist = path.resolve(here, "../../game/dist");
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/.*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
  }

  app.use(errorHandler);
  return app;
}
