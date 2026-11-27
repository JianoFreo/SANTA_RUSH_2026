// Loads the save named by :save_id into res.locals.save, like TechCare's
// patientMiddleware sets res.locals.patientId. The save id is the player's key;
// there is no login in the game.
import type { NextFunction, Request, Response } from "express";
import { store } from "../config/store.js";

const SAVE_ID = /^SAVE-\d{2}-\d{4}-\d{4}$/;

export function saveMiddleware(req: Request, res: Response, next: NextFunction): void {
  const saveId = String(req.params.save_id ?? "");
  if (!SAVE_ID.test(saveId)) {
    res.status(400).json({ message: "Invalid save id" });
    return;
  }
  const save = store.getSave(saveId);
  if (!save) {
    res.status(404).json({ message: "Save not found" });
    return;
  }
  res.locals.save = save;
  next();
}
