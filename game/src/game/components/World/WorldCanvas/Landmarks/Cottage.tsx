import { Roof, Window, Wreath } from "./parts";

/** Elf cottage (8x7 footprint at scale 1). Door faces local +Z. */
export default function Cottage({ roof = "#b5452f", scale = 1 }: { roof?: string; scale?: number }) {
  return (
    <group scale={scale}>
      <mesh position={[0, -0.3, 0]} receiveShadow>
        <boxGeometry args={[7.4, 1, 6.4]} />
        <meshStandardMaterial color="#8d93a3" roughness={1} />
      </mesh>
      <mesh position={[0, 2.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[7, 4.2, 6]} />
        <meshStandardMaterial color="#efe2c8" roughness={0.9} />
      </mesh>
      {[-3.5, 3.5].map((x) => (
        <mesh key={x} position={[x, 2.3, 3.02]}>
          <boxGeometry args={[0.3, 4.2, 0.1]} />
          <meshStandardMaterial color="#5b3d27" />
        </mesh>
      ))}
      <Roof length={8} span={7.4} height={3.6} color={roof} position={[0, 4.4, 0]} />
      <mesh position={[0, 1.35, 3.05]}>
        <boxGeometry args={[1.5, 2.7, 0.15]} />
        <meshStandardMaterial color={roof} />
      </mesh>
      <mesh position={[0.5, 1.3, 3.15]}>
        <sphereGeometry args={[0.08, 8, 8]} />
        <meshStandardMaterial color="#e8b84a" metalness={0.7} roughness={0.3} />
      </mesh>
      <Wreath position={[0, 2.25, 3.2]} />
      <Window position={[-2.2, 2.4, 3.02]} />
      <Window position={[2.2, 2.4, 3.02]} />
      <Window position={[3.52, 2.4, 0]} rotation={[0, Math.PI / 2, 0]} />
      <Window position={[-3.52, 2.4, 0]} rotation={[0, -Math.PI / 2, 0]} />
      <mesh position={[2.2, 6.8, -1.2]} castShadow>
        <boxGeometry args={[0.9, 2.6, 0.9]} />
        <meshStandardMaterial color="#7b3b2e" roughness={1} />
      </mesh>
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
