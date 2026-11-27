// Deep sky over the city: the Milky Way arching across the sky with dark dust lanes,
// and the Andromeda galaxy (with its little companions) plus Triangulum hanging in it.
// Lives in the sky group, so it stays at "infinity" around the camera. Everything is kept
// faint, well under the bloom threshold, so it reads as a soft glow behind the stars.
import { useLayoutEffect, useMemo, useRef } from "react";
import { AdditiveBlending, BackSide, DoubleSide, ShaderMaterial, Vector3, type Mesh, type Side } from "three";

const NOISE = /* glsl */ `
  float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), u.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), u.x), u.y),
      mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), u.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), u.x), u.y),
      u.z);
  }
  float fbm3(vec3 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise3(p); p *= 2.02; a *= 0.5; }
    return v;
  }
`;

// ------------------------------------------------------------------ Milky Way
const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const milkyWayFragment = /* glsl */ `
  uniform vec3 uNormal;  // pole of the galactic plane
  uniform vec3 uCentre;  // direction of the bright galactic core (lies in the plane)
  varying vec3 vDir;
  ${NOISE}
  void main() {
    vec3 d = normalize(vDir);
    float lat = dot(d, uNormal);                 // distance from the band's centre line
    float toCore = dot(d, uCentre) * 0.5 + 0.5;  // 1 at the core, 0 on the far side

    // the band: wider and brighter toward the core, with ragged billowing edges
    float width = mix(0.1, 0.22, toCore) * (0.8 + 0.4 * fbm3(d * 3.0));
    float band = exp(-(lat * lat) / (width * width));
    float clouds = fbm3(d * 6.0 + 2.0);
    float glow = band * (0.35 + 0.9 * clouds) * mix(0.45, 1.0, pow(toCore, 2.0));

    // dark dust lanes along the middle (the Great Rift)
    float rift = smoothstep(0.42, 0.66, fbm3(d * 11.0 + 7.0)) * exp(-(lat * lat) / (0.05 * 0.05));
    glow *= 1.0 - rift * 0.75;

    // grainy star clouds within the band
    float grain = smoothstep(0.72, 0.95, noise3(d * 180.0)) * band * 0.6;

    vec3 col = mix(vec3(0.55, 0.65, 0.95), vec3(1.0, 0.85, 0.65), pow(toCore, 3.0)) * glow * 0.22;
    col += vec3(0.85, 0.9, 1.0) * grain * 0.18;
    // fade out toward the horizon, where the city glow and fog would wash it out
    col *= smoothstep(-0.02, 0.25, d.y);
    gl_FragColor = vec4(col, 1.0);
  }
`;

// --------------------------------------------------------------------- galaxies
const quadVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
// a spiral galaxy seen at an angle: bright core, a disc with spiral arms and dust lanes
const galaxyFragment = /* glsl */ `
  uniform float uTilt;    // minor/major axis ratio (how edge-on it is)
  uniform float uAngle;   // position angle on the sky
  uniform float uBright;
  uniform float uSeed;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float c = cos(uAngle), s = sin(uAngle);
    p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    vec2 q = vec2(p.x, p.y / uTilt);            // back into the galaxy's own plane
    float r = length(q);
    float a = atan(q.y, q.x);

    float disc = exp(-r * 4.2);
    float arms = pow(sin(2.0 * a - log(r + 0.02) * 4.5 + uSeed) * 0.5 + 0.5, 2.0);
    float clumps = fbm3(vec3(q * 7.0, uSeed));
    float core = exp(-r * r * 90.0);
    float bulge = exp(-r * r * 14.0);

    // dust lanes trace the arms on the near side, darkening the disc in thin curved bands
    float dust = smoothstep(0.55, 0.85, sin(2.0 * a - log(r + 0.02) * 4.5 + uSeed + 1.4) * 0.5 + 0.5)
               * smoothstep(0.08, 0.3, r) * smoothstep(0.9, 0.4, r) * step(0.0, p.y);

    vec3 armCol = vec3(0.62, 0.72, 1.0);
    vec3 coreCol = vec3(1.0, 0.88, 0.7);
    vec3 col = armCol * disc * (0.35 + 0.8 * arms) * (0.6 + 0.6 * clumps);
    col += coreCol * (bulge * 0.55 + core * 0.9);
    col *= 1.0 - dust * 0.6;
    col *= smoothstep(1.0, 0.75, length(p)); // never show the quad's edge
    gl_FragColor = vec4(min(col * uBright, vec3(0.7)), 1.0);
  }
`;
// a small fuzzy elliptical blob (Andromeda's companions)
const blobFragment = /* glsl */ `
  uniform float uBright;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(vec2(p.x, p.y * 1.5));
    gl_FragColor = vec4(vec3(1.0, 0.9, 0.78) * exp(-r * r * 6.0) * uBright, 1.0);
  }
`;

const RADIUS = 290;

function additive(vertexShader: string, fragmentShader: string, uniforms: Record<string, { value: unknown }>, side: Side = DoubleSide) {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side,
    fog: false,
  });
}

/** A flat quad out on the sky at `dir`, turned to face the viewer. */
function SkyQuad({ dir, size, material }: { dir: [number, number, number]; size: number; material: ShaderMaterial }) {
  const mesh = useRef<Mesh>(null);
  const pos = useMemo(() => new Vector3(...dir).setLength(RADIUS - 5), [dir]);
  useLayoutEffect(() => {
    mesh.current?.lookAt(0, 0, 0);
  }, [pos]);
  return (
    <mesh ref={mesh} position={pos} material={material} renderOrder={-1}>
      <planeGeometry args={[size, size]} />
    </mesh>
  );
}

// directions on the sky: Andromeda high in the north-west, away from the moon (north-east)
const ANDROMEDA: [number, number, number] = [-0.62, 0.62, -0.42];
const M32: [number, number, number] = [-0.6, 0.655, -0.43];
const M110: [number, number, number] = [-0.655, 0.58, -0.43];
const TRIANGULUM: [number, number, number] = [-0.42, 0.5, -0.75];

export default function DeepSky() {
  const mats = useMemo(() => {
    const milky = additive(
      skyVertex,
      milkyWayFragment,
      {
        // the band arches from the south-west, high overhead, down to the north-east
        uNormal: { value: new Vector3(0.55, 0.35, 0.75).normalize() },
        uCentre: { value: new Vector3(-0.75, 0.15, 0.6).normalize() },
      },
      BackSide,
    );
    const andromeda = additive(quadVertex, galaxyFragment, {
      uTilt: { value: 0.3 },
      uAngle: { value: 0.62 },
      uBright: { value: 0.75 },
      uSeed: { value: 1.3 },
    });
    const triangulum = additive(quadVertex, galaxyFragment, {
      uTilt: { value: 0.72 },
      uAngle: { value: -0.4 },
      uBright: { value: 0.45 },
      uSeed: { value: 4.2 },
    });
    const m32 = additive(quadVertex, blobFragment, { uBright: { value: 0.35 } });
    const m110 = additive(quadVertex, blobFragment, { uBright: { value: 0.22 } });
    return { milky, andromeda, triangulum, m32, m110 };
  }, []);

  return (
    <group>
      <mesh material={mats.milky} renderOrder={-2}>
        <sphereGeometry args={[RADIUS, 64, 32]} />
      </mesh>
      <SkyQuad dir={ANDROMEDA} size={70} material={mats.andromeda} />
      <SkyQuad dir={M32} size={5} material={mats.m32} />
      <SkyQuad dir={M110} size={7} material={mats.m110} />
      <SkyQuad dir={TRIANGULUM} size={26} material={mats.triangulum} />
    </group>
  );
}
