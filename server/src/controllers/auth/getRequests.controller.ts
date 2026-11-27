import type { Request, Response } from "express";
import { query } from "../../config/db.js";
import { loadSave } from "../../services/progress.service.js";
import type { TokenPayload } from "../../utils/token.js";
import { cleanUsername, usernameKey } from "../../utils/validation.js";
import type * as dto from "./dto/get.dto.js";

export async function getMe(_req: Request, res: Response<dto.getMe.response | dto.getMe.error, { player: TokenPayload }>): Promise<void> {
  const save = await loadSave(res.locals.player.player_id);
  if (!save) {
    res.status(404).json({ message: "Player not found. Please sign up again." });
    return;
  }
  res.status(200).json({ message: "Signed in", save });
}

export async function checkUsername(
  req: Request<dto.checkUsername.params>,
  res: Response<dto.checkUsername.response | dto.checkUsername.error>,
): Promise<void> {
  const name = cleanUsername(req.params.username);
  if (!name) {
    res.status(200).json({ message: "Invalid username", available: false });
    return;
  }
  const rows = await query("SELECT 1 FROM players WHERE username_key = $1", [usernameKey(name)]);
  res.status(200).json({ message: rows.length ? "Taken" : "Available", available: rows.length === 0 });
}
