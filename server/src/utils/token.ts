import jwt, { type SignOptions } from "jsonwebtoken";
import { ENV } from "../config/env.js";

export interface TokenPayload {
  player_id: string;
  username: string;
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, ENV.JWT_SECRET, { expiresIn: ENV.JWT_EXPIRES_IN as SignOptions["expiresIn"] });
}

/** Returns the payload, or null for a missing / invalid / expired token. */
export function verifyToken(token: string | undefined | null): TokenPayload | null {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, ENV.JWT_SECRET) as Partial<TokenPayload>;
    if (typeof decoded.player_id !== "string" || typeof decoded.username !== "string") return null;
    return { player_id: decoded.player_id, username: decoded.username };
  } catch {
    return null;
  }
}
