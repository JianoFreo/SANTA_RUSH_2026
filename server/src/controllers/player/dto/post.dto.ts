import type { BoardEntry, Save } from "../../../types/world.types.js";

export interface ErrorBody {
  message: string;
}

export namespace collectItem {
  export type params = { spawn_id: string };
  /** Where the player stood when they picked it up (proximity check). */
  export type body = { x: number; z: number };
  export type response = { message: string; save: Save; item_id: string };
  export type error = ErrorBody;
}

export namespace acceptQuest {
  export type params = { quest_id: string };
  export type response = { message: string; save: Save };
  export type error = ErrorBody;
}

export namespace turnInQuest {
  export type params = { quest_id: string };
  export type response = { message: string; save: Save; entry: BoardEntry };
  export type error = ErrorBody;
}
