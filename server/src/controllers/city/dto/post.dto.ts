import type { CityRun, LeaderboardRow, Save } from "../../../types/world.types.js";

export interface ErrorBody {
  message: string;
}

export namespace startRun {
  export type response = { message: string; run: CityRun; save: Save; server_time: number };
  export type error = ErrorBody;
}

export namespace deliver {
  export type params = { run_id: string };
  /** Where the sleigh was when the gift went down the chimney. */
  export type body = { house_id: string; x: number; y: number; z: number };
  export type response = { message: string; result: "delivered" | "busted"; run: CityRun };
  export type error = ErrorBody;
}

export namespace reportBusted {
  export type params = { run_id: string };
  export type body = { tower_id?: string };
  export type response = { message: string; run: CityRun };
  export type error = ErrorBody;
}

export namespace endRun {
  export type params = { run_id: string };
  export type response = { message: string; run: CityRun; save: Save; leaderboard: LeaderboardRow[]; returned: number };
  export type error = ErrorBody;
}
