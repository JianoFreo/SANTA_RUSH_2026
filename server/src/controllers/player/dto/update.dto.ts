import type { Save } from "../../../types/world.types.js";

export interface ErrorBody {
  message: string;
}

export namespace updatePosition {
  export type body = { position?: { x: number; z: number; heading: number } };
  export type response = { message: string; save: Save };
  export type error = ErrorBody;
}
