// Human-readable IDs in the TechCare style: PREFIX-YY-MMDD-NNNN, daily reset on the
// Manila calendar. The next number comes from the highest existing id for today;
// callers retry on a unique violation (two sign-ups in the same instant).
import { query } from "../config/db.js";

export function manilaDateParts(date = new Date()): { yy: string; mmdd: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return { yy: get("year"), mmdd: `${get("month")}${get("day")}` };
}

async function nextId(prefix: string, table: "players" | "city_runs", column: "player_id" | "run_id"): Promise<string> {
  const { yy, mmdd } = manilaDateParts();
  const stem = `${prefix}-${yy}-${mmdd}-`;
  const rows = await query<{ id: string }>(
    `SELECT ${column} AS id FROM ${table} WHERE ${column} LIKE $1 ORDER BY ${column} DESC LIMIT 1`,
    [`${stem}%`],
  );
  const last = rows[0] ? Number(rows[0].id.slice(stem.length)) : 0;
  return `${stem}${String(last + 1).padStart(4, "0")}`;
}

/** Player: P-YY-MMDD-NNNN */
export const generatePlayerId = () => nextId("P", "players", "player_id");
/** City run: RUN-YY-MMDD-NNNN */
export const generateRunId = () => nextId("RUN", "city_runs", "run_id");
