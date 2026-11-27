import type { BoardEntry, Villager, World } from "../../../types/world.types.js";

export interface ErrorBody {
  message: string;
}

export namespace getWorld {
  export type response = { message: string; world: World };
  export type error = ErrorBody;
}

export namespace getVillager {
  export type params = { villager_id: string };
  export type response = { message: string; villager: Villager };
  export type error = ErrorBody;
}

export namespace getBoard {
  export type response = { message: string; board: BoardEntry[] };
  export type error = ErrorBody;
}

export namespace getLobby {
  export type response = { message: string; playing: string[]; queued: number; max: number };
  export type error = ErrorBody;
}
