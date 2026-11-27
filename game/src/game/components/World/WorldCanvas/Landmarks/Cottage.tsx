import { useMemo } from "react";
import { mulberry32 } from "../../../../../utils/random";
import { MBox, Roof, Window, Wreath } from "./parts";
import { paintedWood, stone, wood } from "../../surfaces";

const WALLS = ["#e8d9bd", "#e3d2c2", "#d9c9a8", "#ece2cf", "#d6c3b0"];

/**
 * Elf cottage (8x7 footprint at scale 1). Door faces local +Z. No two are alike:
 * the seed picks proportions, wall paint, a settled lean, a sagging ridge, which side
 * the chimney is on, where the door sits and which windows it has.
 */
export default function Cottage({ roof = "#b5452f", scale = 1, seed = 1 }: { roof?: string; scale?: number; seed?: number }) {
  const v = useMemo(() => {
    const r = mulberry32(seed * 7919 + 3);
    return {
      wide: 0.9 + r() * 0.22,
      tall: 0.92 + r() * 0.18,
      lean: (r() - 0.5) * 0.03,
      sag: 0.06 + r() * 0.16,
      wall: WALLS[Math.floor(r() * WALLS.length)],
      chimneySide: r() < 0.5 ? -1 : 1,
      chimneyTall: 2.2 + r() * 1.2,
      door: (r() - 0.5) * 1.6,
      leftWindow: r() < 0.75,
      rightWindow: r() < 0.85,
      sideWindow: r() < 0.6,
      attic: r() < 0.55,
      roofShift: (r() - 0.5) * 0.4,
    };
  }, [seed]);

  const doorX = v.door;
  const leftX = Math.min(-1.7, doorX - 1.9);
  const rightX = Math.max(1.7, doorX + 1.9);

  return (
    <group scale={[scale * v.wide, scale * v.tall, scale]} rotation={[0, 0, v.lean]}>
      <MBox size={[7.4, 1, 6.4]} material={stone("#b9b3ab")} position={[0, -0.3, 0]} />
      <MBox size={[7, 4.2, 6]} material={paintedWood(v.wall)} position={[0, 2.3, 0]} />
      {[-3.5, 3.5].map((x) =>
        [-3, 3].map((z) => (
          <MBox key={`${x}${z}`} size={[0.32, 4.2, 0.32]} material={wood("#6b4a34")} position={[x, 2.3, z]} />
        )),
      )}
      <Roof length={8} span={7.4} height={3.6} color={roof} position={[v.roofShift, 4.4, 0]} sag={v.sag} />
      <MBox size={[1.5, 2.7, 0.15]} material={paintedWood(roof)} position={[doorX, 1.35, 3.05]} />
      <MBox size={[2.2, 0.25, 1.1]} material={stone("#a9a39b")} position={[doorX, 0.1, 3.5]} />
      <mesh position={[doorX + 0.5, 1.3, 3.15]}>
        <sphereGeometry args={[0.08, 12, 12]} />
        <meshStandardMaterial color="#e8b84a" metalness={0.7} roughness={0.3} />
      </mesh>
      <Wreath position={[doorX, 2.25, 3.2]} />
      {v.leftWindow && leftX > -3.1 && <Window position={[leftX, 2.4, 3.02]} />}
      {v.rightWindow && rightX < 3.1 && <Window position={[rightX, 2.4, 3.02]} size={[1.2, 1.3]} />}
      {v.sideWindow && <Window position={[3.52, 2.4, 0.4]} rotation={[0, Math.PI / 2, 0]} />}
      <Window position={[-3.52, 2.2, -0.6]} rotation={[0, -Math.PI / 2, 0]} size={[0.9, 1.1]} />
      {v.attic && <Window position={[0.2, 5.4, 3.02]} size={[0.7, 0.8]} />}
      <MBox
        size={[0.9, v.chimneyTall, 0.9]}
        material={stone("#b07462")}
        position={[v.chimneySide * 2.2, 5.5 + v.chimneyTall / 2, -1.2]}
      />
      <mesh position={[v.chimneySide * 2.2, 5.55 + v.chimneyTall, -1.2]}>
        <sphereGeometry args={[0.62, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#f4f8ff" roughness={1} />
      </mesh>
      {/* doorstep lantern */}
      <mesh position={[doorX - 1.1, 2.9, 3.25]}>
        <boxGeometry args={[0.25, 0.35, 0.25]} />
        <meshStandardMaterial color="#ffd88a" emissive="#ffb347" emissiveIntensity={3} />
      </mesh>
      {/* firewood stacked against one wall */}
      <group position={[-v.chimneySide * 3.9, 0, -1.5]} rotation={[0, Math.PI / 2, 0]}>
        {[0, 1, 2].map((row) =>
          Array.from({ length: 4 - row }, (_, i) => (
            <mesh
              key={`${row}${i}`}
              position={[-0.9 + i * 0.42 + row * 0.21, 0.2 + row * 0.36, 0]}
              rotation={[Math.PI / 2, (i * 37 + row) % 3 * 0.05, 0]}
              castShadow
            >
              <cylinderGeometry args={[0.18, 0.2, 1.1, 10]} />
              <meshStandardMaterial color={(i + row) % 2 ? "#7a5238" : "#6b4630"} roughness={0.9} />
            </mesh>
          )),
        )}
      </group>
    </group>
  );
}
