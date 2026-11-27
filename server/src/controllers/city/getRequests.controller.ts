import type { Request, Response } from "express";
import { activeRunOf, leaderboard } from "../../services/city.service.js";
import type { Save } from "../../types/world.types.js";
import type * as dto from "./dto/get.dto.js";

export async function getActiveRun(
  _req: Request,
  res: Response<dto.getActiveRun.response | dto.getActiveRun.error, { save: Save }>,
): Promise<void> {
  const run = await activeRunOf(res.locals.save.player_id);
  res.status(200).json({ message: run ? "Run in progress" : "No run", run, server_time: Date.now() / 1000 });
}

export async function getLeaderboard(_req: Request, res: Response<dto.getLeaderboard.response | dto.getLeaderboard.error>): Promise<void> {
  res.status(200).json({ message: "Leaderboard", leaderboard: await leaderboard(20) });
}
