// North-up minimap drawn on a 2D canvas from runtime refs (no React re-render per frame).
// Items for active tasks are shown; ones beyond the edge become arrows on the rim.
import { useEffect, useRef, type RefObject } from "react";
import type { Runtime } from "../../../../interface/Game";
import type { Save } from "../../../../interface/Save";
import type { World } from "../../../../interface/World";
import { LAKE } from "../../../../utils/terrain";
import { PATHS } from "../../../../utils/paths";
import { questFor, questPhase } from "../../../dialogue";

const SIZE = 190;
const RANGE = 90; // metres from centre to edge

export default function Minimap({ world, save, runtime }: { world: World; save: Save; runtime: RefObject<Runtime> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = SIZE * dpr;
    el.height = SIZE * dpr;
    const g = el.getContext("2d")!;
    let raf = 0;
    let last = 0;

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 66) return; // ~15 fps is plenty
      last = now;
      const s = saveRef.current;
      const p = runtime.current.player;
      const R = SIZE / 2;
      const scale = R / RANGE;
      const toMap = (x: number, z: number) => [R + (x - p.x) * scale, R + (z - p.z) * scale] as const;

      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, SIZE, SIZE);
      g.save();
      g.beginPath();
      g.arc(R, R, R - 1, 0, Math.PI * 2);
      g.clip();
      g.fillStyle = "rgba(10, 21, 48, 0.86)";
      g.fillRect(0, 0, SIZE, SIZE);

      // valley walls
      g.strokeStyle = "rgba(159,179,214,0.35)";
      g.lineWidth = 2;
      const [bx, bz] = toMap(-world.bounds, -world.bounds);
      g.strokeRect(bx, bz, world.bounds * 2 * scale, world.bounds * 2 * scale);

      // lake
      const [lx, lz] = toMap(LAKE.x, LAKE.z);
      g.fillStyle = "rgba(120, 190, 240, 0.55)";
      g.beginPath();
      g.arc(lx, lz, LAKE.r * scale, 0, Math.PI * 2);
      g.fill();

      // paths
      g.strokeStyle = "rgba(216, 203, 182, 0.4)";
      g.lineWidth = 2;
      for (const [ax, az, cx, cz] of PATHS) {
        const a = toMap(ax, az);
        const c = toMap(cx, cz);
        g.beginPath();
        g.moveTo(a[0], a[1]);
        g.lineTo(c[0], c[1]);
        g.stroke();
      }

      // buildings
      for (const l of world.landmarks) {
        if (l.collider.shape !== "box" && l.type !== "christmas-tree") continue;
        const [x, z] = toMap(l.x, l.z);
        g.save();
        g.translate(x, z);
        g.rotate(-l.rotation);
        if (l.type === "christmas-tree") {
          g.fillStyle = "#ffd24d";
          g.beginPath();
          g.arc(0, 0, 3.5, 0, Math.PI * 2);
          g.fill();
        } else if (l.collider.shape === "box") {
          g.fillStyle = l.type === "workshop" ? "#c0484a" : "rgba(207,220,242,0.55)";
          g.fillRect((-l.collider.width / 2) * scale, (-l.collider.depth / 2) * scale, l.collider.width * scale, l.collider.depth * scale);
        }
        g.restore();
      }

      // items for active tasks
      const activeItems = new Map<string, string>();
      for (const q of world.quests) {
        if (s.quests[q.quest_id] === "active" && (s.inventory[q.item_id] ?? 0) < q.required) {
          activeItems.set(q.item_id, world.items.find((i) => i.item_id === q.item_id)?.color ?? "#fff");
        }
      }
      const collected = runtime.current.shared.taken;
      for (const sp of world.spawns) {
        const color = activeItems.get(sp.item_id);
        if (!color || collected.has(sp.spawn_id)) continue;
        let [x, z] = toMap(sp.x, sp.z);
        const dx = x - R;
        const dz = z - R;
        const d = Math.hypot(dx, dz);
        g.fillStyle = color;
        if (d > R - 8) {
          const a = Math.atan2(dz, dx);
          x = R + Math.cos(a) * (R - 8);
          z = R + Math.sin(a) * (R - 8);
          g.save();
          g.translate(x, z);
          g.rotate(a);
          g.beginPath();
          g.moveTo(6, 0);
          g.lineTo(-3, -4);
          g.lineTo(-3, 4);
          g.closePath();
          g.fill();
          g.restore();
        } else {
          g.beginPath();
          g.arc(x, z, 3.5, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = "#0a1530";
          g.lineWidth = 1;
          g.stroke();
        }
      }

      // villagers
      for (const v of world.villagers) {
        const o = runtime.current.villagers.get(v.villager_id);
        if (!o) continue;
        const phase = questPhase(questFor(world, v), s);
        const [x, z] = toMap(o.x, o.z);
        g.fillStyle = phase === "available" ? "#ffd24d" : phase === "ready" ? "#5fd39a" : "#e9eef8";
        g.beginPath();
        g.arc(x, z, phase === "available" || phase === "ready" ? 4 : 2.6, 0, Math.PI * 2);
        g.fill();
      }

      // Santa
      g.save();
      g.translate(R, R);
      g.rotate(Math.PI - p.heading);
      g.fillStyle = "#ef5a6a";
      g.strokeStyle = "#fff";
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, -7);
      g.lineTo(5, 5);
      g.lineTo(0, 2.5);
      g.lineTo(-5, 5);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();

      g.restore();
      g.strokeStyle = "rgba(207,220,242,0.3)";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(R, R, R - 1, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "#ffc65c";
      g.font = "700 11px Segoe UI, system-ui, sans-serif";
      g.textAlign = "center";
      g.fillText("N", R, 13);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [world, runtime]);

  return (
    <div className="pointer-events-auto shrink-0 rounded-full shadow-xl" role="img" aria-label="Minimap, north is up">
      <canvas ref={canvas} style={{ width: SIZE, height: SIZE }} />
    </div>
  );
}
