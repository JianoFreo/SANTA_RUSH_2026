import { query } from "../config/db.js";
import type { CityRun, LeaderboardRow } from "../types/world.types.js";

interface RunRow {
  run_id: string;
  player_id: string;
  status: CityRun["status"];
  gifts_taken: number;
  delivered: number;
  busted: number;
  started_at: string | Date;
  ended_at: string | Date | null;
}

export async function loadRun(runId: string): Promise<CityRun | null> {
  const rows = await query<RunRow>("SELECT * FROM city_runs WHERE run_id = $1", [runId]);
  const r = rows[0];
  if (!r) return null;
  const houses = await query<{ house_id: string }>("SELECT house_id FROM deliveries WHERE run_id = $1 ORDER BY id", [runId]);
  return {
    run_id: r.run_id,
    player_id: r.player_id,
    status: r.status,
    gifts_taken: Number(r.gifts_taken),
    delivered: Number(r.delivered),
    busted: Number(r.busted),
    delivered_houses: houses.map((h) => h.house_id),
    started_at: new Date(r.started_at).toISOString(),
    ended_at: r.ended_at ? new Date(r.ended_at).toISOString() : null,
  };
}

export async function activeRunOf(playerId: string): Promise<CityRun | null> {
  const rows = await query<{ run_id: string }>(
    "SELECT run_id FROM city_runs WHERE player_id = $1 AND status = 'active' ORDER BY id DESC LIMIT 1",
    [playerId],
  );
  return rows[0] ? loadRun(rows[0].run_id) : null;
}

export async function leaderboard(limit = 20): Promise<LeaderboardRow[]> {
  const rows = await query<{ username: string; total: string | number; best: string | number; runs: string | number }>(
    `SELECT p.username, COALESCE(SUM(r.delivered), 0) AS total, COALESCE(MAX(r.delivered), 0) AS best, COUNT(r.id) AS runs
       FROM players p JOIN city_runs r ON r.player_id = p.player_id AND r.status <> 'active'
      GROUP BY p.player_id, p.username
     HAVING COALESCE(SUM(r.delivered), 0) > 0
      ORDER BY total DESC, best DESC, MIN(r.started_at) ASC
      LIMIT $1`,
    [limit],
  );
  return rows.map((r, i) => ({
    rank: i + 1,
    username: r.username,
    total_delivered: Number(r.total),
    best_run: Number(r.best),
    runs: Number(r.runs),
  }));
}
