// Gameplay routes are only for players who hold one of the world's slots (not the
// queue). Loads the player's progress into res.locals.save.
//
// Requests from the same player are serialised: each one waits for the previous to
// finish before loading progress, so a pickup and an autosave can never read the same
// state and overwrite each other. (Single server instance, so an in-process lock is enough.)
import type { NextFunction, Request, Response } from "express";
import { lobby } from "../services/lobby/index.js";
import { loadSave } from "../services/progress.service.js";
import type { TokenPayload } from "../utils/token.js";

const tails = new Map<string, Promise<void>>();

function acquire(playerId: string): Promise<() => void> {
  const previous = tails.get(playerId) ?? Promise.resolve();
  let release!: () => void;
  const mine = new Promise<void>((resolve) => (release = resolve));
  const tail = previous.then(() => mine);
  tails.set(playerId, tail);
  return previous.then(() => () => {
    release();
    if (tails.get(playerId) === tail) tails.delete(playerId);
  });
}

export async function playingMiddleware(_req: Request, res: Response, next: NextFunction): Promise<void> {
  const player = res.locals.player as TokenPayload;
  if (!lobby.isPlaying(player.player_id)) {
    res.status(409).json({ message: "You are in the queue. Hang tight, a slot will open soon." });
    return;
  }
  const release = await acquire(player.player_id);
  let released = false;
  const done = () => {
    if (!released) {
      released = true;
      release();
    }
  };
  res.on("finish", done);
  res.on("close", done);
  try {
    const save = await loadSave(player.player_id);
    if (!save) {
      res.status(404).json({ message: "Player not found" });
      return;
    }
    res.locals.save = save;
    next();
  } catch (error) {
    done();
    next(error);
  }
}
