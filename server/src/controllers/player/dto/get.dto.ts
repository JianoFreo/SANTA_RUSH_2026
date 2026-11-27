import type { Save } from "../../../types/world.types.js";

export interface ErrorBody {
  message: string;
}

export namespace getProgress {
  export type response = { message: string; save: Save };
  export type error = ErrorBody;
}
