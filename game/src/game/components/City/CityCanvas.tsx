// The delivery city, reached through the portal. Fly over the rooftops and drop gifts
// into chimneys, or land (runway, street or a flat roof), climb out and walk up to a
// chimney. Leave through the portal in the northern sky.
import { Suspense, useMemo, type RefObject } from "react";
import { Canvas } from "@react-three/fiber";
import type { FlightStart, Runtime } from "../../../interface/Game";
import type { City, CityHouse } from "../../../interface/World";
import { buildCityIndex, ladderOf, SPOT_CEILING, SPOT_RADIUS, towerSpot } from "../../../utils/city";
import Cars from "./CityCanvas/Cars";
import CityDetails from "./CityCanvas/CityDetails";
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
import CityWalker, { type Pose } from "./CityCanvas/CityWalker";
import RideAlong from "../World/RideAlong";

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
  /** On foot: where Santa stepped out, and where the sleigh is parked. null = flying. */
  walk: { start: Pose; sleigh: Pose } | null;
  onNearChimney: (house: CityHouse | null) => void;
  onNearSleigh: (near: boolean) => void;
  /** Riding in this player's sleigh (player id). */
  riding: string | null;
  onHit: (house: CityHouse, point: { x: number; y: number; z: number }) => void;
  onMiss: () => void;
  /** A searchlight is on the sleigh. */
  onSpotted: (towerId: string) => void;
  /** Flew through the portal home. */
  onPortalHome: () => void;
  onCrash: () => void;
}

export default function CityCanvas(props: Props) {
  const { city, runtime, delivered, quality, locked, sackFill, deliveries, flightStart, walk, onHit, onMiss, onSpotted, onPortalHome, onCrash, onNearChimney, onNearSleigh, riding } =
    props;
  const high = quality === "high";
  const index = useMemo(() => buildCityIndex(city.houses), [city.houses]);
  const ladders = useMemo(() => city.houses.map(ladderOf), [city.houses]);

  // searchlights find you below their height, flying or on foot
  const checkSpotted = (p: { x: number; y: number; z: number }) => {
    if (p.y >= SPOT_CEILING) return;
    const t = Date.now() / 1000 + runtime.current.serverOffset;
    for (const tower of city.towers) {
      const s = towerSpot(tower, t);
      if (Math.hypot(p.x - s.x, p.z - s.z) < SPOT_RADIUS) onSpotted(tower.tower_id);
    }
  };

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
        <Environment runtime={runtime} high={high} deepSky />
        <CityGround city={city} />
        <CityHouses houses={city.houses} delivered={delivered} runtime={runtime} markers={deliveries} />
        <Watchtowers towers={city.towers} runtime={runtime} />
        <Cars city={city} />
        <CityDetails city={city} />
        <Portal open at={city.portal} />
        <RemotePlayers runtime={runtime} scene="city" />
        <GiftDrops runtime={runtime} index={index} delivered={delivered} sight={deliveries} onHit={onHit} onMiss={onMiss} />
        {riding ? (
          <RideAlong runtime={runtime} hostId={riding} />
        ) : walk ? (
          <CityWalker
            runtime={runtime}
            active={!locked}
            start={walk.start}
            sleigh={walk.sleigh}
            index={index}
            ladders={ladders}
            delivered={delivered}
            deliveries={deliveries}
            bounds={city.bounds}
            sackFill={sackFill}
            onNearChimney={onNearChimney}
            onNearSleigh={onNearSleigh}
            onFrame={checkSpotted}
          />
        ) : (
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
            checkSpotted(p);
          }}
        />
        )}
        <Snowfall count={1300} />
        {high && <PostFX />}
      </Suspense>
    </Canvas>
  );
}
