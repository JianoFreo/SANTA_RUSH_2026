// The delivery city, reached through the portal. Fly over the rooftops, drop gifts
// into chimneys, land on the runway, and leave through the portal in the north sky.
import { Suspense, useMemo, type RefObject } from "react";
import { Canvas } from "@react-three/fiber";
import type { FlightStart, Runtime } from "../../../interface/Game";
import type { City, CityHouse } from "../../../interface/World";
import { buildCityIndex, SPOT_CEILING, SPOT_RADIUS, towerSpot } from "../../../utils/city";
import Environment from "../World/WorldCanvas/Environment";
import Snowfall from "../World/WorldCanvas/Snowfall";
import PostFX from "../World/WorldCanvas/PostFX";
import SleighFlight from "../World/SleighFlight";
import RemotePlayers from "../World/RemotePlayers";
import Portal from "../World/Portal";
import type { Quality } from "../World/WorldCanvas";
import CityGround from "./CityCanvas/CityGround";
import CityHouses from "./CityCanvas/CityHouses";
import Watchtowers from "./CityCanvas/Watchtowers";
import GiftDrops from "./CityCanvas/GiftDrops";

interface Props {
  city: City;
  runtime: RefObject<Runtime>;
  delivered: Set<string>;
  quality: Quality;
  locked: boolean;
  sackFill: number;
  /** A delivery night (markers, sight, drops); false = free flight. */
  deliveries: boolean;
  flightStart: FlightStart;
  onHit: (house: CityHouse, point: { x: number; y: number; z: number }) => void;
  onMiss: () => void;
  /** A searchlight is on the sleigh. */
  onSpotted: (towerId: string) => void;
  /** Flew through the portal home. */
  onPortalHome: () => void;
  onCrash: () => void;
}

export default function CityCanvas(props: Props) {
  const { city, runtime, delivered, quality, locked, sackFill, deliveries, flightStart, onHit, onMiss, onSpotted, onPortalHome, onCrash } = props;
  const high = quality === "high";
  const index = useMemo(() => buildCityIndex(city.houses), [city.houses]);

  return (
    <Canvas
      key={quality}
      shadows="percentage"
      flat={high}
      dpr={high ? [1, 1.75] : [0.75, 1]}
      camera={{ fov: 60, near: 0.1, far: 1400, position: [0, 60, 400] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      className="absolute inset-0 touch-none"
    >
      <Suspense fallback={null}>
        <Environment runtime={runtime} high={high} />
        <CityGround city={city} />
        <CityHouses houses={city.houses} delivered={delivered} runtime={runtime} markers={deliveries} />
        <Watchtowers towers={city.towers} runtime={runtime} />
        <Portal open at={city.portal} />
        <RemotePlayers runtime={runtime} scene="city" />
        <GiftDrops runtime={runtime} index={index} delivered={delivered} sight={deliveries} onHit={onHit} onMiss={onMiss} />
        <SleighFlight
          runtime={runtime}
          active={!locked}
          start={flightStart}
          floorAt={index.floorAt}
          ceiling={110}
          bounds={city.bounds}
          sackFill={sackFill}
          onCrash={onCrash}
          onFrame={(p) => {
            const d = Math.hypot(p.x - city.portal.x, p.y - city.portal.y, p.z - city.portal.z);
            if (d < city.portal.radius) onPortalHome();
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
