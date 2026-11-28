import type { Save } from "../../../types/world.types.js";

export interface ErrorBody {
  message: string;
}

export namespace signUp {
  export type body = { username?: string; password?: string; look?: unknown };
  export type response = { message: string; token: string; save: Save };
  export type error = ErrorBody;
}

export namespace updateLook {
  export type body = { look?: unknown };
  export type response = { message: string; save: Save };
  export type error = ErrorBody;
}

export namespace login {
  export type body = { username?: string; password?: string };
  export type response = { message: string; token: string; save: Save };
  export type error = ErrorBody;
}
