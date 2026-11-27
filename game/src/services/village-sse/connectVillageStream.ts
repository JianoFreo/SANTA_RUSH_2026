// SSE client for the workshop board. Like TechCare's queue monitor, the stream only
// carries a signal: every "ready" (each (re)connect) and "village-changed" event means
// "refetch GET /api/world/board". No auth header is needed, so native EventSource works
// and handles reconnects itself (server sends retry: 3000).
import { API_BASE_URL } from "../../lib/env.config";

export type StreamStatus = "connecting" | "live" | "offline";

export function connectVillageStream(onSignal: () => void, onStatus?: (status: StreamStatus) => void): () => void {
  onStatus?.("connecting");
  const source = new EventSource(`${API_BASE_URL}/api/world/board/stream`);

  source.addEventListener("ready", () => {
    onStatus?.("live");
    onSignal();
  });
  source.addEventListener("village-changed", () => onSignal());
  source.onerror = () => onStatus?.(source.readyState === EventSource.CLOSED ? "offline" : "connecting");

  return () => source.close();
}
