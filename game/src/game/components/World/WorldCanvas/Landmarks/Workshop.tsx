import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Mesh } from "three";
import { Roof, Window, Wreath } from "./parts";
import SignBoard from "./SignBoard";
import { GiftBox } from "./Toys";

const W = 26;
const D = 16;
const H = 8;
const GIFT_COLORS = ["#c23b67", "#3c7fd8", "#3cb878", "#f0b43c", "#9b5ad8", "#d8573c"];

/** Presents riding a conveyor out of the workshop door: the village is always busy. */
function Conveyor() {
  const gifts = useRef<Array<Group | null>>([]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    gifts.current.forEach((g, i) => {
      if (!g) return;
      const u = ((t * 0.12 + i / 7) % 1) * 14 - 7;
      g.position.x = u;
      g.visible = Math.abs(u) < 6.8;
    });
  });
  return (
    <group position={[0, 0, D / 2 + 2.4]}>
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[15, 0.25, 1.4]} />
        <meshStandardMaterial color="#2c2c34" roughness={0.6} />
      </mesh>
      {[-7, 7].map((x) => (
        <mesh key={x} position={[x, 0.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 1.5, 10]} />
          <meshStandardMaterial color="#8a8a96" metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
      {[-6, -2, 2, 6].map((x) => (
        <mesh key={`l${x}`} position={[x, 0.22, 0]}>
          <boxGeometry args={[0.2, 0.45, 1.2]} />
          <meshStandardMaterial color="#5b3d27" />
        </mesh>
      ))}
      {Array.from({ length: 7 }, (_, i) => (
        <group key={i} ref={(el) => void (gifts.current[i] = el)} position={[0, 0.68, 0]}>
          <GiftBox scale={1.3} rotation={[0, i, 0]} color={GIFT_COLORS[i % GIFT_COLORS.length]} />
        </group>
      ))}
    </group>
  );
}

function Smoke({ position }: { position: [number, number, number] }) {
  const puffs = useRef<Array<Mesh | null>>([]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    puffs.current.forEach((m, i) => {
      if (!m) return;
      const u = (t * 0.25 + i / 5) % 1;
      m.position.set(Math.sin(u * 4 + i) * 0.5 + u * 1.5, u * 7, 0);
      m.scale.setScalar(0.5 + u * 1.6);
      (m.material as { opacity: number }).opacity = 0.45 * (1 - u);
    });
  });
  return (
    <group position={position}>
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={i} ref={(el) => void (puffs.current[i] = el)}>
          <sphereGeometry args={[0.6, 8, 8]} />
          <meshStandardMaterial color="#c9d2e3" transparent opacity={0.4} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

export default function Workshop() {
  return (
    <group>
      <mesh position={[0, -0.4, 0]} receiveShadow castShadow>
        <boxGeometry args={[W + 1.2, 1.6, D + 1.2]} />
        <meshStandardMaterial color="#8d93a3" roughness={1} />
      </mesh>
      <mesh position={[0, H / 2 + 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[W, H, D]} />
        <meshStandardMaterial color="#9c2f2f" roughness={0.85} />
      </mesh>
      {/* timber frame */}
      {[-W / 2, -W / 4, 0, W / 4, W / 2].map((x) => (
        <mesh key={x} position={[x, H / 2 + 0.4, D / 2 + 0.06]}>
          <boxGeometry args={[0.45, H, 0.2]} />
          <meshStandardMaterial color="#4a2f1c" />
        </mesh>
      ))}
      <mesh position={[0, H + 0.3, D / 2 + 0.06]}>
        <boxGeometry args={[W, 0.45, 0.2]} />
        <meshStandardMaterial color="#4a2f1c" />
      </mesh>
      <Roof length={W + 1.6} span={D + 2.4} height={6.5} color="#5a2a22" position={[0, H + 0.4, 0]} />

      {/* door */}
      <mesh position={[0, 3.2, D / 2 + 0.1]}>
        <boxGeometry args={[4.6, 5.6, 0.25]} />
        <meshStandardMaterial color="#5b3420" />
      </mesh>
      <mesh position={[0, 3.2, D / 2 + 0.25]}>
        <boxGeometry args={[0.12, 5.6, 0.05]} />
        <meshStandardMaterial color="#e8b84a" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 3.2, D / 2 + 0.2]}>
        <boxGeometry args={[4.8, 0.14, 0.1]} />
        <meshStandardMaterial color="#e8b84a" metalness={0.6} roughness={0.3} />
      </mesh>
      <Wreath position={[0, 5, D / 2 + 0.3]} />
      <SignBoard text="GRAND TOY WORKSHOP" width={10} height={1.5} position={[0, 7.1, D / 2 + 0.3]} />

      {/* windows */}
      {[-9.5, -5.5, 5.5, 9.5].map((x) => (
        <Window key={x} position={[x, 3.4, D / 2 + 0.06]} size={[1.8, 2.2]} />
      ))}
      {[-4, 0, 4].map((z) =>
        [-1, 1].map((s) => (
          <Window key={`${z}${s}`} position={[s * (W / 2 + 0.06), 3.6, z]} rotation={[0, s * (Math.PI / 2), 0]} size={[1.6, 2]} />
        )),
      )}

      {/* chimney */}
      <mesh position={[8, H + 5, -3]} castShadow>
        <boxGeometry args={[2, 6, 2]} />
        <meshStandardMaterial color="#7b3b2e" roughness={1} />
      </mesh>
      <mesh position={[8, H + 8.1, -3]}>
        <boxGeometry args={[2.3, 0.4, 2.3]} />
        <meshStandardMaterial color="#f4f8ff" />
      </mesh>
      <Smoke position={[8, H + 8.5, -3]} />

      <Conveyor />
      <pointLight position={[0, 4, D / 2 + 4]} color="#ffb867" intensity={40} distance={22} decay={1.6} />
    </group>
  );
}
