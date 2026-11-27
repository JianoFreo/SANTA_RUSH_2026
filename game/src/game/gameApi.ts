import { api } from "../lib/axios";
import type { Save } from "../interface/Save";
import type { BoardEntry, World } from "../interface/World";

type SaveResponse = { message: string; save: Save };

export const gameApi = {
  getWorld: () => api.get<{ world: World }>("/api/world").then((r) => r.data.world),
  getBoard: () => api.get<{ board: BoardEntry[] }>("/api/world/board").then((r) => r.data.board),

  createSave: (player_name: string) =>
    api.post<SaveResponse>("/api/player/saves", { player_name }).then((r) => r.data.save),
  getSave: (saveId: string) => api.get<SaveResponse>(`/api/player/saves/${saveId}`).then((r) => r.data.save),
  updatePosition: (saveId: string, position: Save["position"]) =>
    api.patch<SaveResponse>(`/api/player/saves/${saveId}`, { position }).then((r) => r.data.save),

  collect: (saveId: string, spawnId: string, x: number, z: number) =>
    api.post<SaveResponse>(`/api/player/saves/${saveId}/collect/${spawnId}`, { x, z }).then((r) => r.data),
  accept: (saveId: string, questId: string) =>
    api.post<SaveResponse>(`/api/player/saves/${saveId}/quests/${questId}/accept`).then((r) => r.data),
  turnIn: (saveId: string, questId: string) =>
    api.post<SaveResponse>(`/api/player/saves/${saveId}/quests/${questId}/turn-in`).then((r) => r.data),
  launch: (saveId: string) => api.post<SaveResponse>(`/api/player/saves/${saveId}/launch`).then((r) => r.data),
};

/** The player's save id is kept in localStorage so progress survives closing the tab. */
export const saveSlot = {
  key: "santa-rush:save_id",
  get: () => localStorage.getItem(saveSlot.key),
  set: (id: string) => localStorage.setItem(saveSlot.key, id),
  clear: () => localStorage.removeItem(saveSlot.key),
};
