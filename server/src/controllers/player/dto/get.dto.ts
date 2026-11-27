import type { Save } from "../../../types/world.types.js";

export interface ErrorBody {
  message: string;
}

export namespace getSave {
  export type params = { save_id: string };
  export type response = { message: string; save: Save };
  export type error = ErrorBody;
}
