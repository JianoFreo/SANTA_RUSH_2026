import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import { AdditiveBlending, Color, DoubleSide, Object3D, ShaderMaterial, type DirectionalLight } from "three";
import type { Runtime } from "../../../../interface/Game";

const auroraVertex = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.z += sin(p.x * 0.012 + uTime * 0.15) * 30.0 + sin(p.x * 0.031 - uTime * 0.1) * 10.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const auroraFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uLow;
  uniform vec3 uHigh;
  varying vec2 vUv;
  void main() {
    float w1 = sin(vUv.x * 14.0 + uTime * 0.35) * 0.5 + 0.5;
    float w2 = sin(vUv.x * 31.0 - uTime * 0.6 + 1.7) * 0.5 + 0.5;
    float w3 = sin(vUv.x * 5.0 + uTime * 0.12) * 0.5 + 0.5;
    float curtain = pow(w1 * 0.5 + w2 * 0.3 + w3 * 0.2, 2.2);
    float band = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
    float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
    vec3 col = mix(uLow, uHigh, smoothstep(0.1, 0.9, vUv.y));
    gl_FragColor = vec4(col, band * edge * curtain * 0.5);
  }
`;

function Aurora() {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: auroraVertex,
        fragmentShader: auroraFragment,
        uniforms: {
          uTime: { value: 0 },
          uLow: { value: new Color("#3cffb0") },
          uHigh: { value: new Color("#7a5cff") },
        },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        fog: false,
      }),
    [],
  );
  useFrame((_, dt) => {
    material.uniforms.uTime.value += dt;
  });
  return (
    <group position={[0, 0, 0]}>
      <mesh position={[0, 110, -320]} material={material}>
        <planeGeometry args={[620, 90, 120, 1]} />
      </mesh>
      <mesh position={[-180, 95, -260]} rotation={[0, 0.7, 0]} material={material}>
        <planeGeometry args={[360, 70, 80, 1]} />
      </mesh>
    </group>
  );
}

export default function Environment({ runtime }: { runtime: RefObject<Runtime> }) {
  const sun = useRef<DirectionalLight>(null);
  const target = useMemo(() => new Object3D(), []);
  const sky = useRef<Object3D>(null);

  // The moonlight and its shadow frustum follow the player so shadows stay crisp everywhere.
  useFrame((state) => {
    const p = runtime.current.player;
    const focus = state.camera.position;
    const fx = (p.x + focus.x) / 2;
    const fz = (p.z + focus.z) / 2;
    if (sun.current) {
      sun.current.position.set(fx + 40, p.y + 70, fz + 25);
      target.position.set(fx, p.y, fz);
      target.updateMatrixWorld();
    }
    if (sky.current) sky.current.position.set(focus.x, 0, focus.z);
  });

  return (
    <>
      <color attach="background" args={["#0a1530"]} />
      <fog attach="fog" args={["#1a2b52", 60, 290]} />
      <hemisphereLight args={["#a9c1ff", "#3b4a72", 1.25]} />
      <ambientLight intensity={0.25} color="#8fa6e0" />
      <directionalLight
        ref={sun}
        target={target}
        castShadow
        intensity={1.7}
        color="#d6e2ff"
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-camera-near={1}
        shadow-camera-far={200}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      <primitive object={target} />
      <group ref={sky}>
        <Stars radius={300} depth={80} count={4000} factor={6} saturation={0.2} fade speed={0.6} />
        <mesh position={[160, 150, -240]}>
          <sphereGeometry args={[14, 24, 24]} />
          <meshBasicMaterial color="#fff6dc" fog={false} />
        </mesh>
        <mesh position={[160, 150, -240]}>
          <sphereGeometry args={[22, 24, 24]} />
          <meshBasicMaterial color="#fff2c8" transparent opacity={0.12} depthWrite={false} fog={false} />
        </mesh>
        <Aurora />
      </group>
    </>
  );
}
