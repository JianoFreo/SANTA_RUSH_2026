import { Suspense, useMemo, useRef, type RefObject } from "react";
import { Canvas } from "@react-three/fiber";
import type { FlightStart, Runtime } from "../../../interface/Game";
import type { Save } from "../../../interface/Save";
import type { Spawn, World } from "../../../interface/World";
import { ColliderGrid, landmarkCollider } from "../../../utils/collision";
import { generateForest, treeCanopyRadius, treeColliderRadius } from "../../../utils/forest";
import { generateRocks } from "../../../utils/rocks";
import Environment from "./WorldCanvas/Environment";
import Terrain from "./WorldCanvas/Terrain";
import Forest from "./WorldCanvas/Forest";
import Lamps from "./WorldCanvas/Lamps";
import Landmarks from "./WorldCanvas/Landmarks";
import Collectibles from "./WorldCanvas/Collectibles";
import Villagers from "./WorldCanvas/Villagers";
import Player from "./WorldCanvas/Player";
import Snowfall from "./WorldCanvas/Snowfall";
import ShowcaseCamera from "./WorldCanvas/ShowcaseCamera";
import Rocks from "./WorldCanvas/Rocks";
import SnowDrifts from "./WorldCanvas/SnowDrifts";
import PostFX from "./WorldCanvas/PostFX";
import SleighFlight from "./SleighFlight";
import Portal, { PORTAL } from "./Portal";
import RemotePlayers from "./RemotePlayers";
import { heightAt } from "../../../utils/terrain";
import { VILLAGE_RUNWAY } from "../../../utils/runway";
import RunwayStrip from "./RunwayStrip";
import RideAlong from "./RideAlong";
import CottageLight from "./WorldCanvas/CottageLight";
import { buildCottages } from "../../../utils/cottages";
import { RenderDistance } from "./streaming";

/** attract: title camera; play: walking; fly: in the sleigh, heading for the portal. */
export type WorldMode = "attract" | "play" | "fly";
export type Quality = "high" | "low";

/** Render distance (m) per quality: just past where the fog (Environment) swallows everything. */
export const RENDER_DISTANCE: Record<Quality, number> = { high: 300, low: 200 };

interface Props {
  world: World;
  save: Save | null;
  runtime: RefObject<Runtime>;
  mode: WorldMode;
  locked: boolean;
  talkingTo: string | null;
  onNearestChange: (villagerId: string | null) => void;
  onPickup: (spawn: Spawn) => void;
  quality: Quality;
  /** Where the sleigh takes off from (mode "fly"). */
  flightStart?: FlightStart;
  /** The sleigh flew through the portal. */
  onPortal?: () => void;
  onCrash?: () => void;
  /** Riding in this player's sleigh (player id): the passenger view replaces Santa. */
  riding?: string | null;
  /** The cottage door within reach (landmark id), or null. */
  onNearDoorChange?: (cottageId: string | null) => void;
}

