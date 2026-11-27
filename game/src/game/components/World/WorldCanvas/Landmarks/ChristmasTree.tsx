import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, Color, DoubleSide, InstancedMesh, MeshStandardMaterial, Object3D, type Mesh } from "three";
import { mulberry32 } from "../../../../../utils/random";
import { buildPine } from "../../../../../utils/treeGeometry";
import { GiftBox, ToyTrainLoop } from "./Toys";

/** The plaza tree is the forest fir grown to twice the size. */
const SCALE = 2.05;
const BULB_COLORS = ["#ff4d5e", "#ffd24d", "#4dd2ff", "#7dff8a", "#ff8af0"];

export default function ChristmasTree({ trainDone }: { trainDone: boolean }) {
  const bulbs = useRef<InstancedMesh>(null);
  const star = useRef<Mesh>(null);

  const pine = useMemo(() => buildPine(42, true, 0.3), []);
  const needles = useMemo(() => new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide }), []);

  // hang bulbs on real branch vertices (outer half of each tier), nudged outward
  const spots = useMemo(() => {
    const rand = mulberry32(99);
    const pos = pine.foliage.attributes.position as BufferAttribute;
    const out: Array<[number, number, number]> = [];
    for (let i = 0; i < pos.count && out.length < 170; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (y < 1.8 || Math.hypot(x, z) < 0.6 || rand() > 0.28) continue;
      out.push([x * SCALE * 1.04, y * SCALE - 0.05, z * SCALE * 1.04]);
    }
    return out;
  }, [pine]);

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
      <mesh geometry={pine.foliage} material={needles} scale={SCALE} castShadow receiveShadow />
      <instancedMesh ref={bulbs} args={[undefined, undefined, spots.length]}>
        <sphereGeometry args={[0.13, 10, 10]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <mesh ref={star} position={[0, pine.top * SCALE + 0.4, 0]}>
        <octahedronGeometry args={[0.9, 0]} />
        <meshStandardMaterial color="#ffd24d" emissive="#ffb000" emissiveIntensity={3} toneMapped={false} />
      </mesh>
      <pointLight position={[0, pine.top * SCALE + 0.4, 0]} color="#ffd27a" intensity={60} distance={40} decay={1.4} />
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
