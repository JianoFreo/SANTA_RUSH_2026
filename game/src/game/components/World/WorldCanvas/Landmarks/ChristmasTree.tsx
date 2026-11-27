import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, InstancedMesh, Object3D, type Mesh } from "three";
import { mulberry32 } from "../../../../../utils/random";
import { GiftBox, ToyTrainLoop } from "./Toys";

const TIERS = [
  { r: 5.6, h: 5, y: 2 },
  { r: 4.6, h: 4.5, y: 5 },
  { r: 3.6, h: 4, y: 7.8 },
  { r: 2.6, h: 3.5, y: 10.4 },
  { r: 1.6, h: 3, y: 12.7 },
];
const BULB_COLORS = ["#ff4d5e", "#ffd24d", "#4dd2ff", "#7dff8a", "#ff8af0"];

export default function ChristmasTree({ trainDone }: { trainDone: boolean }) {
  const bulbs = useRef<InstancedMesh>(null);
  const star = useRef<Mesh>(null);

  const spots = useMemo(() => {
    const rand = mulberry32(99);
    const out: Array<[number, number, number]> = [];
    TIERS.forEach((tier) => {
      const n = Math.round(tier.r * 7);
      for (let i = 0; i < n; i++) {
        const a = rand() * Math.PI * 2;
        const v = 0.15 + rand() * 0.7; // along the cone surface
        const r = tier.r * (1 - v) * 0.98;
        out.push([Math.cos(a) * r, tier.y + v * tier.h, Math.sin(a) * r]);
      }
    });
    return out;
  }, []);

  useLayoutEffect(() => {
    const o = new Object3D();
    const c = new Color();
    spots.forEach((p, i) => {
      o.position.set(...p);
      o.updateMatrix();
      bulbs.current?.setMatrixAt(i, o.matrix);
      bulbs.current?.setColorAt(i, c.set(BULB_COLORS[i % BULB_COLORS.length]));
    });
    if (bulbs.current) {
      bulbs.current.instanceMatrix.needsUpdate = true;
      if (bulbs.current.instanceColor) bulbs.current.instanceColor.needsUpdate = true;
    }
  }, [spots]);

  // twinkle: rotate colours through the bulbs a few times a second
  const tick = useRef(0);
  useFrame((state, dt) => {
    if (star.current) {
      star.current.rotation.y += dt * 0.8;
      star.current.scale.setScalar(1 + Math.sin(state.clock.elapsedTime * 3) * 0.06);
    }
    tick.current += dt;
    if (tick.current < 0.45 || !bulbs.current) return;
    tick.current = 0;
    const c = new Color();
    const shift = Math.floor(state.clock.elapsedTime * 2.2);
    spots.forEach((_, i) => {
      const on = (i + shift) % 4 !== 0;
      c.set(BULB_COLORS[(i + shift) % BULB_COLORS.length]).multiplyScalar(on ? 1 : 0.15);
      bulbs.current!.setColorAt(i, c);
    });
    if (bulbs.current.instanceColor) bulbs.current.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      <mesh position={[0, 1, 0]} castShadow>
        <cylinderGeometry args={[0.6, 0.8, 2.4, 10]} />
        <meshStandardMaterial color="#5b3d27" />
      </mesh>
      {TIERS.map((t, i) => (
        <mesh key={i} position={[0, t.y + t.h / 2, 0]} rotation={[0, i * 0.5, 0]} castShadow receiveShadow>
          <coneGeometry args={[t.r, t.h, 14]} />
          <meshStandardMaterial color={i % 2 ? "#1f5a3d" : "#1b4d36"} roughness={0.85} flatShading />
        </mesh>
      ))}
      <instancedMesh ref={bulbs} args={[undefined, undefined, spots.length]}>
        <sphereGeometry args={[0.16, 8, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <mesh ref={star} position={[0, 16.3, 0]}>
        <octahedronGeometry args={[0.9, 0]} />
        <meshStandardMaterial color="#ffd24d" emissive="#ffb000" emissiveIntensity={3} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 16.3, 0]} color="#ffd27a" intensity={60} distance={40} decay={1.4} />
      <pointLight position={[0, 4, 0]} color="#ffb867" intensity={50} distance={26} decay={1.5} />

      {/* presents piled under the tree */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = (i / 8) * Math.PI * 2 + 0.3;
        return (
          <GiftBox
            key={i}
            position={[Math.cos(a) * 4.2, 0, Math.sin(a) * 4.2]}
            rotation={[0, a, 0]}
            scale={1.6 + (i % 3) * 0.4}
            color={["#c23b67", "#3c7fd8", "#3cb878", "#f0b43c"][i % 4]}
          />
        );
      })}

      {trainDone && <ToyTrainLoop radius={6.6} y={0} cars={5} />}
    </group>
  );
}
