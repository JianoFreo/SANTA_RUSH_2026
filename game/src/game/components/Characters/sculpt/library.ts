// Main-thread side of the sculpt pipeline: a small worker pool, a cache of finished
// geometries, and a hook components use to wait for their piece.
import { useSyncExternalStore } from "react";
import { BufferAttribute, BufferGeometry } from "three";
import type { SculptData } from "./mesher";
import { PRIORITY, type SculptId } from "./recipes";
import type { Region } from "./sdf";

export type RegionGeometries = Partial<Record<Region, BufferGeometry>>;

const ready = new Map<SculptId, RegionGeometries>();
const listeners = new Set<() => void>();
let started = false;

function toGeometries(data: SculptData): RegionGeometries {
  const out: RegionGeometries = {};
  for (const [region, a] of Object.entries(data) as Array<[Region, NonNullable<SculptData[Region]>]>) {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(a.position, 3));
    g.setAttribute("normal", new BufferAttribute(a.normal, 3));
    g.setAttribute("color", new BufferAttribute(a.color, 3));
    g.setAttribute("uv", new BufferAttribute(a.uv, 2));
    g.computeBoundingSphere();
    out[region] = g;
  }
  return out;
}

/** Start building every piece, highest priority first, across a few workers. */
export function startSculpting(): void {
  if (started) return;
  started = true;
  const queue = [...PRIORITY];
  const poolSize = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
  for (let w = 0; w < poolSize; w++) {
    const worker = new Worker(new URL("./sculpt.worker.ts", import.meta.url), { type: "module" });
    const next = () => {
      const id = queue.shift();
      if (!id) {
        worker.terminate();
        return;
      }
      worker.postMessage({ id });
    };
    worker.onmessage = (e: MessageEvent<{ id: SculptId; data: SculptData }>) => {
      ready.set(e.data.id, toGeometries(e.data.data));
      listeners.forEach((l) => l());
      next();
    };
    worker.onerror = (err) => {
      console.error("Sculpt worker failed", err);
      next();
    };
    next();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The finished geometry for a piece, or null while it is still being sculpted. */
export function useSculpt(id: SculptId): RegionGeometries | null {
  startSculpting();
  return useSyncExternalStore(subscribe, () => ready.get(id) ?? null);
}
