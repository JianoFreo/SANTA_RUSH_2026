import type { Save } from "../../../types/world.types.js";

export interface ErrorBody {
  message: string;
}

export namespace getMe {
  export type response = { message: string; save: Save };
  export type error = ErrorBody;
}

export namespace checkUsername {
  export type params = { username: string };
  export type response = { message: string; available: boolean };
  export type error = ErrorBody;
}
