// Builds sculpt meshes off the main thread so the game never stalls while
// characters are being generated.
import { sculptMesh } from "./mesher";
import { RECIPES, type SculptId } from "./recipes";

self.onmessage = (e: MessageEvent<{ id: SculptId }>) => {
  const { id } = e.data;
  const [make, cell] = RECIPES[id];
  const data = sculptMesh(make(), cell);
  const transfer: ArrayBuffer[] = [];
  for (const r of Object.values(data)) {
    if (!r) continue;
    transfer.push(r.position.buffer as ArrayBuffer, r.normal.buffer as ArrayBuffer, r.color.buffer as ArrayBuffer, r.uv.buffer as ArrayBuffer);
  }
  (self as unknown as Worker).postMessage({ id, data }, transfer);
};