export default function WorldCanvas({ world, save, runtime, mode, locked, talkingTo, onNearestChange, onPickup, quality, flightStart, onPortal, onCrash, riding = null, onNearDoorChange }: Props) {
  const trees = useMemo(() => generateForest(world), [world]);
  const rocks = useMemo(() => generateRocks(world, trees), [world, trees]);
  const high = quality === "high";

  const cottages = useMemo(() => buildCottages(world), [world]);

  // Static colliders: buildings, props and every tree trunk. Cottages are hollow: their
  // walls and furniture are solid, the doorway is not (the door itself is added while shut).
  const grid = useMemo(() => {
    const g = new ColliderGrid();
    for (const l of world.landmarks) {
      if (l.type === "cottage") continue;
      const c = landmarkCollider(l);
      if (c) g.add(c);
    }
    for (const c of cottages) for (const w of c.walls) g.add(w);
    trees.forEach((t, i) => g.add({ kind: "circle", x: t.x, z: t.z, r: treeColliderRadius(t), view: treeCanopyRadius(t), tree: i }));
    for (const r of rocks) if (r.solid) g.add({ kind: "circle", x: r.x, z: r.z, r: r.size * 0.85 });
    return g;
  }, [world, trees, rocks, cottages]);

  const sackFill = save ? Math.min(1, save.gifts / world.gifts_goal) : 0;

  // what the sleigh can hit: the ground plus the buildings (roofs, the workshop, the tree)
  const floorAt = useMemo(() => {
    const solids = world.landmarks
      .map((l) => {
        const h =
          l.type === "workshop" ? 16 : l.type === "christmas-tree" ? 17 : l.type === "stable" ? 8.5 : l.type === "cottage" ? 9 * (l.size ?? 1) : l.type === "station" ? 4 : l.type === "lumber-camp" ? 5 : 0;
        if (!h) return null;
        const r = l.collider.shape === "box" ? { hw: l.collider.width / 2, hd: l.collider.depth / 2 } : l.collider.shape === "circle" ? { hw: l.collider.radius, hd: l.collider.radius } : null;
        return r ? { x: l.x, z: l.z, cos: Math.cos(l.rotation), sin: Math.sin(l.rotation), ...r, top: heightAt(l.x, l.z) + h } : null;
      })
      .filter((s): s is NonNullable<typeof s> => !!s);
    return (x: number, z: number) => {
      let top = heightAt(x, z);
      for (const s of solids) {
        const dx = x - s.x;
        const dz = z - s.z;
        if (Math.abs(dx) > 20 || Math.abs(dz) > 20) continue;
        const lx = dx * s.cos - dz * s.sin;
        const lz = dx * s.sin + dz * s.cos;
        if (Math.abs(lx) < s.hw && Math.abs(lz) < s.hd) top = Math.max(top, s.top);
      }
      return top;
    };
  }, [world]);
  const portalled = useRef(false);
  if (mode !== "fly") portalled.current = false;

  return (
    <Canvas
      key={quality}
      shadows="percentage"
      flat={high}
      dpr={high ? [1, 1.75] : [0.75, 1]}
      camera={{ fov: 55, near: 0.1, far: 1100, position: [0, 14, 48] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      className="absolute inset-0 touch-none"
    >
      <RenderDistance.Provider value={RENDER_DISTANCE[quality]}>
      <Suspense fallback={null}>
        <Environment runtime={runtime} high={high} deepSky />
        <Terrain landmarks={world.landmarks} />
        <Forest trees={trees} runtime={runtime} />
        <Rocks rocks={rocks} />
        <SnowDrifts world={world} />
        <Lamps />
        <Landmarks world={world} save={save} sleighTaken={mode === "fly"} />
        <Collectibles world={world} save={save} runtime={runtime} />
        <Villagers world={world} save={save} runtime={runtime} grid={grid} talkingTo={talkingTo} />
        <Player
          world={world}
          save={save}
          runtime={runtime}
          grid={grid}
          active={mode === "play" && !riding}
          visible={mode !== "fly" && !riding}
          locked={locked}
          sackFill={sackFill}
          onNearestChange={onNearestChange}
          onPickup={onPickup}
          cottages={cottages}
          onNearDoorChange={onNearDoorChange}
        />
        <CottageLight cottages={cottages} runtime={runtime} />
        <Snowfall count={high ? 1300 : 600} />
        <RemotePlayers runtime={runtime} scene="village" />
        {riding && mode === "play" && <RideAlong runtime={runtime} hostId={riding} />}
        <RunwayStrip runway={VILLAGE_RUNWAY} />
        <Portal open={mode === "fly"} />
        {mode === "fly" && flightStart && (
          <SleighFlight
            runtime={runtime}
            active={!locked}
            start={flightStart}
            floorAt={floorAt}
            ceiling={140}
            onCrash={onCrash}
            bounds={{ minX: -185, maxX: 620, minZ: -185, maxZ: 185 }}
            sackFill={1}
            onFrame={(p) => {
              const d = Math.hypot(p.x - PORTAL.x, p.y - PORTAL.y, p.z - PORTAL.z);
              if (d < PORTAL.radius && !portalled.current) {
                portalled.current = true;
                onPortal?.();
              }
            }}
          />
        )}
        {mode === "attract" && <ShowcaseCamera mode="attract" runtime={runtime} />}
        {high && <PostFX />}
      </Suspense>
      </RenderDistance.Provider>
    </Canvas>
  );
}
