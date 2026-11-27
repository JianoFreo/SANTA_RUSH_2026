// Santa's sleigh. Parked by the stable; in the finale it lifts off with a team and
// circles the valley, writing its position to runtime.sleigh for the chase camera.
import { useEffect, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { Runtime } from "../../../../../interface/Game";
import ReindeerModel from "../../../Characters/ReindeerModel";
import SantaModel from "../../../Characters/SantaModel";
import { useMotion } from "../../../Characters/motion";
import { GiftBox } from "./Toys";

interface Props {
  parked: { x: number; y: number; z: number; rotation: number };
  lanterns: boolean;
  sackFill: number;
  flying: boolean;
  runtime: RefObject<Runtime>;
}

function SleighBody({ lanterns, sackFill }: { lanterns: boolean; sackFill: number }) {
  return (
    <group>
      {/* runners */}
      {[-0.95, 0.95].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.12, 0]} castShadow>
            <boxGeometry args={[0.12, 0.12, 5.2]} />
            <meshStandardMaterial color="#e8b84a" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.75, 2.6]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.65, 0.07, 6, 14, Math.PI]} />
            <meshStandardMaterial color="#e8b84a" metalness={0.7} roughness={0.3} />
          </mesh>
          {[-1.6, 0, 1.6].map((z) => (
            <mesh key={z} position={[0, 0.45, z]}>
              <boxGeometry args={[0.1, 0.6, 0.1]} />
              <meshStandardMaterial color="#e8b84a" metalness={0.7} roughness={0.3} />
            </mesh>
          ))}
        </group>
      ))}
      {/* body */}
      <mesh position={[0, 1.25, -0.3]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 1.1, 3.8]} />
        <meshStandardMaterial color="#b3202a" roughness={0.45} />
      </mesh>
      <mesh position={[0, 2, -1.9]} castShadow>
        <boxGeometry args={[2.3, 1.6, 0.6]} />
        <meshStandardMaterial color="#b3202a" roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.85, 1.35]} rotation={[0.5, 0, 0]} castShadow>
        <boxGeometry args={[2.3, 0.9, 0.4]} />
        <meshStandardMaterial color="#b3202a" roughness={0.45} />
      </mesh>
      {[-1.17, 1.17].map((x) => (
        <mesh key={x} position={[x, 1.25, -0.3]}>
          <boxGeometry args={[0.05, 0.7, 3.4]} />
          <meshStandardMaterial color="#e8b84a" metalness={0.7} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 1.85, -1.2]}>
        <boxGeometry args={[2.1, 0.25, 1]} />
        <meshStandardMaterial color="#2f5a3a" />
      </mesh>
      {/* cargo: grows with the sack */}
      <group position={[0, 1.8, -0.4]} scale={0.6 + sackFill * 0.9}>
        <mesh castShadow>
          <sphereGeometry args={[0.8, 14, 12]} />
          <meshStandardMaterial color="#8b6a43" roughness={1} />
        </mesh>
        {sackFill > 0.3 && <GiftBox position={[0.7, 0.2, 0.5]} scale={1.4} color="#3c7fd8" />}
        {sackFill > 0.6 && <GiftBox position={[-0.7, 0.1, 0.6]} scale={1.2} color="#3cb878" />}
      </group>
      {/* lanterns */}
      {[-1.1, 1.1].map((x) => (
        <group key={x} position={[x, 2.4, 1.5]}>
          <mesh position={[0, -0.3, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 0.6, 5]} />
            <meshStandardMaterial color="#2a2a33" />
          </mesh>
          <mesh>
            <boxGeometry args={[0.3, 0.4, 0.3]} />
            <meshStandardMaterial
              color={lanterns ? "#ffe08a" : "#555a66"}
              emissive={lanterns ? "#ffb000" : "#000000"}
              emissiveIntensity={lanterns ? 4 : 0}
            />
          </mesh>
        </group>
      ))}
      {lanterns && <pointLight position={[0, 2.6, 1.6]} color="#ffcf6a" intensity={18} distance={12} decay={1.6} />}
    </group>
  );
}

export default function Sleigh({ parked, lanterns, sackFill, flying, runtime }: Props) {
  const group = useRef<Group>(null);
  const team = useRef<Group>(null);
  const started = useRef<number | null>(null);
  const santaMotion = useMotion();

  useEffect(() => {
    started.current = null;
  }, [flying]);

  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    if (!flying) {
      g.position.set(parked.x, parked.y, parked.z);
      g.rotation.set(0, parked.rotation, 0);
      runtime.current.sleigh = { x: parked.x, y: parked.y, z: parked.z, heading: parked.rotation };
      if (team.current) team.current.visible = false;
      return;
    }
    if (team.current) team.current.visible = true;
    if (started.current === null) started.current = state.clock.elapsedTime;
    const s = state.clock.elapsedTime - started.current;

    // circle the valley; ease in from the parked spot over the first 6 seconds
    const R = 75;
    const w = 0.12;
    const a = s * w;
    const cx = Math.cos(a) * R;
    const cz = Math.sin(a) * R;
    const cy = 42 + Math.sin(s * 0.5) * 4;
    const k = Math.min(1, s / 6);
    const ease = k * k * (3 - 2 * k);
    const x = parked.x + (cx - parked.x) * ease;
    const z = parked.z + (cz - parked.z) * ease;
    const y = parked.y + (cy - parked.y) * ease;

    const heading = Math.atan2(-Math.sin(a), Math.cos(a)) * ease + parked.rotation * (1 - ease);
    g.position.set(x, y, z);
    g.rotation.set(-0.08 * ease, heading, 0.25 * ease);
    runtime.current.sleigh = { x, y, z, heading };
  });

  return (
    <group ref={group}>
      <SleighBody lanterns={lanterns || flying} sackFill={sackFill} />
      {flying && (
        <group position={[0, 0.6, -0.6]}>
          <SantaModel motion={santaMotion} sackFill={0} seated />
        </group>
      )}
      <group ref={team} visible={false}>
        {[0, 1].map((row) =>
          [-0.9, 0.9].map((x) => (
            <group key={`${row}${x}`} position={[x, 0.2, 5 + row * 2.6]}>
              <ReindeerModel flying harness color={row === 0 ? "#8b5a3c" : "#7a4e33"} seed={row + x} />
            </group>
          )),
        )}
      </group>
    </group>
  );
}
