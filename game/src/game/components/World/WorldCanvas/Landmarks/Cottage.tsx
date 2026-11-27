import { MBox, Roof, Window, Wreath } from "./parts";
import { paintedWood, stone, wood } from "../../surfaces";

/** Elf cottage (8x7 footprint at scale 1). Door faces local +Z. */
export default function Cottage({ roof = "#b5452f", scale = 1 }: { roof?: string; scale?: number }) {
  return (
    <group scale={scale}>
      <MBox size={[7.4, 1, 6.4]} material={stone("#b9b3ab")} position={[0, -0.3, 0]} />
      <MBox size={[7, 4.2, 6]} material={paintedWood("#e8d9bd")} position={[0, 2.3, 0]} />
      {[-3.5, 3.5].map((x) =>
        [-3, 3].map((z) => (
          <MBox key={`${x}${z}`} size={[0.32, 4.2, 0.32]} material={wood("#6b4a34")} position={[x, 2.3, z]} />
        )),
      )}
      <Roof length={8} span={7.4} height={3.6} color={roof} position={[0, 4.4, 0]} />
      <MBox size={[1.5, 2.7, 0.15]} material={paintedWood(roof)} position={[0, 1.35, 3.05]} />
      <MBox size={[2.2, 0.25, 1.1]} material={stone("#a9a39b")} position={[0, 0.1, 3.5]} />
      <mesh position={[0.5, 1.3, 3.15]}>
        <sphereGeometry args={[0.08, 8, 8]} />
        <meshStandardMaterial color="#e8b84a" metalness={0.7} roughness={0.3} />
      </mesh>
      <Wreath position={[0, 2.25, 3.2]} />
      <Window position={[-2.2, 2.4, 3.02]} />
      <Window position={[2.2, 2.4, 3.02]} />
      <Window position={[3.52, 2.4, 0]} rotation={[0, Math.PI / 2, 0]} />
      <Window position={[-3.52, 2.4, 0]} rotation={[0, -Math.PI / 2, 0]} />
      <MBox size={[0.9, 2.6, 0.9]} material={stone("#b07462")} position={[2.2, 6.8, -1.2]} />
      <mesh position={[2.2, 8.15, -1.2]}>
        <boxGeometry args={[1.1, 0.25, 1.1]} />
        <meshStandardMaterial color="#f4f8ff" />
      </mesh>
      {/* doorstep lantern */}
      <mesh position={[-1.1, 2.9, 3.25]}>
        <boxGeometry args={[0.25, 0.35, 0.25]} />
        <meshStandardMaterial color="#ffd88a" emissive="#ffb347" emissiveIntensity={3} />
      </mesh>
    </group>
  );
}
