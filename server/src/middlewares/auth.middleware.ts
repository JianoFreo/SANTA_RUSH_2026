// Bearer JWT -> res.locals.player, like TechCare's authMiddleware.
import type { NextFunction, Request, Response } from "express";
import { verifyToken } from "../utils/token.js";

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  const claims = verifyToken(token);
  if (!claims) {
    res.status(401).json({ message: "Sign up to play" });
    return;
  }
  res.locals.player = claims;
  next();
}
