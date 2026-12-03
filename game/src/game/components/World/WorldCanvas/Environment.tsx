import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Environment as ImageLight, Stars } from "@react-three/drei";
import { AdditiveBlending, Color, DoubleSide, Object3D, ShaderMaterial, type DirectionalLight, type Mesh } from "three";
import type { Runtime } from "../../../../interface/Game";
import DeepSky from "./DeepSky";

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

const moonVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// A realistic full moon on a billboard, laid out like the real near side as seen from
// the northern hemisphere: the dark maria in their true places (Imbrium, Serenitatis,
// Tranquillitatis, Crisium, Procellarum...), bright young craters (Tycho with its long
// ray system, Copernicus, Kepler, Aristarchus) and speckled grey highlands. A full moon
// is lit almost flat, with only a touch of darkening at the very edge. No glow.
const moonFragment = /* glsl */ `
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 6; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
  // a mare: a soft dark ellipse with ragged, noisy shores
  float mare(vec2 p, vec2 c, vec2 rad, float wobble) {
    vec2 d = (p - c) / rad;
    float e = length(d) + (fbm(p * 6.0 + c * 9.0) - 0.5) * wobble;
    return smoothstep(1.0, 0.65, e);
  }
  // a small bright crater spot
  float spot(vec2 p, vec2 c, float r) {
    return smoothstep(r, r * 0.3, length(p - c));
  }
  // bright ejecta rays streaming out from a crater
  float rays(vec2 p, vec2 c, float reach, float seed) {
    vec2 d = p - c;
    float a = atan(d.y, d.x);
    float l = length(d);
    float streaks = pow(noise(vec2(a * 9.0 + seed, seed)), 6.0) + pow(noise(vec2(a * 23.0 + seed * 3.0, seed)), 8.0) * 0.6;
    return streaks * smoothstep(reach, 0.05, l) * smoothstep(0.02, 0.06, l);
  }
  // tiny craters everywhere: a cellular speckle of bright pits
  float speckle(vec2 s, float scale) {
    vec2 g = floor(s * scale), f = fract(s * scale);
    float best = 1.0;
    for (int y = -1; y <= 1; y++)
      for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y));
        vec2 h = vec2(hash(g + o), hash(g + o + 17.0));
        best = min(best, length(o + h - f) / (0.15 + hash(g + o + 5.0) * 0.35));
      }
    return smoothstep(1.0, 0.0, best);
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0; // the quad just fits the disc
    float r = length(p);
    if (r > 1.0) discard;

    // surface coords on the sphere, so detail squashes towards the limb like a real globe
    float z = sqrt(max(0.0, 1.0 - r * r));
    vec2 s = vec2(atan(p.x, z), asin(clamp(p.y, -1.0, 1.0)));

    // ---- maria (the dark "seas"), placed like the real near side
    float m = 0.0;
    m = max(m, mare(p, vec2(-0.58, 0.05), vec2(0.3, 0.55), 0.55) * 0.85);   // Oceanus Procellarum
    m = max(m, mare(p, vec2(-0.3, 0.42), vec2(0.28, 0.24), 0.35));          // Imbrium
    m = max(m, mare(p, vec2(0.17, 0.42), vec2(0.15, 0.14), 0.3));           // Serenitatis
    m = max(m, mare(p, vec2(0.3, 0.13), vec2(0.2, 0.17), 0.4));             // Tranquillitatis
    m = max(m, mare(p, vec2(0.68, 0.33), vec2(0.1, 0.12), 0.25));           // Crisium
    m = max(m, mare(p, vec2(0.55, -0.12), vec2(0.13, 0.16), 0.4) * 0.9);    // Fecunditatis
    m = max(m, mare(p, vec2(0.34, -0.26), vec2(0.08, 0.08), 0.3) * 0.85);   // Nectaris
    m = max(m, mare(p, vec2(-0.16, -0.33), vec2(0.18, 0.15), 0.45) * 0.8);  // Nubium
    m = max(m, mare(p, vec2(-0.47, -0.33), vec2(0.09, 0.09), 0.3) * 0.85);  // Humorum
    m = max(m, mare(p, vec2(0.02, 0.73), vec2(0.5, 0.07), 0.5) * 0.75);     // Frigoris
    m = max(m, mare(p, vec2(0.02, 0.23), vec2(0.1, 0.08), 0.4) * 0.7);      // Vaporum / Sinus Medii

    // ---- base tones: warm grey highlands, cooler darker basalt seas
    float grain = fbm(s * 9.0);
    float fine = fbm(s * 38.0);
    vec3 highland = vec3(0.80, 0.78, 0.74) * (0.82 + grain * 0.3);
    vec3 basalt = vec3(0.40, 0.40, 0.42) * (0.85 + grain * 0.35);
    vec3 col = mix(highland, basalt, m);
    col *= 0.9 + fine * 0.2;

    // ---- the highlands are saturated with small craters, the seas much less so
    float pits = speckle(s, 26.0) * 0.12 + speckle(s + 3.1, 55.0) * 0.08;
    col += pits * (1.0 - m * 0.7);

    // ---- young bright craters and their rays
    float bright = 0.0;
    bright += spot(p, vec2(-0.1, -0.68), 0.045) * 0.6 + rays(p, vec2(-0.1, -0.68), 0.95, 3.0) * 0.32; // Tycho
    bright += spot(p, vec2(-0.27, 0.15), 0.035) * 0.45 + rays(p, vec2(-0.27, 0.15), 0.35, 7.0) * 0.22; // Copernicus
    bright += spot(p, vec2(-0.52, 0.13), 0.025) * 0.4 + rays(p, vec2(-0.52, 0.13), 0.22, 11.0) * 0.16; // Kepler
    bright += spot(p, vec2(-0.74, 0.38), 0.022) * 0.6;                                                   // Aristarchus
    bright += spot(p, vec2(0.42, -0.55), 0.02) * 0.3;                                                    // Stevinus area
    col += bright * vec3(0.95, 0.94, 0.9);

    // ---- almost flat full-moon lighting: only a slight darkening right at the limb
    col *= mix(0.78, 1.0, pow(z, 0.35));

    // crisp, anti-aliased edge; kept under the bloom threshold (0.85) so post-processing doesn't add a glow
    float aa = fwidth(r) * 1.5;
    float alpha = smoothstep(1.0, 1.0 - aa, r);
    gl_FragColor = vec4(min(col * 0.92, vec3(0.83)), alpha);
  }
`;

