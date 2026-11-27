import type { Request, Response } from "express";
import { isUniqueViolation, query } from "../../config/db.js";
import { loadSave } from "../../services/progress.service.js";
import { generatePlayerId } from "../../utils/generateId.js";
import { signToken } from "../../utils/token.js";
import { cleanUsername, usernameKey } from "../../utils/validation.js";
import type * as dto from "./dto/post.dto.js";

/** Sign up with just a unique username. Returns the token the client keeps. */
export async function signUp(
  req: Request<unknown, unknown, dto.signUp.body>,
  res: Response<dto.signUp.response | dto.signUp.error>,
): Promise<void> {
  const username = cleanUsername(req.body?.username);
  if (!username) {
    res.status(400).json({ message: "Usernames are 3-16 letters, numbers or underscores" });
    return;
  }

  const taken = await query("SELECT 1 FROM players WHERE username_key = $1", [usernameKey(username)]);
  if (taken.length) {
    res.status(409).json({ message: `"${username}" is taken. Try another name.` });
    return;
  }

  // the id generator can collide with a sign-up in the same instant: retry a few times
  for (let attempt = 0; attempt < 4; attempt++) {
    const playerId = await generatePlayerId();
    try {
      await query("INSERT INTO players (player_id, username, username_key) VALUES ($1, $2, $3)", [
        playerId,
        username,
        usernameKey(username),
      ]);
      await query("INSERT INTO player_progress (player_id) VALUES ($1)", [playerId]);
      const save = await loadSave(playerId);
      res.status(201).json({ message: "Welcome to Evergleam Village", token: signToken({ player_id: playerId, username }), save: save! });
      return;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const again = await query("SELECT 1 FROM players WHERE username_key = $1", [usernameKey(username)]);
      if (again.length) {
        res.status(409).json({ message: `"${username}" is taken. Try another name.` });
        return;
      }
    }
  }
  res.status(503).json({ message: "Busy signing people up, try again in a moment" });
}
