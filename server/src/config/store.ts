// Persistence layer. Plays the role of config/db.ts in TechCare: one module owns
// the storage and everything else goes through it. Saves live in a Map and are
// flushed to a JSON file (debounced), so progress survives a restart without a
// database. Swap this module for Postgres later without touching controllers.
import fs from "node:fs";
import path from "node:path";
import { ENV } from "./env.js";
import type { BoardEntry, Save } from "../types/world.types.js";

const saves = new Map<string, Save>();
const board: BoardEntry[] = [];
const BOARD_LIMIT = 30;

let flushTimer: NodeJS.Timeout | null = null;

function filePath(): string | null {
  return ENV.SAVE_FILE ? path.resolve(process.cwd(), ENV.SAVE_FILE) : null;
}

export function loadStore(): void {
  const file = filePath();
  if (!file || !fs.existsSync(file)) return;
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as { saves?: Save[]; board?: BoardEntry[] };
    for (const save of raw.saves ?? []) saves.set(save.save_id, save);
    board.push(...(raw.board ?? []).slice(0, BOARD_LIMIT));
    console.log(`Loaded ${saves.size} save(s) from ${ENV.SAVE_FILE}`);
  } catch (error) {
    console.error("Could not read save file, starting empty:", error);
  }
}

function scheduleFlush(): void {
  const file = filePath();
  if (!file) return;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => flushStore(), 500);
}

export function flushStore(): void {
  const file = filePath();
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = null;
  if (!file) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ saves: [...saves.values()], board }, null, 2));
  fs.renameSync(tmp, file);
}

export const store = {
  allSaveIds(): string[] {
    return [...saves.keys()];
  },
  getSave(saveId: string): Save | undefined {
    return saves.get(saveId);
  },
  putSave(save: Save): Save {
    save.updated_at = new Date().toISOString();
    saves.set(save.save_id, save);
    scheduleFlush();
    return save;
  },
  getBoard(): BoardEntry[] {
    return board;
  },
  addBoardEntry(entry: BoardEntry): void {
    board.unshift(entry);
    board.length = Math.min(board.length, BOARD_LIMIT);
    scheduleFlush();
  },
  /** Tests only. */
  reset(): void {
    saves.clear();
    board.length = 0;
  },
};
