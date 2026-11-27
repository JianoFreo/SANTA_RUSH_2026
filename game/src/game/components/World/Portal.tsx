// The portal that opens in the sky past the far (east) end of the runway when a sleigh takes off.
// A translucent swirling vortex inside a ring of ice, with orbiting shards, a soft halo and
// sparks spiralling into the centre; fly through it to reach the city.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  ShaderMaterial,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
  type PointLight,
} from "three";

/** The village portal: in the sky beyond the far (east) end of the runway, facing it. */
export const PORTAL = { x: 430, y: 70, z: -4, radius: 13, facing: Math.PI / 2 };

const COLOR_A = "#5de0ff";
const COLOR_B = "#b07bff";
const SHARDS = 14;
const SPARKS = 220;

const planeVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// translucent vortex: noisy spiral arms over a nearly clear centre, bright at the rim
const vortexFragment = /* glsl */ `
  uniform float uTime;
  uniform float uOpen;
  uniform vec3 uA;
  uniform vec3 uB;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }

  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);

    // twist the polar coords so the noise is dragged into a spiral
    float twist = a + (1.0 - r) * 4.0 + uTime * 0.9;
    vec2 q = vec2(cos(twist), sin(twist)) * (r * 3.0 + 0.5);
    float n = fbm(q + vec2(uTime * 0.25, -uTime * 0.2));

    float arms = sin(a * 4.0 + log(r + 0.05) * 7.0 - uTime * 2.4) * 0.5 + 0.5;
    arms = pow(arms, 2.5);
    float rim = smoothstep(0.55, 0.97, r) * smoothstep(1.0, 0.94, r);
    float core = smoothstep(0.35, 0.0, r);
    float edge = smoothstep(1.0, 0.9, r);

    // ripple that rolls outward while the portal opens
    float ripple = smoothstep(0.08, 0.0, abs(r - uOpen * 1.1)) * (1.0 - uOpen);

    vec3 col = mix(uA, uB, clamp(n * 1.4 + arms * 0.4 - 0.2, 0.0, 1.0));
    col += vec3(0.9, 0.97, 1.0) * (core * 0.6 + rim * 0.8 + ripple * 1.5);

    float alpha = (arms * 0.35 + n * 0.25 + rim * 0.7 + core * 0.25 + ripple) * edge;
    alpha *= 0.55 + 0.45 * smoothstep(0.0, 0.6, r); // the middle stays see-through
    gl_FragColor = vec4(col, alpha * 0.75);
  }
`;

// soft glow around the outside of the ring
const haloFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uA;
  uniform vec3 uB;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;
    float a = atan(p.y, p.x);
    float band = smoothstep(0.45, 0.62, r) * smoothstep(1.0, 0.62, r);
    float flicker = 0.75 + 0.25 * sin(a * 6.0 - uTime * 1.7) * sin(a * 3.0 + uTime * 1.1);
    float pulse = 0.85 + 0.15 * sin(uTime * 2.2);
    vec3 col = mix(uA, uB, 0.5 + 0.5 * sin(a + uTime * 0.6));
    gl_FragColor = vec4(col, band * flicker * pulse * 0.35);
  }
`;

// sparks spiralling inward; their motion is computed on the GPU from a per-spark seed
const sparkVertex = /* glsl */ `
  uniform float uTime;
  uniform float uRadius;
  uniform float uScale;
  attribute vec3 aSeed; // angle, phase, speed
  varying float vFade;
  varying float vMix;
  void main() {
    float life = fract(uTime * aSeed.z + aSeed.y);
    float r = uRadius * mix(1.7, 0.05, life);
    float ang = aSeed.x + life * 5.5;
    vec3 pos = vec3(cos(ang) * r, sin(ang) * r, sin(life * 3.14159) * 2.5 * (aSeed.y - 0.5));
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uScale * (0.6 + aSeed.y) * (1.0 - life * 0.6) / -mv.z;
    vFade = smoothstep(0.0, 0.15, life) * smoothstep(1.0, 0.75, life);
    vMix = aSeed.y;
  }
`;
const sparkFragment = /* glsl */ `
  uniform vec3 uA;
  uniform vec3 uB;
  varying float vFade;
  varying float vMix;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float glow = smoothstep(0.5, 0.0, d);
    vec3 col = mix(uA, uB, vMix) + vec3(0.6) * smoothstep(0.2, 0.0, d);
    gl_FragColor = vec4(col, glow * vFade);
  }
