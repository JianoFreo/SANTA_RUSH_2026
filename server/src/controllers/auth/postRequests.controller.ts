import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { isUniqueViolation, query } from "../../config/db.js";
import { loadSave } from "../../services/progress.service.js";
import { lobby } from "../../services/lobby/index.js";
import { normalizeLook } from "../../types/look.types.js";
import type { TokenPayload } from "../../utils/token.js";
import { generatePlayerId } from "../../utils/generateId.js";
import { signToken } from "../../utils/token.js";
import { cleanPassword, cleanUsername, usernameKey } from "../../utils/validation.js";
import type * as dto from "./dto/post.dto.js";

const SALT_ROUNDS = 10;

// ------------------------------------------------------------ login throttle
// At most 8 failed attempts per username per 10 minutes (single instance: in memory).
const FAIL_LIMIT = 8;
const FAIL_WINDOW_MS = 10 * 60 * 1000;
const failures = new Map<string, number[]>();

function recentFailures(key: string): number[] {
  const now = Date.now();
  const list = (failures.get(key) ?? []).filter((t) => now - t < FAIL_WINDOW_MS);
  failures.set(key, list);
  return list;
}

/** Tests only. */
export function resetLoginThrottle(): void {
  failures.clear();
}

/** Sign up with a unique username and a password. Returns the token the client keeps. */
export async function signUp(
  req: Request<unknown, unknown, dto.signUp.body>,
  res: Response<dto.signUp.response | dto.signUp.error>,
): Promise<void> {
  const username = cleanUsername(req.body?.username);
  if (!username) {
    res.status(400).json({ message: "Usernames are 3-16 letters, numbers or underscores" });
    return;
  }
  const password = cleanPassword(req.body?.password);
  if (!password) {
    res.status(400).json({ message: "Passwords need at least 6 characters (72 at most)" });
    return;
  }

  const taken = await query("SELECT 1 FROM players WHERE username_key = $1", [usernameKey(username)]);
  if (taken.length) {
    res.status(409).json({ message: `"${username}" is taken. Try another name.` });
    return;
  }

  const look = normalizeLook(req.body?.look);
  const hash = await bcrypt.hash(password, SALT_ROUNDS);
  // the id generator can collide with a sign-up in the same instant: retry a few times
  for (let attempt = 0; attempt < 4; attempt++) {
    const playerId = await generatePlayerId();
    try {
      await query("INSERT INTO players (player_id, username, username_key, password_hash, look) VALUES ($1, $2, $3, $4, $5::jsonb)", [
        playerId,
        username,
        usernameKey(username),
        hash,
        JSON.stringify(look),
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

/** Log in with username + password (any device). */
export async function login(
  req: Request<unknown, unknown, dto.login.body>,
  res: Response<dto.login.response | dto.login.error>,
): Promise<void> {
  const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!username || !password) {
    res.status(400).json({ message: "Enter your username and password" });
    return;
  }
  const key = usernameKey(username);
  if (recentFailures(key).length >= FAIL_LIMIT) {
    res.status(429).json({ message: "Too many tries. Wait a few minutes and try again." });
    return;
  }

  const rows = await query<{ player_id: string; username: string; password_hash: string | null }>(
    "SELECT player_id, username, password_hash FROM players WHERE username_key = $1",
    [key],
  );
  const player = rows[0];
  // same message whether the name or the password is wrong (no username probing)
  const ok = player?.password_hash ? await bcrypt.compare(password, player.password_hash) : false;
  if (!player || !ok) {
    recentFailures(key).push(Date.now());
    res.status(401).json({ message: "Wrong username or password" });
    return;
  }

  failures.delete(key);
  await query("UPDATE players SET last_seen_at = NOW() WHERE player_id = $1", [player.player_id]);
  const save = await loadSave(player.player_id);
  res.status(200).json({ message: "Welcome back", token: signToken({ player_id: player.player_id, username: player.username }), save: save! });
}

/** Re-dress your Santa. Other players see the new look on their next snapshot. */
export async function updateLook(
  req: Request<unknown, unknown, dto.updateLook.body>,
  res: Response<dto.updateLook.response | dto.updateLook.error, { player: TokenPayload }>,
): Promise<void> {
  if (!req.body?.look || typeof req.body.look !== "object") {
    res.status(400).json({ message: "look needs the outfit colours" });
    return;
  }
  const look = normalizeLook(req.body.look);
  const playerId = res.locals.player.player_id;
  await query("UPDATE players SET look = $2::jsonb WHERE player_id = $1", [playerId, JSON.stringify(look)]);
  lobby.setLook(playerId, look);
  const save = await loadSave(playerId);
  if (!save) {
    res.status(404).json({ message: "Player not found. Please sign up again." });
    return;
  }
  res.status(200).json({ message: "Looking sharp", save });
}
