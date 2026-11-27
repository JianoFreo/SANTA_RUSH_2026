// The portal that opens in the sky past the far (east) end of the runway when a sleigh takes off.
// A swirling disc of light inside a ring of ice; fly through it to reach the city.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Color, DoubleSide, ShaderMaterial, type Group } from "three";

/** The village portal: in the sky beyond the far (east) end of the runway, facing it. */
export const PORTAL = { x: 520, y: 70, z: -4, radius: 13, facing: Math.PI / 2 };

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const fragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uA;
  uniform vec3 uB;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;
    float a = atan(p.y, p.x);
    float swirl = sin(a * 5.0 + r * 14.0 - uTime * 3.0) * 0.5 + 0.5;
    float core = smoothstep(1.0, 0.0, r);
    vec3 col = mix(uA, uB, swirl) * (0.6 + core * 1.6);
    gl_FragColor = vec4(col, smoothstep(1.0, 0.85, r) * (0.55 + swirl * 0.35));
  }
`;

export default function Portal({
  open,
  at = PORTAL,
}: {
  open: boolean;
  at?: { x: number; y: number; z: number; radius: number; facing?: number };
}) {
  const ring = useRef<Group>(null);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: { uTime: { value: 0 }, uA: { value: new Color("#5de0ff") }, uB: { value: new Color("#b07bff") } },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        fog: false,
      }),
    [],
  );
  const scale = useRef(0);

  useFrame((_, dt) => {
    material.uniforms.uTime.value += dt;
    scale.current += ((open ? 1 : 0) - scale.current) * Math.min(1, dt * 1.5);
    if (ring.current) {
      ring.current.scale.setScalar(Math.max(0.001, scale.current));
      ring.current.rotation.z += dt * 0.3;
      ring.current.visible = scale.current > 0.01;
    }
  });

  return (
    <group position={[at.x, at.y, at.z]} rotation={[0, at.facing ?? 0, 0]}>
      <group ref={ring}>
        <mesh material={material}>
          <circleGeometry args={[at.radius, 64]} />
        </mesh>
        <mesh>
          <torusGeometry args={[at.radius, 0.6, 16, 96]} />
          <meshStandardMaterial color="#cfeaff" emissive="#7fd4ff" emissiveIntensity={3} toneMapped={false} />
        </mesh>
        <pointLight color="#8fd8ff" intensity={400} distance={90} decay={1.5} />
      </group>
    </group>
  );
}
