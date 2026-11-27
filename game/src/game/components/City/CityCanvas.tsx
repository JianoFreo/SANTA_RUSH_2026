// The delivery city, reached through the portal. Same lighting, snow and post
// effects as the village; the player only flies here.
import { Suspense, useMemo, useRef, type RefObject } from "react";
import { Canvas } from "@react-three/fiber";
import type { Runtime } from "../../../interface/Game";
import type { City, CityHouse } from "../../../interface/World";
import { chimneyInReach, cityFloorAt, SPOT_CEILING, SPOT_RADIUS, towerSpot } from "../../../utils/city";
import Environment from "../World/WorldCanvas/Environment";
import Snowfall from "../World/WorldCanvas/Snowfall";
import PostFX from "../World/WorldCanvas/PostFX";
import SleighFlight from "../World/SleighFlight";
import RemotePlayers from "../World/RemotePlayers";
import type { Quality } from "../World/WorldCanvas";
import CityGround from "./CityCanvas/CityGround";
import CityHouses from "./CityCanvas/CityHouses";
import Watchtowers from "./CityCanvas/Watchtowers";

interface Props {
  city: City;
  runtime: RefObject<Runtime>;
  delivered: Set<string>;
  quality: Quality;
  locked: boolean;
  sackFill: number;
  /** A delivery night (markers + chimney targets); false = free flight. */
  deliveries: boolean;
  /** The chimney the sleigh is lined up over changed (null = none). */
  onTarget: (house: CityHouse | null) => void;
  /** A searchlight is on the sleigh. */
  onSpotted: (towerId: string) => void;
}

export default function CityCanvas({ city, runtime, delivered, quality, locked, sackFill, deliveries, onTarget, onSpotted }: Props) {
  const high = quality === "high";
  const start = useMemo(() => ({ ...city.spawn, heading: Math.PI }), [city.spawn]);
  const floorAt = useMemo(() => (x: number, z: number) => cityFloorAt(city.houses, x, z), [city.houses]);
  const lastTarget = useRef<string | null>(null);

  return (
    <Canvas
      key={quality}
      shadows="percentage"
      flat={high}
      dpr={high ? [1, 1.75] : [0.75, 1]}
      camera={{ fov: 58, near: 0.1, far: 700, position: [0, 60, 120] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      className="absolute inset-0 touch-none"
    >
      <Suspense fallback={null}>
        <Environment runtime={runtime} high={high} />
        <CityGround size={city.size} />
        <CityHouses houses={city.houses} delivered={delivered} runtime={runtime} markers={deliveries} />
        <Watchtowers towers={city.towers} runtime={runtime} />
        <RemotePlayers runtime={runtime} scene="city" />
        <SleighFlight
          runtime={runtime}
          active={!locked}
          start={start}
          floorAt={floorAt}
          ceiling={85}
          bounds={city.size / 2 + 40}
          sackFill={sackFill}
          onFrame={(p) => {
            const target = deliveries ? chimneyInReach(city.houses, delivered, p) : null;
            const id = target?.house_id ?? null;
            if (id !== lastTarget.current) {
              lastTarget.current = id;
              onTarget(target);
            }
            if (p.y < SPOT_CEILING) {
              const t = Date.now() / 1000 + runtime.current.serverOffset;
              for (const tower of city.towers) {
                const s = towerSpot(tower, t);
                if (Math.hypot(p.x - s.x, p.z - s.z) < SPOT_RADIUS) onSpotted(tower.tower_id);
              }
            }
          }}
        />
        <Snowfall />
        {high && <PostFX />}
      </Suspense>
    </Canvas>
  );
}