function Moon({ position }: { position: [number, number, number] }) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: moonVertex,
        fragmentShader: moonFragment,
        transparent: true,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
    [],
  );
  return (
    <Billboard position={position}>
      {/* disc radius 15; drawn after the stars so they don't shine through it */}
      <mesh material={material} renderOrder={1}>
        <planeGeometry args={[30, 30]} />
      </mesh>
    </Billboard>
  );
}

function Aurora({
  position = [0, 0, 0],
  rotation = 0,
  low = "#3cffb0",
  high = "#7a5cff",
  speed = 1,
}: {
  position?: [number, number, number];
  rotation?: number;
  low?: string;
  high?: string;
  speed?: number;
}) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: auroraVertex,
        fragmentShader: auroraFragment,
        uniforms: {
          uTime: { value: Math.random() * 100 },
          uLow: { value: new Color(low) },
          uHigh: { value: new Color(high) },
        },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        fog: false,
      }),
    [low, high],
  );
  useFrame((_, dt) => {
    material.uniforms.uTime.value += dt * speed;
  });
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 110, -320]} material={material}>
        <planeGeometry args={[620, 90, 120, 1]} />
      </mesh>
      <mesh position={[-180, 95, -260]} rotation={[0, 0.7, 0]} material={material}>
        <planeGeometry args={[360, 70, 80, 1]} />
      </mesh>
    </group>
  );
}

/** Render order for the sky backdrop: well before everything else. */
const SKY_ORDER = -1000;

export default function Environment({
  runtime,
  high,
  deepSky = false,
}: {
  runtime: RefObject<Runtime>;
  high: boolean;
  /** Draw the Milky Way and the Andromeda galaxy (the city sky). */
  deepSky?: boolean;
}) {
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
      // light comes from the moon (north-east, high)
      sun.current.position.set(fx + 55, p.y + 80, fz - 75);
      target.position.set(fx, p.y, fz);
      target.updateMatrixWorld();
    }
    if (sky.current) sky.current.position.set(focus.x, 0, focus.z);
  });

  // The sky is a backdrop: it sits ~300 m out, but the mountains reach much further, so
  // depth testing would draw the galaxies and the moon IN FRONT of distant peaks. Instead
  // every sky object is drawn first (in the opaque pass, negative render order) without
  // touching the depth buffer, and the terrain then simply paints over it.
  useLayoutEffect(() => {
    sky.current?.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.material || o.userData.skyBackdrop) return;
      o.userData.skyBackdrop = true;
      o.renderOrder = SKY_ORDER + o.renderOrder;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        m.depthTest = false;
        m.depthWrite = false;
        m.transparent = false; // keeps it in the opaque pass, drawn before the world
        m.needsUpdate = true;
      }
    });
  }, [deepSky]);

  return (
    <>
      <color attach="background" args={["#0a1530"]} />
      {/* low quality draws a shorter distance (see RENDER_DISTANCE), so the fog closes in to hide the edge */}
      <fogExp2 attach="fog" args={["#1d2e55", high ? 0.0062 : 0.0085]} />
      {/* image-based light from a real night sky: gives every material believable reflections */}
      <ImageLight files="/hdri/night_1k.hdr" environmentIntensity={high ? 0.9 : 0.6} environmentRotation={[0, 1.2, 0]} />
      <hemisphereLight args={["#a9c1ff", "#2b3656", high ? 0.75 : 1.05]} />
      <ambientLight intensity={0.12} color="#8fa6e0" />
      <directionalLight
        ref={sun}
        target={target}
        castShadow
        intensity={2.1}
        color="#d6e2ff"
        shadow-mapSize={high ? [4096, 4096] : [1024, 1024]}
        shadow-radius={high ? 4 : 1}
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
        <Moon position={[160, 150, -240]} />
        {deepSky && <DeepSky />}
        {/* northern aurora, and a second, pinker one over the south side of the village */}
        <Aurora />
        <Aurora rotation={Math.PI} low="#4dffd2" high="#ff5cc8" speed={0.8} />
      </group>
    </>
  );
}
