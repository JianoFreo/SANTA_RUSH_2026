import type { CityRun, LeaderboardRow } from "../../../types/world.types.js";

export interface ErrorBody {
  message: string;
}

export namespace getActiveRun {
  export type response = { message: string; run: CityRun | null; server_time: number };
  export type error = ErrorBody;
}

export namespace getLeaderboard {
  export type response = { message: string; leaderboard: LeaderboardRow[] };
  export type error = ErrorBody;
}
