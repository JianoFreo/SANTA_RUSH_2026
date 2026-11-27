// Real constellations drawn across the night sky: brighter, gently twinkling stars
// joined by faint lines. Lives in the sky group, so it stays at "infinity" around the camera.
import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, ShaderMaterial, Vector3 } from "three";

interface Figure {
  /** Direction of the figure's centre in the sky (any length). */
  dir: [number, number, number];
  /** Angular size: sky units per figure unit. */
  scale: number;
  /** Turn the figure on the sky (radians). */
  roll?: number;
  /** Star positions in figure units (x right, y up), with relative brightness 0..1. */
  stars: Array<[number, number, number]>;
  lines: Array<[number, number]>;
}

// shapes follow the real star patterns (roughly to scale), as seen from the northern hemisphere
const FIGURES: Figure[] = [
  {
    // Big Dipper (Ursa Major), high in the north-west
    dir: [-0.55, 0.62, -0.55],
    scale: 26,
    roll: 0.35,
    stars: [
      [0, 0, 1], // Dubhe
      [0, -0.55, 0.85], // Merak
      [0.75, -0.68, 0.75], // Phecda
      [0.86, -0.16, 0.6], // Megrez
      [1.42, -0.06, 0.9], // Alioth
      [1.88, 0.06, 0.85], // Mizar
      [2.46, -0.24, 0.85], // Alkaid
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]],
  },
  {
    // Orion, over the south of the city
    dir: [0.15, 0.42, 0.9],
    scale: 30,
    stars: [
      [-0.62, 0.92, 1], // Betelgeuse
      [0.55, 0.76, 0.8], // Bellatrix
      [-0.04, 1.32, 0.45], // Meissa
      [-0.22, 0, 0.8], // Alnitak
      [0, 0.06, 0.85], // Alnilam
      [0.21, 0.12, 0.75], // Mintaka
      [-0.46, -0.86, 0.7], // Saiph
      [0.62, -0.8, 1], // Rigel
      [0.02, -0.38, 0.35], // the sword (Orion Nebula)
    ],
    lines: [[0, 2], [1, 2], [0, 3], [1, 5], [3, 4], [4, 5], [3, 6], [5, 7]],
  },
  {
    // Cassiopeia's "W", in the north-east past the moon
    dir: [0.75, 0.7, -0.35],
    scale: 22,
    roll: -0.2,
    stars: [
      [-1, 0.1, 0.8], // Segin
      [-0.5, -0.4, 0.85], // Ruchbah
      [0, 0, 0.9], // Navi
      [0.5, -0.45, 0.95], // Schedar
      [1, 0, 0.9], // Caph
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  {
    // the Pleiades: a tight little cluster, no lines
    dir: [0.55, 0.55, 0.65],
    scale: 7,
    stars: [
      [0, 0, 0.75], [0.35, 0.15, 0.6], [0.6, -0.1, 0.55], [-0.3, 0.3, 0.5], [0.2, 0.5, 0.5], [-0.2, -0.3, 0.45], [0.45, 0.45, 0.4],
    ],
    lines: [],
  },
];

const RADIUS = 280;

const starVertex = /* glsl */ `
  uniform float uTime;
  attribute float aBright;
  attribute float aSeed;
  varying float vBright;
  void main() {
    float twinkle = 0.75 + 0.25 * sin(uTime * (1.5 + aSeed * 2.0) + aSeed * 40.0);
    vBright = aBright * twinkle;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (2.5 + aBright * 4.5) * (0.85 + 0.15 * twinkle);
  }
`;
const starFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vBright;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float core = smoothstep(0.5, 0.0, d);
    // a faint four-point sparkle on the brightest stars
    float spikes = (smoothstep(0.06, 0.0, abs(c.x)) + smoothstep(0.06, 0.0, abs(c.y))) * smoothstep(0.5, 0.1, d) * 0.4;
    float a = (core * core + spikes * vBright) * vBright;
    gl_FragColor = vec4(uColor, a);
  }
`;

function place(f: Figure, x: number, y: number, out: Vector3) {
  const forward = new Vector3(...f.dir).normalize();
  const right = new Vector3().crossVectors(forward, new Vector3(0, 1, 0)).normalize();
  const up = new Vector3().crossVectors(right, forward).normalize();
  const c = Math.cos(f.roll ?? 0);
  const s = Math.sin(f.roll ?? 0);
  const rx = x * c - y * s;
  const ry = x * s + y * c;
  return out
    .copy(forward)
    .multiplyScalar(RADIUS)
    .addScaledVector(right, rx * f.scale)
    .addScaledVector(up, ry * f.scale)
    .setLength(RADIUS);
}

export default function Constellations() {
  const { stars, lines, starMat } = useMemo(() => {
    const pos: number[] = [];
    const bright: number[] = [];
    const seed: number[] = [];
    const seg: number[] = [];
    const v = new Vector3();
    const w = new Vector3();
    for (const f of FIGURES) {
      for (const [x, y, b] of f.stars) {
        place(f, x, y, v);
        pos.push(v.x, v.y, v.z);
        bright.push(b);
        seed.push(Math.random());
      }
      for (const [a, b] of f.lines) {
        place(f, f.stars[a][0], f.stars[a][1], v);
        place(f, f.stars[b][0], f.stars[b][1], w);
        // stop the line just short of each star so the stars stay crisp
        const gap = v.distanceTo(w) * 0.12;
        const dirAB = w.clone().sub(v).normalize();
        const p1 = v.clone().addScaledVector(dirAB, gap);
        const p2 = w.clone().addScaledVector(dirAB, -gap);
        seg.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
      }
    }
    const stars = new BufferGeometry();
    stars.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    stars.setAttribute("aBright", new BufferAttribute(new Float32Array(bright), 1));
    stars.setAttribute("aSeed", new BufferAttribute(new Float32Array(seed), 1));
    const lines = new BufferGeometry();
    lines.setAttribute("position", new BufferAttribute(new Float32Array(seg), 3));
    const starMat = new ShaderMaterial({
      vertexShader: starVertex,
      fragmentShader: starFragment,
      uniforms: { uTime: { value: 0 }, uColor: { value: new Color("#e8f0ff") } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      fog: false,
    });
    return { stars, lines, starMat };
  }, []);

  useFrame((_, dt) => {
    starMat.uniforms.uTime.value += dt;
  });

  return (
    <group>
      <lineSegments geometry={lines} frustumCulled={false}>
        <lineBasicMaterial color="#9fc2ff" transparent opacity={0.22} depthWrite={false} blending={AdditiveBlending} fog={false} />
      </lineSegments>
      <points geometry={stars} material={starMat} frustumCulled={false} />
    </group>
  );
}
