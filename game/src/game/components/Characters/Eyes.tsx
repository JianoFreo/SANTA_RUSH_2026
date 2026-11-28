// Glossy eyes with sclera, iris, pupil and a catch-light: the single biggest step
// away from "two black dots". They blink (now and then a double blink) and glance
// around, so a face never reads as frozen. Resting lids always cover part of the eye
// (upper and lower), so nobody stares with a ring of white around the iris.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshPhysicalMaterial, MeshStandardMaterial, type Group } from "three";

interface Props {
  /** Distance between the eyes. */
  spread: number;
  size: number;
  position: [number, number, number];
  iris?: string;
  /** Eyelid colour (the skin). */
  lid?: string;
  /** How far the upper lid hangs over the eye at rest (0 open .. 1 shut). */
  upperLid?: number;
  /** How far the lower lid (cheek) pushes up at rest: higher reads as a smile. */
  lowerLid?: number;
}

const BLINK_S = 0.14;

export default function Eyes({ spread, size, position, iris = "#3b5a7a", lid = "#efbd98", upperLid = 0.3, lowerLid = 0.15 }: Props) {
  const mats = useMemo(
    () => ({
      sclera: new MeshPhysicalMaterial({ color: "#f7f4ef", roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }),
      iris: new MeshStandardMaterial({ color: iris, roughness: 0.3 }),
      pupil: new MeshStandardMaterial({ color: "#0b0b0d", roughness: 0.2 }),
      glint: new MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 1.5 }),
      lid: new MeshStandardMaterial({ color: lid, roughness: 0.6 }),
    }),
    [iris, lid],
  );
  const lids = useRef<Array<Group | null>>([]);
  const lowers = useRef<Array<Group | null>>([]);
  const gazes = useRef<Array<Group | null>>([]);
  // every face keeps its own rhythm
  const state = useRef({ nextBlink: 0.5 + Math.random() * 3, blinkAt: -1, double: false, nextGlance: 1 + Math.random() * 2, gx: 0, gy: 0, tx: 0, ty: 0 });

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const s = state.current;
    if (t >= s.nextBlink) {
      s.blinkAt = t;
      s.double = Math.random() < 0.18;
      s.nextBlink = t + 2.2 + Math.random() * 3.8;
    }
    // 0 open .. 1 shut: fast close, slightly slower open
    let shut = 0;
    const since = t - s.blinkAt;
    const span = s.double ? BLINK_S * 2.3 : BLINK_S;
    if (s.blinkAt >= 0 && since < span) {
      const local = s.double ? (since % (BLINK_S * 1.15)) / BLINK_S : since / BLINK_S;
      shut = local < 0.4 ? local / 0.4 : Math.max(0, 1 - (local - 0.4) / 0.6);
    }
    if (t >= s.nextGlance) {
      const away = Math.random() < 0.6;
      // small, unhurried glances: big darting eyes read as nervous
      s.tx = away ? (Math.random() - 0.5) * 0.4 : 0;
      s.ty = away ? (Math.random() - 0.5) * 0.15 : 0;
      s.nextGlance = t + 1.5 + Math.random() * 3.5;
    }
    const k = 1 - Math.exp(-dt * 14);
    s.gx += (s.tx - s.gx) * k;
    s.gy += (s.ty - s.gy) * k;
    for (const l of lids.current) {
      if (!l) continue;
      l.scale.y = upperLid + (1 - upperLid) * shut;
    }
    // the lower lid rises a touch on a blink, as real ones do
    for (const l of lowers.current) if (l) l.scale.y = lowerLid + 0.12 * shut;
    for (const g of gazes.current) {
      if (!g) continue;
      g.rotation.y = s.gx;
      g.rotation.x = -s.gy;
    }
  });

  return (
    <group position={position}>
      {[-1, 1].map((side, i) => (
        <group key={side} position={[(side * spread) / 2, 0, 0]}>
          <mesh material={mats.sclera} scale={[1, 1.15, 0.7]}>
            <sphereGeometry args={[size, 16, 12]} />
          </mesh>
          {/* iris, pupil and glint turn together like an eyeball */}
          <group ref={(g) => void (gazes.current[i] = g)}>
            <mesh material={mats.iris} position={[0, -size * 0.05, size * 0.6]} scale={[1, 1, 0.4]}>
              <sphereGeometry args={[size * 0.7, 14, 10]} />
            </mesh>
            <mesh material={mats.pupil} position={[0, -size * 0.05, size * 0.75]} scale={[1, 1, 0.4]}>
              <sphereGeometry args={[size * 0.36, 12, 8]} />
            </mesh>
            <mesh material={mats.glint} position={[size * 0.2, size * 0.08, size * 0.84]}>
              <sphereGeometry args={[size * 0.1, 8, 6]} />
            </mesh>
          </group>
          {/* upper lid: hinged above the eye, hangs over its top and drops on a blink */}
          <group position={[0, size * 1.2, 0]}>
            <group ref={(g) => void (lids.current[i] = g)} scale={[1, upperLid, 1]}>
              <mesh material={mats.lid} position={[0, -size * 1.2, 0]} scale={[1.12, 1.3, 0.98]}>
                <sphereGeometry args={[size * 1.02, 16, 12]} />
              </mesh>
            </group>
          </group>
          {/* lower lid: hinged below, pushed up by the cheek */}
          <group position={[0, -size * 1.2, 0]}>
            <group ref={(g) => void (lowers.current[i] = g)} scale={[1, lowerLid, 1]}>
              <mesh material={mats.lid} position={[0, size * 1.2, 0]} scale={[1.1, 1.3, 0.96]}>
                <sphereGeometry args={[size * 1.02, 16, 12]} />
              </mesh>
            </group>
          </group>
        </group>
      ))}
    </group>
  );
}
