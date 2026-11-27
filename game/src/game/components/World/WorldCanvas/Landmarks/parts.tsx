// Building blocks shared by every landmark in this folder.
import { useLayoutEffect, useMemo, useRef } from "react";
import { ConeGeometry, ExtrudeGeometry, InstancedMesh, Object3D, Shape, type Material } from "three";
import { mulberry32 } from "../../../../../utils/random";
import { ice, metricBox, slate, snowCover } from "../../surfaces";

type V3 = [number, number, number];

/** Box with real-scale texture mapping. */
export function MBox({
  size,
  material,
  position,
  rotation,
  shadow = true,
}: {
  size: V3;
  material: Material;
  position?: V3;
  rotation?: V3;
  shadow?: boolean;
}) {
  return (
    <mesh
      geometry={metricBox(size[0], size[1], size[2])}
      material={material}
      position={position}
      rotation={rotation}
      castShadow={shadow}
      receiveShadow
    />
  );
}

const icicleGeo = new ConeGeometry(0.06, 1, 6, 1);
icicleGeo.rotateX(Math.PI);
icicleGeo.translate(0, -0.5, 0);

/** A row of icicles hanging from both eaves of a roof. */
function Icicles({ length, span, seed }: { length: number; span: number; seed: number }) {
  const ref = useRef<InstancedMesh>(null);
  const spots = useMemo(() => {
    const rand = mulberry32(seed);
    const out: Array<{ x: number; z: number; len: number; w: number }> = [];
    for (const side of [-1, 1]) {
      for (let x = -length / 2 + 0.2; x < length / 2 - 0.2; x += 0.22 + rand() * 0.3) {
        if (rand() < 0.25) continue;
        out.push({ x, z: (side * span) / 2, len: 0.15 + Math.pow(rand(), 2) * 0.9, w: 0.6 + rand() * 0.8 });
      }
    }
    return out;
  }, [length, span, seed]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new Object3D();
    spots.forEach((s, i) => {
      o.position.set(s.x, 0.02, s.z);
      o.scale.set(s.w, s.len, s.w);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [spots]);

  return <instancedMesh ref={ref} args={[icicleGeo, ice(), spots.length]} />;
}

/** Bow a roof down in the middle of its ridge; the eaves stay put. */
function sagRidge(g: ExtrudeGeometry, length: number, height: number, sag: number) {
  if (!sag) return;
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = Math.min(1, Math.abs((2 * pos.getX(i)) / length));
    const up = Math.max(0, pos.getY(i)) / height;
    pos.setY(i, pos.getY(i) - sag * (1 - u * u) * up);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
}

/** Triangular prism roof with slate relief, a snow blanket and icicles. Ridge runs along X. */
export function Roof({
  length,
  span,
  height,
  color,
  position = [0, 0, 0],
  snow = true,
  icicles = true,
  sag = 0,
}: {
  length: number;
  span: number;
  height: number;
  color: string;
  position?: V3;
  snow?: boolean;
  icicles?: boolean;
  /** How far the ridge sags in the middle (old roofs settle), in metres. */
  sag?: number;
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
    sagRidge(g, length, height, sag);
    return g;
  }, [length, span, height, sag]);

  // snow blanket: a thicker, softer prism that stops short of the eaves
  const blanket = useMemo(() => {
    const s = new Shape();
    const w = span / 2 - 0.35;
    const h = height * (w / (span / 2));
    s.moveTo(-w, height - h);
    s.quadraticCurveTo(-w * 0.5, height - h * 0.42, 0, height + 0.32);
    s.quadraticCurveTo(w * 0.5, height - h * 0.42, w, height - h);
    s.lineTo(0, height - h * 0.2);
    s.closePath();
    const g = new ExtrudeGeometry(s, {
      depth: length + 0.2,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.1,
      bevelSegments: 3,
      curveSegments: 10,
    });
    g.translate(0, 0.06, -(length + 0.2) / 2);
    g.rotateY(Math.PI / 2);
    sagRidge(g, length, height, sag);
    return g;
  }, [length, span, height, sag]);

  return (
    <group position={position}>
      <mesh geometry={geometry} material={slate(color)} castShadow receiveShadow />
      {snow && <mesh geometry={blanket} material={snowCover()} castShadow receiveShadow />}
      {icicles && <Icicles length={length} span={span} seed={Math.round(length * 7 + span * 3)} />}
    </group>
  );
}

export function Window({
  position,
  rotation = [0, 0, 0],
  size = [1, 1.2],
}: {
  position: V3;
  rotation?: V3;
  size?: [number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      {/* frame: four rails around the opening (a solid box would hide the glow) */}
      {[
        [0, size[1] / 2 + 0.06, size[0] + 0.24, 0.12],
        [0, -size[1] / 2 - 0.06, size[0] + 0.24, 0.12],
        [size[0] / 2 + 0.06, 0, 0.12, size[1]],
        [-size[0] / 2 - 0.06, 0, 0.12, size[1]],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0.06]} castShadow>
          <boxGeometry args={[w, h, 0.14]} />
          <meshStandardMaterial color="#e9e2d4" roughness={0.7} />
        </mesh>
      ))}
      {/* sill with a little snow on it */}
      <mesh position={[0, -size[1] / 2 - 0.14, 0.12]} castShadow>
        <boxGeometry args={[size[0] + 0.4, 0.08, 0.3]} />
        <meshStandardMaterial color="#e9e2d4" roughness={0.7} />
      </mesh>
      <mesh position={[0, -size[1] / 2 - 0.07, 0.12]} scale={[1, 0.5, 1]}>
        <capsuleGeometry args={[0.07, size[0] + 0.15, 4, 8]} />
        <meshStandardMaterial color="#f6f9ff" roughness={1} />
      </mesh>
      {/* warm interior glow behind the glass */}
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[size[0], size[1]]} />
        <meshStandardMaterial color="#ffcf7a" emissive="#ff9e3d" emissiveIntensity={2.6} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.05]}>
        <planeGeometry args={[size[0], size[1]]} />
        <meshPhysicalMaterial color="#ffffff" roughness={0.05} transparent opacity={0.18} clearcoat={1} />
      </mesh>
      <mesh position={[0, 0, 0.07]}>
        <boxGeometry args={[0.06, size[1], 0.03]} />
        <meshStandardMaterial color="#3c2a1c" />
      </mesh>
      <mesh position={[0, 0, 0.07]}>
        <boxGeometry args={[size[0], 0.06, 0.03]} />
        <meshStandardMaterial color="#3c2a1c" />
      </mesh>
    </group>
  );
}

export function Wreath({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <torusGeometry args={[0.38, 0.13, 12, 28]} />
        <meshStandardMaterial color="#1b4a30" roughness={0.95} />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0.1]}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshStandardMaterial color="#c41e2a" roughness={0.3} />
          </mesh>
        );
      })}
      <mesh position={[0, -0.4, 0.1]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[0.18, 0.18, 0.06]} />
        <meshStandardMaterial color="#b3202a" roughness={0.5} />
      </mesh>
    </group>
  );
}
