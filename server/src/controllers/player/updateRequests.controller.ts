import type { Request, Response } from "express";
import { world } from "../../seed/world.seed.js";
import { storeSave } from "../../services/progress.service.js";
import type { Save } from "../../types/world.types.js";
import type * as dto from "./dto/update.dto.js";

/** Remembers where the player stands in the village, for their next visit. */
export async function updatePosition(
  req: Request<unknown, unknown, dto.updatePosition.body>,
  res: Response<dto.updatePosition.response | dto.updatePosition.error, { save: Save }>,
): Promise<void> {
  const save = res.locals.save;
  const { x, z, heading } = req.body?.position ?? {};
  const valid = [x, z, heading].every((n) => typeof n === "number" && Number.isFinite(n));
  if (!valid || x! < -world.bounds || x! > world.bounds_east || Math.abs(z!) > world.bounds) {
    res.status(400).json({ message: "position needs finite x, z, heading inside the world bounds" });
    return;
  }
  save.position = { x: x!, z: z!, heading: heading! };
  await storeSave(save);
  res.status(200).json({ message: "Position saved", save });
}
