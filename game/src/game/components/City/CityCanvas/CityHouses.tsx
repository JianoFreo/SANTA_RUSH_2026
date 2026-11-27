// Rows of townhouses. Each has its own window material so its lights can switch on
// and off with the kids' bedtime (the same clock the server uses to call a bust).
import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, MeshStandardMaterial, type Mesh } from "three";
import type { Runtime } from "../../../../interface/Game";
import type { CityHouse } from "../../../../interface/World";
import { kidsAwake, roofRise } from "../../../../utils/city";
import { MBox, Roof } from "../../World/WorldCanvas/Landmarks/parts";
import { paintedWood, stone } from "../../World/surfaces";

const LIT = new Color("#ffcf7a");
const LIT_GLOW = new Color("#ff9e3d");
const DARK = new Color("#1d2740");

function House({ house, delivered, runtime, markers }: { house: CityHouse; delivered: boolean; runtime: RefObject<Runtime>; markers: boolean }) {
  const windows = useMemo(() => new MeshStandardMaterial({ color: DARK, emissive: LIT_GLOW, emissiveIntensity: 0 }), []);
  const marker = useRef<Mesh>(null);
  const awake = useRef<boolean | null>(null);
  const rise = roofRise(house);
  const { width: w, depth: d, height: h } = house;

  useFrame((state) => {
    const t = Date.now() / 1000 + runtime.current.serverOffset;
    const now = kidsAwake(house, t);
    if (now !== awake.current) {
      awake.current = now;
      windows.color.copy(now ? LIT : DARK);
      windows.emissiveIntensity = now ? 2.4 : 0.05;
    }
    if (marker.current) {
      marker.current.rotation.y = state.clock.elapsedTime * 1.5;
      marker.current.position.y = house.chimney.top + 2.2 + Math.sin(state.clock.elapsedTime * 2 + house.awake_phase) * 0.25;
    }
  });

  const rows = Math.max(1, Math.floor(h / 3.2));
  const cols = Math.max(2, Math.floor(w / 2.4));
  const windowSpots: Array<[number, number, number, number]> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = -w / 2 + (w / cols) * (c + 0.5);
      const y = 1.9 + r * 3.1;
      windowSpots.push([x, y, d / 2 + 0.06, 0], [x, y, -d / 2 - 0.06, Math.PI]);
    }
  }

  return (
    <group>
      <group position={[house.x, 0, house.z]} rotation={[0, house.rotation, 0]}>
        <MBox size={[w + 0.3, 0.6, d + 0.3]} material={stone("#9a958e")} position={[0, 0.2, 0]} />
        <MBox size={[w, h, d]} material={paintedWood(house.wall_color)} position={[0, h / 2 + 0.3, 0]} />
        {house.roof === "gable" ? (
          <Roof length={w + 0.6} span={d + 0.8} height={rise} color={house.roof_color} position={[0, h + 0.3, 0]} icicles={false} sag={0.08} />
        ) : (
          <>
            <MBox size={[w + 0.4, 0.3, d + 0.4]} material={stone("#6f6a64")} position={[0, h + 0.45, 0]} />
            <MBox size={[w + 0.1, 0.25, d + 0.1]} material={paintedWood("#f4f8ff")} position={[0, h + 0.7, 0]} />
          </>
        )}
        {windowSpots.map(([x, y, z, ry], i) => (
          <mesh key={i} position={[x, y, z]} rotation={[0, ry, 0]} material={windows}>
            <planeGeometry args={[1.1, 1.4]} />
          </mesh>
        ))}
        <MBox size={[1.3, 2.3, 0.15]} material={paintedWood(house.roof_color)} position={[w * 0.2, 1.45, d / 2 + 0.05]} />
      </group>

      {/* chimney (world space, so its top matches the server's numbers exactly) */}
      <MBox
        size={[1.1, house.chimney.top - h, 1.1]}
        material={stone("#a3634f")}
        position={[house.chimney.x, h + (house.chimney.top - h) / 2, house.chimney.z]}
      />
      <mesh position={[house.chimney.x, house.chimney.top + 0.02, house.chimney.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.8, 0.8]} />
        <meshBasicMaterial color="#05070c" />
      </mesh>
      {/* marker: a gold gift over chimneys still waiting, nothing once delivered */}
      {markers && !delivered && (
        <mesh ref={marker} position={[house.chimney.x, house.chimney.top + 2.2, house.chimney.z]}>
          <octahedronGeometry args={[0.45, 0]} />
          <meshStandardMaterial color="#ffd24d" emissive="#ffb000" emissiveIntensity={1.8} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

export default function CityHouses({ houses, delivered, runtime, markers }: { houses: CityHouse[]; delivered: Set<string>; runtime: RefObject<Runtime>; markers: boolean }) {
  return (
    <group>
      {houses.map((h) => (
        <House key={h.house_id} house={h} delivered={delivered.has(h.house_id)} runtime={runtime} markers={markers} />
      ))}
    </group>
  );
}
