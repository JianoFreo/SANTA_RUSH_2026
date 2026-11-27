import type { Save } from "../../../types/world.types.js";

export interface ErrorBody {
  message: string;
}

export namespace updateSave {
  export type params = { save_id: string };
  /** Partial: omitted fields are left unchanged. */
  export type body = {
    player_name?: string;
    position?: { x: number; z: number; heading: number };
  };
  export type response = { message: string; save: Save };
  export type error = ErrorBody;
}
