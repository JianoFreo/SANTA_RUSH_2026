// Patience for a sleeping server. On Render's free tier the server naps after ~15 min
// with nobody playing; the first visitor then waits 30-60 s while it boots, during which
// requests time out or come back 502/503/504. Neon's free database also wakes on first
// use. Instead of failing at once, keep trying for a while and tell the player why.
import axios from "axios";

/** Give up after this long (ms) of the server not answering. */
export const WAKE_LIMIT_MS = 120_000;
const DELAYS = [1500, 2500, 4000, 6000, 8000, 10_000];

/**
 * True for errors a waking server produces: a gateway error (the request never reached the
 * game), or, for requests that are safe to repeat, no response at all or a timeout.
 */
export function isWakingError(error: unknown, safeToRepeat = true): boolean {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  if (status === 502 || status === 503 || status === 504) return true;
  return safeToRepeat && !error.response;
}

/**
 * Run `fn`, retrying while the server looks asleep. `onWait(elapsedMs)` is called before
 * each retry, so the UI can say "waking up the server..." with a timer. Pass
 * `safeToRepeat: false` for a request that may have gone through even without an answer
 * (a sign-up): it is then only retried on gateway errors.
 */
export async function untilAwake<T>(
  fn: () => Promise<T>,
  onWait?: (elapsedMs: number) => void,
  { safeToRepeat = true }: { safeToRepeat?: boolean } = {},
): Promise<T> {
  const started = Date.now();
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const elapsed = Date.now() - started;
      if (!isWakingError(error, safeToRepeat) || elapsed > WAKE_LIMIT_MS) throw error;
      onWait?.(elapsed);
      await new Promise((r) => setTimeout(r, DELAYS[Math.min(attempt, DELAYS.length - 1)]));
    }
  }
}
