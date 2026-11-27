// Finished toys that appear in the world once an elf has made them.
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const giftBody = new RoundedBoxGeometry(0.4, 0.4, 0.4, 3, 0.035);
const ribbonA = new RoundedBoxGeometry(0.42, 0.42, 0.08, 2, 0.02);
const ribbonB = new RoundedBoxGeometry(0.08, 0.42, 0.42, 2, 0.02);
const block = new RoundedBoxGeometry(0.2, 0.2, 0.2, 3, 0.03);

type P = { position?: [number, number, number]; rotation?: [number, number, number]; scale?: number };

export function RockingHorse({ position, rotation, scale = 1 }: P) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.35, 0.03, 6, 16, Math.PI]} />
        <meshStandardMaterial color="#c62828" />
      </mesh>
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[0.18, 0.18, 0.45]} />
        <meshStandardMaterial color="#e8d2a8" />
      </mesh>
      <mesh position={[0, 0.45, 0.22]} rotation={[0.5, 0, 0]}>
        <boxGeometry args={[0.12, 0.25, 0.12]} />
        <meshStandardMaterial color="#e8d2a8" />
      </mesh>
      <mesh position={[0, 0.42, 0.1]}>
        <boxGeometry args={[0.04, 0.12, 0.3]} />
        <meshStandardMaterial color="#7a4e2d" />
      </mesh>
      {[-0.15, 0.15].map((z) => (
        <mesh key={z} position={[0, 0.16, z]}>
          <boxGeometry args={[0.14, 0.18, 0.06]} />
          <meshStandardMaterial color="#e8d2a8" />
        </mesh>
      ))}
    </group>
  );
}

const BLOCK_COLORS = ["#d83c4a", "#3c7fd8", "#f0b43c", "#3cb878", "#9b5ad8"];

export function BlockStack({ position, scale = 1 }: P) {
  return (
    <group position={position} scale={scale}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} geometry={block} position={[(i % 2) * 0.05, 0.1 + i * 0.2, 0]} rotation={[0, i * 0.4, 0]} castShadow>
          <meshStandardMaterial color={BLOCK_COLORS[(i * 2 + Math.round((position?.[0] ?? 0) * 10)) % 5]} />
        </mesh>
      ))}
    </group>
  );
}

export function GiftBox({ position, rotation, scale = 1, color = "#c23b67", ribbon = "#f0c44a" }: P & { color?: string; ribbon?: string }) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={giftBody} position={[0, 0.2, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color={color} roughness={0.45} sheen={0.5} sheenColor="#ffffff" />
      </mesh>
      <mesh geometry={ribbonA} position={[0, 0.2, 0]}>
        <meshPhysicalMaterial color={ribbon} roughness={0.25} metalness={0.3} clearcoat={0.6} />
      </mesh>
      <mesh geometry={ribbonB} position={[0, 0.2, 0]}>
        <meshPhysicalMaterial color={ribbon} roughness={0.25} metalness={0.3} clearcoat={0.6} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.07, 0.44, 0]} rotation={[0, 0, s * 0.6]}>
          <torusGeometry args={[0.06, 0.02, 10, 20]} />
          <meshStandardMaterial color={ribbon} />
        </mesh>
      ))}
    </group>
  );
}

export function CandyTin({ position, scale = 1 }: P) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.16, 0.24, 14]} />
        <meshStandardMaterial color="#3cb878" metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.17, 0.17, 0.04, 14]} />
        <meshStandardMaterial color="#f4f8ff" metalness={0.3} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.165, 0.165, 0.05, 14]} />
        <meshStandardMaterial color="#d42a3a" />
      </mesh>
    </group>
  );
}

/** A little train that loops around a circle of the given radius. */
export function ToyTrainLoop({ radius, y, cars = 4 }: { radius: number; y: number; cars?: number }) {
  const group = useRef<Group>(null);
  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.35;
  });
  const colors = ["#c62828", "#3c7fd8", "#f0b43c", "#3cb878", "#9b5ad8"];
  return (
    <group position={[0, y, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <ringGeometry args={[radius - 0.25, radius + 0.25, 64]} />
        <meshStandardMaterial color="#5b3d27" />
      </mesh>
      <group ref={group}>
        {Array.from({ length: cars }, (_, i) => {
          const a = (i / cars) * 0.9;
          return (
            <group key={i} position={[Math.cos(a) * radius, 0, -Math.sin(a) * radius]} rotation={[0, a, 0]}>
              <mesh position={[0, 0.3, 0]} castShadow>
                <boxGeometry args={[0.45, 0.4, 0.8]} />
                <meshStandardMaterial color={colors[i % colors.length]} />
              </mesh>
              {i === 0 && (
                <mesh position={[0, 0.65, -0.2]}>
                  <cylinderGeometry args={[0.09, 0.12, 0.3, 8]} />
                  <meshStandardMaterial color="#1a1a1a" />
                </mesh>
              )}
              {[-0.25, 0.25].map((z) =>
                [-0.24, 0.24].map((x) => (
                  <mesh key={`${x}${z}`} position={[x, 0.1, z]} rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.1, 0.1, 0.05, 10]} />
                    <meshStandardMaterial color="#1a1a1a" />
                  </mesh>
                )),
              )}
            </group>
          );
        })}
      </group>
    </group>
  );
}
