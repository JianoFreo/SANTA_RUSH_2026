// Building blocks shared by every landmark in this folder.
import { useMemo } from "react";
import { ExtrudeGeometry, Shape } from "three";

/** Triangular prism roof. Ridge runs along X; `span` is the depth it covers on Z. */
export function Roof({
  length,
  span,
  height,
  color,
  position = [0, 0, 0],
  snow = true,
}: {
  length: number;
  span: number;
  height: number;
  color: string;
  position?: [number, number, number];
  snow?: boolean;
}) {
  const geometry = useMemo(() => {
    const s = new Shape();
    s.moveTo(-span / 2, 0);
    s.lineTo(span / 2, 0);
    s.lineTo(0, height);
    s.closePath();
    const g = new ExtrudeGeometry(s, { depth: length, bevelEnabled: false });
    g.translate(0, 0, -length / 2);
    g.rotateY(Math.PI / 2);
    return g;
  }, [length, span, height]);

  return (
    <group position={position}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.85} flatShading />
      </mesh>
      {snow && (
        <mesh geometry={geometry} position={[0, 0.18, 0]} scale={[1.02, 0.96, 0.9]} castShadow>
          <meshStandardMaterial color="#f4f8ff" roughness={1} flatShading />
        </mesh>
      )}
    </group>
  );
}

export function Window({
  position,
  rotation = [0, 0, 0],
  size = [1, 1.2],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  size?: [number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <boxGeometry args={[size[0] + 0.2, size[1] + 0.2, 0.1]} />
        <meshStandardMaterial color="#f4f8ff" />
      </mesh>
      <mesh position={[0, 0, 0.04]}>
        <boxGeometry args={[size[0], size[1], 0.08]} />
        <meshStandardMaterial color="#ffd27a" emissive="#ffa940" emissiveIntensity={2.2} />
      </mesh>
      <mesh position={[0, 0, 0.09]}>
        <boxGeometry args={[0.07, size[1], 0.02]} />
        <meshStandardMaterial color="#4a2f1c" />
      </mesh>
      <mesh position={[0, 0, 0.09]}>
        <boxGeometry args={[size[0], 0.07, 0.02]} />
        <meshStandardMaterial color="#4a2f1c" />
      </mesh>
    </group>
  );
}

export function Wreath({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh>
        <torusGeometry args={[0.38, 0.12, 8, 18]} />
        <meshStandardMaterial color="#1f5a3a" roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.36, 0.08]}>
        <sphereGeometry args={[0.1, 8, 8]} />
        <meshStandardMaterial color="#c62828" />
      </mesh>
    </group>
  );
}
