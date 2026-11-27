// Glossy eyes with sclera, iris, pupil and a catch-light: the single biggest step
// away from "two black dots".
import { useMemo } from "react";
import { MeshPhysicalMaterial, MeshStandardMaterial } from "three";

interface Props {
  /** Distance between the eyes. */
  spread: number;
  size: number;
  position: [number, number, number];
  iris?: string;
}

export default function Eyes({ spread, size, position, iris = "#3b5a7a" }: Props) {
  const mats = useMemo(
    () => ({
      sclera: new MeshPhysicalMaterial({ color: "#f7f4ef", roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }),
      iris: new MeshStandardMaterial({ color: iris, roughness: 0.3 }),
      pupil: new MeshStandardMaterial({ color: "#0b0b0d", roughness: 0.2 }),
      glint: new MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 1.5 }),
    }),
    [iris],
  );
  return (
    <group position={position}>
      {[-1, 1].map((s) => (
        <group key={s} position={[(s * spread) / 2, 0, 0]}>
          <mesh material={mats.sclera} scale={[1, 1.15, 0.7]}>
            <sphereGeometry args={[size, 16, 12]} />
          </mesh>
          <mesh material={mats.iris} position={[0, -size * 0.05, size * 0.62]} scale={[1, 1, 0.4]}>
            <sphereGeometry args={[size * 0.6, 14, 10]} />
          </mesh>
          <mesh material={mats.pupil} position={[0, -size * 0.05, size * 0.75]} scale={[1, 1, 0.4]}>
            <sphereGeometry args={[size * 0.32, 12, 8]} />
          </mesh>
          <mesh material={mats.glint} position={[size * 0.22, size * 0.22, size * 0.82]}>
            <sphereGeometry args={[size * 0.12, 8, 6]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
