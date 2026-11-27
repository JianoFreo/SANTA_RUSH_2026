import type { Request, Response } from "express";
import { addScreen, canAcceptScreen, removeScreen, screenCount } from "./villageStream.hub.js";

export function streamVillage(req: Request, res: Response): void {
  if (!canAcceptScreen()) {
    res.status(503).json({ message: "Too many screens connected to the village board" });
    return;
  }
  res.status(200);
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  addScreen(res);
  req.on("close", () => removeScreen(res));
}

export function getVillageStreamStats(_req: Request, res: Response): void {
  res.json({ message: "Village stream stats", screens: screenCount() });
}
