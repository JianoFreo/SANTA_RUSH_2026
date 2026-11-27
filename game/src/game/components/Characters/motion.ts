import { useMemo, useRef } from "react";
import { MeshStandardMaterial } from "three";

/** What a character is doing this frame. Written by the controller, read by the model's limbs. */
export interface Motion {
  speed: number;
  working: boolean;
  talking: boolean;
  airborne: boolean;
}

export function useMotion() {
  return useRef<Motion>({ speed: 0, working: false, talking: false, airborne: false });
}

export type MotionRef = ReturnType<typeof useMotion>;

/** Flat-shaded toy-like materials, memoised per colour. */
export function useMat(color: string, opts: { emissive?: string; emissiveIntensity?: number; roughness?: number } = {}) {
  return useMemo(
    () =>
      new MeshStandardMaterial({
        color,
        roughness: opts.roughness ?? 0.7,
        emissive: opts.emissive ?? "#000000",
        emissiveIntensity: opts.emissiveIntensity ?? 0,
      }),
    [color, opts.emissive, opts.emissiveIntensity, opts.roughness],
  );
}

export const SKIN = "#f1c7a0";
export const SNOW_WHITE = "#f7f9fc";
export const BOOT = "#2b1d14";
export const GOLD = "#e8b84a";
