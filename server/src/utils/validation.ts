/** Usernames: 3-16 letters, numbers or underscores. Unique ignoring case. */
export const USERNAME_RULE = /^[A-Za-z0-9_]{3,16}$/;

export function cleanUsername(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim();
  return USERNAME_RULE.test(name) ? name : null;
}

export const usernameKey = (name: string) => name.toLowerCase();

/** Passwords: 6-72 characters (bcrypt only reads the first 72 bytes). */
export function cleanPassword(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  return raw.length >= 6 && Buffer.byteLength(raw, "utf8") <= 72 ? raw : null;
}

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

export function isPoint(p: unknown): p is { x: number; y: number; z: number } {
  const o = p as { x?: unknown; y?: unknown; z?: unknown } | null;
  return !!o && finite(o.x) && finite(o.y) && finite(o.z);
}

export { finite };
