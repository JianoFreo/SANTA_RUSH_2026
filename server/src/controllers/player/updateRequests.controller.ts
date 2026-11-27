import type { Request, Response } from "express";
import { store } from "../../config/store.js";
import { world } from "../../seed/world.seed.js";
import { cleanPlayerName } from "../../utils/validation.js";
import type { Save } from "../../types/world.types.js";
import type * as dto from "./dto/update.dto.js";

export function updateSave(
  req: Request<dto.updateSave.params, unknown, dto.updateSave.body>,
  res: Response<dto.updateSave.response | dto.updateSave.error, { save: Save }>,
): void {
  const save = res.locals.save;
  const { player_name, position } = req.body ?? {};

  if (player_name !== undefined) {
    const name = cleanPlayerName(player_name);
    if (!name) {
      res.status(400).json({ message: "player_name must be 1-24 letters, numbers or spaces" });
      return;
    }
    save.player_name = name;
  }

  if (position !== undefined) {
    const { x, z, heading } = position ?? {};
    const valid = [x, z, heading].every((n) => typeof n === "number" && Number.isFinite(n));
    if (!valid || Math.abs(x) > world.bounds || Math.abs(z) > world.bounds) {
      res.status(400).json({ message: "position needs finite x, z, heading inside the world bounds" });
      return;
    }
    save.position = { x, z, heading };
  }

  store.putSave(save);
  res.status(200).json({ message: "Save updated", save });
}