`;

function glowMaterial(fragmentShader: string, vertexShader = planeVertex, extra: Record<string, { value: unknown }> = {}) {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uA: { value: new Color(COLOR_A) },
      uB: { value: new Color(COLOR_B) },
      ...extra,
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    fog: false,
  });
}

/** Ease towards the target with a little overshoot, so the portal "pops" open. */
function springStep(state: { x: number; v: number }, target: number, dt: number) {
  const k = 38;
  const damping = 7;
  state.v += (target - state.x) * k * dt - state.v * damping * dt;
  state.x += state.v * dt;
}

export default function Portal({
  open,
  at = PORTAL,
}: {
  open: boolean;
  at?: { x: number; y: number; z: number; radius: number; facing?: number };
}) {
  const R = at.radius;
  const root = useRef<Group>(null);
  const vortexMesh = useRef<Mesh>(null);
  const innerRing = useRef<Mesh>(null);
  const outerRing = useRef<Mesh>(null);
  const shards = useRef<Group>(null);
  const light = useRef<PointLight>(null);
  const iceMat = useRef<MeshStandardMaterial>(null);

  const vortex = useMemo(() => glowMaterial(vortexFragment), []);
  const halo = useMemo(() => glowMaterial(haloFragment), []);
  const sparkMat = useMemo(
    () => glowMaterial(sparkFragment, sparkVertex, { uRadius: { value: R }, uScale: { value: 260 } }),
    [R],
  );
  const sparkGeo = useMemo(() => {
    const g = new BufferGeometry();
    const seeds = new Float32Array(SPARKS * 3);
    for (let i = 0; i < SPARKS; i++) {
      seeds[i * 3] = Math.random() * Math.PI * 2;
      seeds[i * 3 + 1] = Math.random();
      seeds[i * 3 + 2] = 0.18 + Math.random() * 0.3;
    }
    g.setAttribute("position", new BufferAttribute(new Float32Array(SPARKS * 3), 3));
    g.setAttribute("aSeed", new BufferAttribute(seeds, 3));
    return g;
  }, []);
  const shardLayout = useMemo(
    () =>
      Array.from({ length: SHARDS }, (_, i) => ({
        angle: (i / SHARDS) * Math.PI * 2,
        length: 2.2 + ((i * 7) % 5) * 0.55,
        bob: i * 1.3,
      })),
    [],
  );

  const spring = useRef({ x: 0, v: 0 });
  const opened = useRef(0); // 0..1 progress used for the opening ripple

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    dt = Math.min(dt, 0.05);
    springStep(spring.current, open ? 1 : 0, dt);
    const s = Math.max(0, spring.current.x);
    opened.current = open ? Math.min(1, opened.current + dt * 0.8) : 0;

    for (const m of [vortex, halo, sparkMat]) m.uniforms.uTime.value = t;
    vortex.uniforms.uOpen.value = opened.current;

    if (root.current) {
      root.current.visible = s > 0.01;
      root.current.scale.setScalar(Math.max(0.001, s));
    }
    if (vortexMesh.current) vortexMesh.current.rotation.z = -t * 0.15;
    if (innerRing.current) innerRing.current.rotation.set(Math.sin(t * 0.7) * 0.25, Math.cos(t * 0.5) * 0.25, t * 0.8);
    if (outerRing.current) outerRing.current.rotation.z = -t * 0.25;
    if (shards.current) {
      shards.current.rotation.z = t * 0.2;
      shards.current.children.forEach((c, i) => {
        const l = shardLayout[i];
        const out = R + 1.6 + Math.sin(t * 1.6 + l.bob) * 0.5;
        c.position.set(Math.cos(l.angle) * out, Math.sin(l.angle) * out, Math.sin(t * 1.1 + l.bob) * 0.6);
        c.rotation.y = t * 1.5 + l.bob;
      });
    }
    const pulse = 0.85 + 0.15 * Math.sin(t * 2.2);
    if (light.current) light.current.intensity = 400 * pulse * s;
    if (iceMat.current) iceMat.current.emissiveIntensity = 2.2 + Math.sin(t * 2.2) * 0.8;
  });

  return (
    <group position={[at.x, at.y, at.z]} rotation={[0, at.facing ?? 0, 0]}>
      <group ref={root}>
        {/* translucent swirling vortex */}
        <mesh ref={vortexMesh} material={vortex} renderOrder={1}>
          <circleGeometry args={[R, 96]} />
        </mesh>
        {/* soft halo behind the ring */}
        <mesh material={halo} renderOrder={0}>
          <planeGeometry args={[R * 3.2, R * 3.2]} />
        </mesh>
        {/* sparks spiralling in */}
        <points geometry={sparkGeo} material={sparkMat} frustumCulled={false} renderOrder={2} />

        {/* main ice ring, slightly see-through */}
        <mesh>
          <torusGeometry args={[R, 0.55, 20, 128]} />
          <meshStandardMaterial
            ref={iceMat}
            color="#cfeaff"
            emissive="#7fd4ff"
            emissiveIntensity={2.5}
            transparent
            opacity={0.7}
            roughness={0.15}
            metalness={0.1}
            toneMapped={false}
          />
        </mesh>
        {/* thin wobbling inner ring */}
        <mesh ref={innerRing}>
          <torusGeometry args={[R * 0.9, 0.08, 8, 128]} />
          <meshBasicMaterial color={COLOR_A} transparent opacity={0.55} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
        {/* dashed outer ring turning the other way */}
        <mesh ref={outerRing}>
          <torusGeometry args={[R * 1.18, 0.12, 6, 48, Math.PI * 1.6]} />
          <meshBasicMaterial color={COLOR_B} transparent opacity={0.45} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
        {/* orbiting ice shards */}
        <group ref={shards}>
          {shardLayout.map((l, i) => (
            <mesh key={i} rotation={[0, 0, l.angle - Math.PI / 2]}>
              <octahedronGeometry args={[0.45 * (l.length / 2.2), 0]} />
              <meshStandardMaterial
                color="#e6f6ff"
                emissive={i % 2 ? COLOR_A : COLOR_B}
                emissiveIntensity={1.8}
                transparent
                opacity={0.75}
                roughness={0.1}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>
        <pointLight ref={light} color="#8fd8ff" intensity={400} distance={90} decay={1.5} />
      </group>
    </group>
  );
}
