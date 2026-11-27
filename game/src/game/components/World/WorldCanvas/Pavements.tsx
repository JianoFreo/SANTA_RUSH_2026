// Paved aprons around the village houses (cottages, the workshop, the stable, the
// lumber camp), painted INTO the terrain's own shader so they can't float, flicker
// or poke through the ground: per pixel, the snow gives way to old stone flags in a
// band around each building. The band's width wanders, its edge is ragged and soft,
// and drifts lie across the stones here and there.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, Vector3, Vector4, type MeshStandardMaterial, type Texture } from "three";
import type { Landmark } from "../../../../interface/World";
import { mulberry32 } from "../../../../utils/random";

/** Buildings that get a paved apron, and how wide it is (m). */
const APRON: Partial<Record<Landmark["type"], number>> = { cottage: 1.9, workshop: 3.2, stable: 2.4, "lumber-camp": 1.8 };

/** Real size of one flagstone tile (m). */
const TILE = 2.6;

let cached: Texture | null = null;

/** Irregular stone flags in staggered courses with dark joints and a little frost. */
function flagstones(): Texture {
  if (cached) return cached;
  const SIZE = 512;
  const el = document.createElement("canvas");
  el.width = el.height = SIZE;
  const c = el.getContext("2d")!;
  const rand = mulberry32(31);
  c.fillStyle = "#57534e";
  c.fillRect(0, 0, SIZE, SIZE);
  let y = 0;
  for (const rh of [118, 140, 126, 128]) {
    let x = -rand() * 120;
    while (x < SIZE) {
      const w = 100 + rand() * 120;
      const g = 140 + rand() * 45;
      c.fillStyle = `rgb(${g | 0},${(g - 4 - rand() * 8) | 0},${(g - 10 - rand() * 10) | 0})`;
      for (const dx of [0, -SIZE]) {
        if (dx && x + w <= SIZE) continue; // wrap the last flag so the tile is seamless
        c.beginPath();
        c.roundRect(x + dx + 5, y + 5, w - 10, rh - 10, 10);
        c.fill();
      }
      x += w;
    }
    y += rh;
  }
  for (let i = 0; i < 5000; i++) {
    c.fillStyle = rand() < 0.5 ? `rgba(255,255,255,${rand() * 0.14})` : `rgba(0,0,0,${rand() * 0.08})`;
    c.fillRect(rand() * SIZE, rand() * SIZE, 2, 2);
  }
  const t = new CanvasTexture(el);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = SRGBColorSpace;
  cached = t;
  return t;
}

function glsl(n: number) {
  return /* glsl */ `
  uniform vec4 uPaveBox[${n}];   // x, z, half width, half depth
  uniform vec3 uPaveRot[${n}];   // cos, sin, apron width
  uniform sampler2D uPaveMap;
  varying vec2 vPaveXZ;
  float paveHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float paveNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(paveHash(i), paveHash(i + vec2(1.0, 0.0)), f.x), mix(paveHash(i + vec2(0.0, 1.0)), paveHash(i + 1.0), f.x), f.y);
  }
  // 0 = snow, 1 = clear stone
  float paveMask(vec2 p) {
    float stone = 0.0;
    for (int i = 0; i < ${n}; i++) {
      vec4 b = uPaveBox[i];
      vec3 r = uPaveRot[i];
      vec2 d = p - b.xy;
      vec2 local = vec2(d.x * r.x - d.y * r.y, d.x * r.y + d.y * r.x);
      vec2 q = abs(local) - b.zw;
      float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); // outside the walls (m)
      float width = r.z * (1.0 + (paveNoise(p * 0.15) - 0.5) * 0.6);
      float ragged = (paveNoise(p * 0.9) - 0.5) * 0.7 + (paveNoise(p * 3.1) - 0.5) * 0.2;
      stone = max(stone, smoothstep(width + 0.4, width - 0.35, dist + ragged));
    }
    float drift = smoothstep(0.66, 0.82, paveNoise(p * 0.25 + 7.3));
    return stone * (1.0 - drift * 0.8);
  }
`;
}

/**
 * Teach a terrain material to draw paved aprons around the village houses. Mutates
 * and returns the material (pass a material of its own, not a shared cached one).
 */
export function withPavements(material: MeshStandardMaterial, landmarks: Landmark[]): MeshStandardMaterial {
  const houses = landmarks.filter((l) => APRON[l.type] && l.collider.shape === "box");
  if (!houses.length) return material;
  const boxes = houses.map((l) => (l.collider.shape === "box" ? new Vector4(l.x, l.z, l.collider.width / 2, l.collider.depth / 2) : new Vector4()));
  const rots = houses.map((l) => new Vector3(Math.cos(l.rotation), Math.sin(l.rotation), APRON[l.type]!));
  material.customProgramCacheKey = () => `terrain-aprons-${houses.length}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPaveBox = { value: boxes };
    shader.uniforms.uPaveRot = { value: rots };
    shader.uniforms.uPaveMap = { value: flagstones() };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPaveXZ;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPaveXZ = position.xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
${glsl(houses.length)}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float pave = paveMask(vPaveXZ);
        vec3 flags = texture2D(uPaveMap, vPaveXZ / ${TILE.toFixed(1)}).rgb;
        diffuseColor.rgb = mix(diffuseColor.rgb, flags, pave);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.85, pave);`,
      );
  };
  return material;
}
