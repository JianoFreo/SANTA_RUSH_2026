// Floating marker over a quest giver:
//  available -> gold diamond (they have a job for you)
//  ready     -> green gift (you carry everything they asked for)
//  active    -> small grey diamond (still waiting on you)
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { QuestPhase } from "../../../../dialogue";

export default function QuestMarker({ phase, height }: { phase: QuestPhase; height: number }) {
  const ref = useRef<Group>(null);
  useFrame((state, dt) => {
    if (!ref.current) return;
    ref.current.rotation.y += dt * 1.8;
    ref.current.position.y = height + Math.sin(state.clock.elapsedTime * 2.5) * 0.12;
  });

  if (phase === "none" || phase === "done") return null;

  return (
    <group ref={ref} position={[0, height, 0]}>
      {phase === "available" && (
        <mesh scale={[0.32, 0.5, 0.32]}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#ffd24d" emissive="#ffb000" emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
      )}
      {phase === "ready" && (
        <group>
          <mesh>
            <boxGeometry args={[0.5, 0.5, 0.5]} />
            <meshStandardMaterial color="#5fd39a" emissive="#2fbf74" emissiveIntensity={1.6} toneMapped={false} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.54, 0.54, 0.12]} />
            <meshStandardMaterial color="#fff6dc" emissive="#fff6dc" emissiveIntensity={1} toneMapped={false} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.12, 0.54, 0.54]} />
            <meshStandardMaterial color="#fff6dc" emissive="#fff6dc" emissiveIntensity={1} toneMapped={false} />
          </mesh>
        </group>
      )}
      {phase === "active" && (
        <mesh scale={[0.18, 0.28, 0.18]}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#cfdcf2" emissive="#9fb3d6" emissiveIntensity={0.8} />
        </mesh>
      )}
    </group>
  );
}
