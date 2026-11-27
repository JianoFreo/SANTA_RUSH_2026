// Human-readable IDs in the TechCare style: PREFIX-YY-MMDD-NNNN, daily reset,
// Manila calendar day. There is no DB, so the "max existing" scan is over the
// in-memory store. Node is single threaded, so no advisory lock is needed.
import { randomUUID } from "node:crypto";
import { store } from "../config/store.js";

function manilaDateParts(date = new Date()): { yy: string; mmdd: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return { yy: get("year"), mmdd: `${get("month")}${get("day")}` };
}

export function generateSaveId(date = new Date()): string {
  const { yy, mmdd } = manilaDateParts(date);
  const prefix = `SAVE-${yy}-${mmdd}-`;
  let max = 0;
  for (const id of store.allSaveIds()) {
    if (!id.startsWith(prefix)) continue;
    const n = Number(id.slice(prefix.length));
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(4, "0")}`;
}

export function generateBoardEntryId(): string {
  return `BRD-${randomUUID()}`;
}
