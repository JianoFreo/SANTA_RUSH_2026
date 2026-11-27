import { useRef } from "react";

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
