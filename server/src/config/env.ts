import dotenv from "dotenv";

dotenv.config({
  path: process.env.NODE_ENV === "test" ? ".env.test" : ".env",
  quiet: true,
});

const isTest = process.env.NODE_ENV === "test";

export const ENV = {
  PORT: Number(process.env.PORT ?? 5000),
  NODE_ENV: process.env.NODE_ENV ?? "development",
  IS_PRODUCTION: process.env.NODE_ENV === "production",
  CORS_ORIGIN: (process.env.CORS_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  /** Neon connection string. Empty = embedded PGlite (local dev and tests). */
  DATABASE_URL: isTest ? "" : (process.env.DATABASE_URL ?? ""),
  /** Where PGlite keeps its files in dev. Tests use an in-memory database. */
  PGLITE_DIR: isTest ? "" : (process.env.PGLITE_DIR ?? "data/pglite"),
  JWT_SECRET: process.env.JWT_SECRET ?? (isTest ? "test-secret" : "dev-only-secret-change-me"),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN ?? "90d",
  /** Max players in the world at once (Render free tier). */
  MAX_PLAYERS: Number(process.env.MAX_PLAYERS ?? 5),
  /** Idle players are moved out after this long without input (ms). */
  IDLE_KICK_MS: Number(process.env.IDLE_KICK_MS ?? 180_000),
  /** Grace period for a dropped connection before the slot is freed (ms). */
  RECONNECT_GRACE_MS: Number(process.env.RECONNECT_GRACE_MS ?? 10_000),
};

if (ENV.IS_PRODUCTION && (!ENV.DATABASE_URL || ENV.JWT_SECRET === "dev-only-secret-change-me")) {
  throw new Error("Production needs DATABASE_URL and JWT_SECRET");
}
