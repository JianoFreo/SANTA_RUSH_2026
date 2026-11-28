// Santa's sleigh: parked by the stable, and the flying version used for every
// player in the air (village -> portal, and over the city).
import ReindeerModel from "../../../Characters/ReindeerModel";
import SantaModel from "../../../Characters/SantaModel";
import type { SantaLook } from "../../../../../interface/Look";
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
  /** This player is flying it right now. */
  taken: boolean;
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

/** The sleigh parked by the stable. Hidden while this player is flying it. */
export default function Sleigh({ parked, lanterns, sackFill, taken }: Props) {
  if (taken) return null;
  return (
    <group position={[parked.x, parked.y, parked.z]} rotation={[0, parked.rotation, 0]}>
      <SleighBody lanterns={lanterns} sackFill={sackFill} />
    </group>
  );
}

/** A sleigh in the air: hull, Santa at the reins and a galloping team. */
export function FlyingSleigh({
  sackFill = 0.5,
  empty = false,
  look,
}: {
  sackFill?: number;
  /** Parked, Santa out walking. */
  empty?: boolean;
  /** The driver's outfit (defaults to this player's). */
  look?: SantaLook;
}) {
  const santaMotion = useMotion();
  return (
    <group>
      <SleighBody lanterns sackFill={sackFill} />
      {!empty && (
        <group position={[0, 1.08, -1.0]}>
          <SantaModel motion={santaMotion} sackFill={0} seated look={look} />
        </group>
      )}
      {[0, 1].map((row) =>
        [-0.9, 0.9].map((x) => (
          <group key={`${row}${x}`} position={[x, 0.2, 5 + row * 2.6]}>
            <ReindeerModel flying harness color={row === 0 ? "#8b5a3c" : "#7a4e33"} seed={row + x} />
          </group>
        )),
      )}
    </group>
  );
}
