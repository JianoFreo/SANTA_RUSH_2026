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
import Sculpt from "../../../Characters/sculpt/Sculpt";
import { Suspense as ModelSuspense } from "react";
import GltfCharacter from "../../../Characters/models/GltfCharacter";
import { useModelPresent } from "../../../Characters/models/availability";

interface Props {
  parked: { x: number; y: number; z: number; rotation: number };
  lanterns: boolean;
  sackFill: number;
  flying: boolean;
  runtime: RefObject<Runtime>;
}

/** public/models/sleigh.glb when present, else the sculpted hull. */
function SleighHull() {
  const real = useModelPresent("sleigh");
  if (!real) return <Sculpt id="sleigh" />;
  return (
    <ModelSuspense fallback={<Sculpt id="sleigh" />}>
      <GltfCharacter slot="sleigh" />
    </ModelSuspense>
  );
}

function SleighBody({ lanterns, sackFill }: { lanterns: boolean; sackFill: number }) {
  return (
    <group>
      {/* one sculpted surface: lacquered hull, scrolls, back rest, gold runners */}
      <SleighHull />
      {/* cargo: the same burlap sack Santa carries, growing with the gift count */}
      <group position={[0, 1.95, -0.55]} scale={0.75 + sackFill * 0.6}>
        <Sculpt id="santaSack" />
        {sackFill > 0.3 && <GiftBox position={[0.75, -0.35, 0.45]} scale={1.4} color="#3c7fd8" />}
        {sackFill > 0.6 && <GiftBox position={[-0.75, -0.4, 0.5]} scale={1.2} color="#3cb878" />}
      </group>
      {/* lanterns on the dash */}
      {[-1.08, 1.08].map((x) => (
        <group key={x} position={[x, 2.55, 1.25]}>
          <mesh position={[0, -0.3, 0]}>
            <cylinderGeometry args={[0.025, 0.03, 0.6, 10]} />
            <meshStandardMaterial color="#c9a14a" metalness={1} roughness={0.3} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.16, 20, 16]} />
            <meshPhysicalMaterial
              color={lanterns ? "#ffe08a" : "#8a8f99"}
              emissive={lanterns ? "#ffb000" : "#000000"}
              emissiveIntensity={lanterns ? 4 : 0}
              roughness={0.1}
              transmission={lanterns ? 0 : 0.6}
              transparent
              opacity={lanterns ? 1 : 0.7}
            />
          </mesh>
          <mesh position={[0, 0.17, 0]}>
            <coneGeometry args={[0.12, 0.12, 16]} />
            <meshStandardMaterial color="#c9a14a" metalness={1} roughness={0.3} />
          </mesh>
        </group>
      ))}
      {lanterns && <pointLight position={[0, 2.6, 1.4]} color="#ffcf6a" intensity={18} distance={12} decay={1.6} />}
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
        <group position={[0, 1.08, -1.0]}>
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
