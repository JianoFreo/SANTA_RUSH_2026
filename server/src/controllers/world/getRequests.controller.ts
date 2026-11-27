import type { Request, Response } from "express";
import { store } from "../../config/store.js";
import { world } from "../../seed/world.seed.js";
import type * as dto from "./dto/get.dto.js";

export function getWorld(_req: Request, res: Response<dto.getWorld.response | dto.getWorld.error>): void {
  res.status(200).json({ message: "World loaded", world });
}

export function getVillager(
  req: Request<dto.getVillager.params>,
  res: Response<dto.getVillager.response | dto.getVillager.error>,
): void {
  const villager = world.villagers.find((v) => v.villager_id === req.params.villager_id);
  if (!villager) {
    res.status(404).json({ message: "Villager not found" });
    return;
  }
  res.status(200).json({ message: "Villager loaded", villager });
}

export function getBoard(_req: Request, res: Response<dto.getBoard.response | dto.getBoard.error>): void {
  res.status(200).json({ message: "Workshop board loaded", board: store.getBoard() });
}
