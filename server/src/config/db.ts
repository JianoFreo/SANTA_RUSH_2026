// Database access, TechCare style: TABLES is the single source of truth for the
// schema and connectNeon() creates anything missing on boot.
//
//  - DATABASE_URL set -> Neon serverless (production, Render)
//  - not set           -> embedded PGlite (local dev, tests): real Postgres, no setup
//
// Everything goes through query(text, params). Always parameterise.
import { neon } from "@neondatabase/serverless";
import { ENV } from "./env.js";

type Row = Record<string, unknown>;
type Runner = (text: string, params?: unknown[]) => Promise<Row[]>;

let runner: Runner | null = null;
let closer: (() => Promise<void>) | null = null;

export const TABLES: Array<{ name: string; sql: string }> = [
  {
    name: "players",
    sql: `CREATE TABLE IF NOT EXISTS players (
      id SERIAL PRIMARY KEY,
      player_id TEXT UNIQUE NOT NULL,
      username TEXT NOT NULL,
      username_key TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
  },
  {
    // existing databases (created before passwords) get the column added in place
    name: "players.password_hash",
    sql: `ALTER TABLE players ADD COLUMN IF NOT EXISTS password_hash TEXT`,
  },
  {
    // each player's Santa outfit + face colours (null = the classic look)
    name: "players.look",
    sql: `ALTER TABLE players ADD COLUMN IF NOT EXISTS look JSONB`,
  },
  {
    name: "player_progress",
    sql: `CREATE TABLE IF NOT EXISTS player_progress (
      player_id TEXT PRIMARY KEY REFERENCES players(player_id) ON DELETE CASCADE,
      quests JSONB NOT NULL DEFAULT '{}'::jsonb,
      completions JSONB NOT NULL DEFAULT '{}'::jsonb,
      inventory JSONB NOT NULL DEFAULT '{}'::jsonb,
      collected_spawns JSONB NOT NULL DEFAULT '[]'::jsonb,
      gifts INTEGER NOT NULL DEFAULT 0 CHECK (gifts >= 0),
      position JSONB NOT NULL DEFAULT '{"x":0,"z":18,"heading":3.14159}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
  },
  {
    name: "city_runs",
    sql: `CREATE TABLE IF NOT EXISTS city_runs (
      id SERIAL PRIMARY KEY,
      run_id TEXT UNIQUE NOT NULL,
      player_id TEXT NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'active',
      gifts_taken INTEGER NOT NULL,
      delivered INTEGER NOT NULL DEFAULT 0,
      busted INTEGER NOT NULL DEFAULT 0,
      last_busted_at TIMESTAMPTZ,
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      ended_at TIMESTAMPTZ
    )`,
  },
  {
    name: "deliveries",
    sql: `CREATE TABLE IF NOT EXISTS deliveries (
      id SERIAL PRIMARY KEY,
      run_id TEXT NOT NULL REFERENCES city_runs(run_id) ON DELETE CASCADE,
      house_id TEXT NOT NULL,
      delivered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (run_id, house_id)
    )`,
  },
  {
    name: "board_entries",
    sql: `CREATE TABLE IF NOT EXISTS board_entries (
      id SERIAL PRIMARY KEY,
      player_id TEXT NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
      villager_name TEXT NOT NULL,
      toy TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
  },
  {
    name: "idx_city_runs_player",
    sql: `CREATE INDEX IF NOT EXISTS idx_city_runs_player ON city_runs (player_id)`,
  },
];

async function makeRunner(): Promise<{ run: Runner; close: () => Promise<void> }> {
  if (ENV.DATABASE_URL) {
    const sql = neon(ENV.DATABASE_URL);
    return {
      run: (text, params = []) => sql.query(text, params) as Promise<Row[]>,
      close: async () => undefined,
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const db = ENV.PGLITE_DIR ? new PGlite(ENV.PGLITE_DIR) : new PGlite();
  await db.waitReady;
  return {
    run: async (text, params = []) => (await db.query<Row>(text, params)).rows,
    close: () => db.close(),
  };
}

/** Connects and creates every table in TABLES that does not exist yet. */
export async function connectNeon(): Promise<void> {
  if (runner) return;
  const { run, close } = await makeRunner();
  runner = run;
  closer = close;
  for (const t of TABLES) await run(t.sql);
  console.log(`Database ready (${ENV.DATABASE_URL ? "Neon" : "embedded PGlite"})`);
}

export async function query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!runner) await connectNeon();
  return (await runner!(text, params)) as T[];
}

export async function closeDb(): Promise<void> {
  await closer?.();
  runner = null;
  closer = null;
}

/** Tests only: wipe every table. */
export async function truncateAll(): Promise<void> {
  await query("TRUNCATE deliveries, city_runs, board_entries, player_progress, players RESTART IDENTITY CASCADE");
}

/** Postgres unique-violation check (works for both drivers). */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "23505";
}
