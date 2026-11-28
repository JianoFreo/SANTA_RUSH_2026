import { api } from "../lib/axios";
import type { Save } from "../interface/Save";
import type { SantaLook } from "../interface/Look";
import type { BoardEntry, CityRun, LeaderboardRow, World } from "../interface/World";

type SaveResponse = { message: string; save: Save };

export const gameApi = {
  // world (public)
  getWorld: () => api.get<{ world: World }>("/api/world").then((r) => r.data.world),
  getBoard: () => api.get<{ board: BoardEntry[] }>("/api/world/board").then((r) => r.data.board),
  getLobby: () => api.get<{ playing: string[]; queued: number; max: number }>("/api/world/lobby").then((r) => r.data),
  getLeaderboard: () => api.get<{ leaderboard: LeaderboardRow[] }>("/api/city/leaderboard").then((r) => r.data.leaderboard),

  // account
  signUp: (username: string, password: string, look: SantaLook) =>
    api.post<{ token: string; save: Save }>("/api/auth/sign-up", { username, password, look }).then((r) => r.data),
  updateLook: (look: SantaLook) => api.patch<SaveResponse>("/api/auth/look", { look }).then((r) => r.data.save),
  login: (username: string, password: string) =>
    api.post<{ token: string; save: Save }>("/api/auth/login", { username, password }).then((r) => r.data),
  me: () => api.get<SaveResponse>("/api/auth/me").then((r) => r.data.save),
  usernameAvailable: (username: string) =>
    api.get<{ available: boolean }>(`/api/auth/username/${encodeURIComponent(username)}`).then((r) => r.data.available),

  // gameplay (needs a slot in the world)
  progress: () => api.get<SaveResponse>("/api/player/progress").then((r) => r.data.save),
  updatePosition: (position: Save["position"]) => api.patch<SaveResponse>("/api/player/position", { position }).then((r) => r.data.save),
  collect: (spawnId: string, x: number, z: number) => api.post<SaveResponse>(`/api/player/collect/${spawnId}`, { x, z }).then((r) => r.data),
  accept: (questId: string) => api.post<SaveResponse>(`/api/player/quests/${questId}/accept`).then((r) => r.data),
  turnIn: (questId: string) => api.post<SaveResponse>(`/api/player/quests/${questId}/turn-in`).then((r) => r.data),

  // city
  startRun: () => api.post<{ run: CityRun; save: Save; server_time: number }>("/api/city/runs").then((r) => r.data),
  deliver: (runId: string, houseId: string, x: number, y: number, z: number) =>
    api
      .post<{ message: string; result: "delivered" | "busted"; run: CityRun }>(`/api/city/runs/${runId}/deliveries`, { house_id: houseId, x, y, z })
      .then((r) => r.data),
  busted: (runId: string, towerId: string) =>
    api.post<{ message: string; run: CityRun }>(`/api/city/runs/${runId}/busted`, { tower_id: towerId }).then((r) => r.data),
  endRun: (runId: string) =>
    api
      .post<{ message: string; run: CityRun; save: Save; leaderboard: LeaderboardRow[]; returned: number }>(`/api/city/runs/${runId}/end`)
      .then((r) => r.data),
};
