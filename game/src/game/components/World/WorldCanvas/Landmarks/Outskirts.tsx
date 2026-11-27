// Landmarks out in the open world: the lumber camp, the ice cave, signposts and the lake.
import { useMemo } from "react";
import { DoubleSide } from "three";
import { mulberry32 } from "../../../../../utils/random";
import { ICE_Y } from "../../../../../utils/terrain";
import SignBoard from "./SignBoard";

export function LumberCamp() {
  return (
    <group>
      {/* saw shed */}
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[9, 0.2, 6]} />
        <meshStandardMaterial color="#7a5a3c" />
      </mesh>
      {[
        [-4.3, 2.8],
        [4.3, 2.8],
        [-4.3, -2.8],
        [4.3, -2.8],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 1.8, z]} castShadow>
          <boxGeometry args={[0.3, 3.6, 0.3]} />
          <meshStandardMaterial color="#5b3d27" />
        </mesh>
      ))}
      <mesh position={[0, 3.8, 0]} rotation={[0.12, 0, 0]} castShadow>
        <boxGeometry args={[9.6, 0.3, 6.8]} />
        <meshStandardMaterial color="#5a3b22" />
      </mesh>
      <mesh position={[0, 4, 0]} rotation={[0.12, 0, 0]}>
        <boxGeometry args={[9.3, 0.2, 6.5]} />
        <meshStandardMaterial color="#f4f8ff" />
      </mesh>
      {/* saw bench */}
      <mesh position={[0, 0.9, 0]} castShadow>
        <boxGeometry args={[4, 0.3, 1.2]} />
        <meshStandardMaterial color="#8a6a4a" />
      </mesh>
      <mesh position={[0, 1.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.6, 0.6, 0.05, 20]} />
        <meshStandardMaterial color="#c0c6d0" metalness={0.8} roughness={0.25} />
      </mesh>
      {/* log pile */}
      {[0, 1, 2].map((row) =>
        Array.from({ length: 4 - row }, (_, i) => (
          <mesh
            key={`${row}-${i}`}
            position={[-2.4 + i * 0.75 + row * 0.38, 0.4 + row * 0.66, -2]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
          >
            <cylinderGeometry args={[0.35, 0.35, 2.6, 10]} />
            <meshStandardMaterial color="#7a4e2d" />
          </mesh>
        )),
      )}
      <SignBoard text="LUMBER CAMP" width={3.4} height={0.7} position={[0, 3.2, 3.1]} bg="#5a3b22" />
      <pointLight position={[0, 3, 0]} color="#ffb867" intensity={10} distance={12} decay={1.6} />
    </group>
  );
}

export function IceCave() {
  const rocks = useMemo(() => {
    const rand = mulberry32(4);
    return Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 1.6 - Math.PI * 0.8 + Math.PI;
      return { x: Math.sin(a) * 5, z: Math.cos(a) * 5, s: 2.5 + rand() * 2, r: rand() * 3 };
    });
  }, []);
  return (
    <group>
      <mesh position={[0, 0.5, 0]} scale={[1.3, 0.85, 1.1]} castShadow receiveShadow>
        <dodecahedronGeometry args={[6.5, 1]} />
        <meshStandardMaterial color="#9fc4e8" roughness={0.25} metalness={0.1} flatShading />
      </mesh>
      {rocks.map((r, i) => (
        <mesh key={i} position={[r.x, r.s * 0.4, r.z]} rotation={[r.r, r.r * 2, 0]} castShadow>
          <icosahedronGeometry args={[r.s, 0]} />
          <meshStandardMaterial color="#c6e2ff" roughness={0.15} transparent opacity={0.85} flatShading />
        </mesh>
      ))}
      {/* mouth faces local +Z */}
      <mesh position={[0, 2, 7.1]}>
        <circleGeometry args={[2.4, 20]} />
        <meshBasicMaterial color="#0a1226" side={DoubleSide} />
      </mesh>
      {[-1.6, -0.6, 0.5, 1.5].map((x, i) => (
        <mesh key={x} position={[x, 4.1 - (i % 2) * 0.3, 7]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.18, 1 + (i % 2) * 0.5, 6]} />
          <meshStandardMaterial color="#e6f4ff" roughness={0.1} />
        </mesh>
      ))}
      <pointLight position={[0, 2, 8.5]} color="#7ac8ff" intensity={20} distance={14} decay={1.6} />
    </group>
  );
}

export function Signpost({ boards }: { boards: Array<{ text: string; angle: number }> }) {
  return (
    <group>
      <mesh position={[0, 1.6, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.12, 3.2, 6]} />
        <meshStandardMaterial color="#5b3d27" />
      </mesh>
      <mesh position={[0, 3.25, 0]}>
        <sphereGeometry args={[0.18, 8, 6]} />
        <meshStandardMaterial color="#f4f8ff" />
      </mesh>
      {boards.map((b, i) => (
        <group key={b.text} position={[0, 2.7 - i * 0.55, 0]} rotation={[0, b.angle, 0]}>
          <SignBoard text={b.text} width={2} height={0.42} position={[0, 0, 1.05]} rotation={[0, -Math.PI / 2, 0]} bg="#7a4e2d" />
        </group>
      ))}
    </group>
  );
}

export function FrozenLake({ radius }: { radius: number }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, ICE_Y, 0]} receiveShadow>
        <circleGeometry args={[radius, 64]} />
        <meshStandardMaterial color="#a9d8f5" roughness={0.06} metalness={0.25} transparent opacity={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, ICE_Y + 0.01, 0]}>
        <ringGeometry args={[radius * 0.3, radius * 0.31, 64]} />
        <meshBasicMaterial color="#e6f6ff" transparent opacity={0.35} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, ICE_Y + 0.01, 0]}>
        <ringGeometry args={[radius * 0.62, radius * 0.625, 64]} />
        <meshBasicMaterial color="#e6f6ff" transparent opacity={0.3} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, ICE_Y + 0.02, 0]}>
        <ringGeometry args={[radius - 0.4, radius + 1.2, 64]} />
        <meshStandardMaterial color="#f4f8ff" roughness={1} />
      </mesh>
    </group>
  );
}
