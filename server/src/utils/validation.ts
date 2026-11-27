/** Trims and validates a display name. Returns null when invalid. */
export function cleanPlayerName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim().replace(/\s+/g, " ");
  return /^[\p{L}\p{N} .'-]{1,24}$/u.test(name) ? name : null;
}
