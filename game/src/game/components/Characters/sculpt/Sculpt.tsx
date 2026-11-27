// Renders one sculpted piece (built in a worker; appears as soon as it is ready).
import { useSculpt } from "./library";
import type { SculptId } from "./recipes";
import { regionMaterial } from "./regionMaterials";
import type { Region } from "./sdf";

interface Props {
  id: SculptId;
  position?: [number, number, number];
  rotation?: [number, number, number];
  /** Use [-1, 1, 1] to mirror a right limb into a left one. */
  scale?: number | [number, number, number];
  shadow?: boolean;
  /** Outfit colour per region, multiplied into the vertex colours. */
  tint?: Partial<Record<Region, string>>;
}

export default function Sculpt({ id, position, rotation, scale, shadow = true, tint }: Props) {
  const geometries = useSculpt(id);
  if (!geometries) return null;
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {(Object.keys(geometries) as Region[]).map((region) => (
        <mesh
          key={region}
          geometry={geometries[region]}
          material={regionMaterial(region, tint?.[region])}
          castShadow={shadow}
          receiveShadow
        />
      ))}
    </group>
  );
}
