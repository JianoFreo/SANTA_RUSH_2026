import { Suspense, useMemo, useRef, type RefObject } from "react";
import { Canvas } from "@react-three/fiber";
import type { Runtime } from "../../../interface/Game";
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

/** attract: title camera; play: walking; fly: in the sleigh, heading for the portal. */
export type WorldMode = "attract" | "play" | "fly";
export type Quality = "high" | "low";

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
  flightStart?: { x: number; y: number; z: number; heading: number };
  /** The sleigh flew through the portal. */
  onPortal?: () => void;
}

export default function WorldCanvas({ world, save, runtime, mode, locked, talkingTo, onNearestChange, onPickup, quality, flightStart, onPortal }: Props) {
  const trees = useMemo(() => generateForest(world), [world]);
  const rocks = useMemo(() => generateRocks(world, trees), [world, trees]);
  const high = quality === "high";

  // Static colliders: buildings, props and every tree trunk.
  const grid = useMemo(() => {
    const g = new ColliderGrid();
    for (const l of world.landmarks) {
      const c = landmarkCollider(l);
      if (c) g.add(c);
    }
    trees.forEach((t, i) => g.add({ kind: "circle", x: t.x, z: t.z, r: treeColliderRadius(t), view: treeCanopyRadius(t), tree: i }));
    for (const r of rocks) if (r.solid) g.add({ kind: "circle", x: r.x, z: r.z, r: r.size * 0.85 });
    return g;
  }, [world, trees, rocks]);

  const sackFill = save ? Math.min(1, save.gifts / world.gifts_goal) : 0;
  const portalled = useRef(false);
  if (mode !== "fly") portalled.current = false;

  return (
    <Canvas
      key={quality}
      shadows="percentage"
      flat={high}
      dpr={high ? [1, 1.75] : [0.75, 1]}
      camera={{ fov: 55, near: 0.1, far: 700, position: [0, 14, 48] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      className="absolute inset-0 touch-none"
    >
      <Suspense fallback={null}>
        <Environment runtime={runtime} high={high} />
        <Terrain />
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
          active={mode === "play"}
          visible={mode !== "fly"}
          locked={locked}
          sackFill={sackFill}
          onNearestChange={onNearestChange}
          onPickup={onPickup}
        />
        <Snowfall />
        <RemotePlayers runtime={runtime} scene="village" />
        <Portal open={mode === "fly"} />
        {mode === "fly" && flightStart && (
          <SleighFlight
            runtime={runtime}
            active={!locked}
            start={flightStart}
            floorAt={heightAt}
            ceiling={140}
            bounds={world.bounds}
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
    </Canvas>
  );
}
