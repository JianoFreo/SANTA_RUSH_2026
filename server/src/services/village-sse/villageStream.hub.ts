// Village board stream hub. Same contract as TechCare's queue-sse hub:
// the stream carries a SIGNAL, never data. Clients refetch GET /api/world/board
// on open and on every "village-changed" event.
import type { Response } from "express";

const MAX_SCREENS = 100;
const PING_MS = 25_000;
const DEBOUNCE_MS = 150;

const screens = new Set<Response>();
let debounceTimer: NodeJS.Timeout | null = null;
let pingTimer: NodeJS.Timeout | null = null;

function write(res: Response, chunk: string): void {
  try {
    res.write(chunk);
  } catch {
    screens.delete(res);
  }
}

function ensurePing(): void {
  if (pingTimer || screens.size === 0) return;
  pingTimer = setInterval(() => {
    for (const res of screens) write(res, `event: ping\ndata: ${Date.now()}\n\n`);
  }, PING_MS);
  pingTimer.unref?.();
}

function stopPingIfIdle(): void {
  if (screens.size === 0 && pingTimer) {
    clearInterval(pingTimer);
    pingTimer = null;
  }
}

export function canAcceptScreen(): boolean {
  return screens.size < MAX_SCREENS;
}

export function addScreen(res: Response): void {
  screens.add(res);
  write(res, `retry: 3000\nevent: ready\ndata: ${Date.now()}\n\n`);
  ensurePing();
}

export function removeScreen(res: Response): void {
  screens.delete(res);
  stopPingIfIdle();
}

export function screenCount(): number {
  return screens.size;
}

/** Call after a successful write that changes the board. Debounced per burst. */
export function publishVillageChange(): void {
  if (debounceTimer) return;
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    for (const res of screens) write(res, `event: village-changed\ndata: ${Date.now()}\n\n`);
  }, DEBOUNCE_MS);
}

/** Runs on SIGTERM/SIGINT so server.close() does not hang on open streams. */
export function closeAllVillageStreams(): void {
  for (const res of screens) {
    try {
      res.end();
    } catch {
      /* already closed */
    }
  }
  screens.clear();
  stopPingIfIdle();
}
