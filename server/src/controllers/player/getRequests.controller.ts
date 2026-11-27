import type { Request, Response } from "express";
import type { Save } from "../../types/world.types.js";
import type * as dto from "./dto/get.dto.js";

export function getSave(
  _req: Request<dto.getSave.params>,
  res: Response<dto.getSave.response | dto.getSave.error, { save: Save }>,
): void {
  res.status(200).json({ message: "Save loaded", save: res.locals.save });
}
