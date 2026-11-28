// A player's Santa: outfit and face colours, chosen on sign-up. Mirrors
// server/src/types/look.types.ts; keep the two in sync.

export interface SantaLook {
  /** Coat and sleeves. */
  coat: string;
  hat: string;
  pants: string;
  /** Fur trim: cuffs, hem, hat brim and pompom. */
  trim: string;
  /** Boots, belt and gloves. */
  boots: string;
  beard: string;
  skin: string;
  eyes: string;
}

export const LOOK_KEYS = ["coat", "hat", "pants", "trim", "boots", "beard", "skin", "eyes"] as const satisfies readonly (keyof SantaLook)[];

/** The classic Santa. */
export const DEFAULT_LOOK: SantaLook = {
  coat: "#9e1220",
  hat: "#9e1220",
  pants: "#9e1220",
  trim: "#f6f3ec",
  boots: "#1b1411",
  beard: "#f1eee8",
  skin: "#efbd98",
  eyes: "#4f7ca8",
};

const HEX = /^#[0-9a-f]{6}$/i;

/** Fills anything missing or malformed with the classic look. */
export function normalizeLook(raw: unknown): SantaLook {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out = { ...DEFAULT_LOOK };
  for (const k of LOOK_KEYS) {
    const v = src[k];
    if (typeof v === "string" && HEX.test(v)) out[k] = v.toLowerCase();
  }
  return out;
}
