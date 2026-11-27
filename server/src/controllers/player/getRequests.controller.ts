import type { Request, Response } from "express";
import type { Save } from "../../types/world.types.js";
import type * as dto from "./dto/get.dto.js";

export function getProgress(_req: Request, res: Response<dto.getProgress.response | dto.getProgress.error, { save: Save }>): void {
  res.status(200).json({ message: "Progress loaded", save: res.locals.save });
}
