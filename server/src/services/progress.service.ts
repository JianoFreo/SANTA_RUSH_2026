// Reading and writing a player's progress (players + player_progress + run totals).
import { query } from "../config/db.js";
import { normalizeLook } from "../types/look.types.js";
import type { BoardEntry, Save } from "../types/world.types.js";

interface ProgressRow {
  player_id: string;
  username: string;
  quests: Save["quests"];
  completions: Save["completions"];
  inventory: Save["inventory"];
  collected_spawns: string[];
  gifts: number;
  position: Save["position"];
  look: unknown;
  total_delivered: string | number | null;
  best_run: string | number | null;
}

export async function loadSave(playerId: string): Promise<Save | null> {
  const rows = await query<ProgressRow>(
    `SELECT p.player_id, p.username, g.quests, g.completions, g.inventory, g.collected_spawns, g.gifts, g.position, p.look,
            COALESCE(SUM(r.delivered), 0) AS total_delivered, COALESCE(MAX(r.delivered), 0) AS best_run
       FROM players p
       JOIN player_progress g ON g.player_id = p.player_id
       LEFT JOIN city_runs r ON r.player_id = p.player_id
      WHERE p.player_id = $1
      GROUP BY p.player_id, p.username, p.look, g.player_id`,
    [playerId],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    player_id: r.player_id,
    username: r.username,
    quests: r.quests ?? {},
    completions: r.completions ?? {},
    inventory: r.inventory ?? {},
    collected_spawns: r.collected_spawns ?? [],
    gifts: Number(r.gifts),
    position: r.position,
    look: normalizeLook(r.look),
    total_delivered: Number(r.total_delivered ?? 0),
    best_run: Number(r.best_run ?? 0),
  };
}

/** Writes the mutable parts of a save back (single statement). */
export async function storeSave(save: Save): Promise<void> {
  await query(
    `UPDATE player_progress
        SET quests = $2::jsonb, completions = $3::jsonb, inventory = $4::jsonb,
            collected_spawns = $5::jsonb, gifts = $6, position = $7::jsonb, updated_at = NOW()
      WHERE player_id = $1`,
    [
      save.player_id,
      JSON.stringify(save.quests),
      JSON.stringify(save.completions),
      JSON.stringify(save.inventory),
      JSON.stringify(save.collected_spawns),
      save.gifts,
      JSON.stringify(save.position),
    ],
  );
}

export async function touchPlayer(playerId: string): Promise<void> {
  await query("UPDATE players SET last_seen_at = NOW() WHERE player_id = $1", [playerId]);
}

export async function recentBoard(limit = 20): Promise<BoardEntry[]> {
  const rows = await query<{ id: number; username: string; villager_name: string; toy: string; created_at: string | Date }>(
    `SELECT b.id, p.username, b.villager_name, b.toy, b.created_at
       FROM board_entries b JOIN players p ON p.player_id = b.player_id
      ORDER BY b.id DESC LIMIT $1`,
    [limit],
  );
  return rows.map((r) => ({
    entry_id: `BRD-${r.id}`,
    player_name: r.username,
    villager_name: r.villager_name,
    toy: r.toy,
    at: new Date(r.created_at).toISOString(),
  }));
}
