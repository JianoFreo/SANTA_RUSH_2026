// Physically based surfaces built from CC0 Poly Haven scans (public/textures).
// Every geometry in the world uses metric UVs (1 UV unit = 1 metre), so a surface
// is described by its real-world tile size and looks the same scale everywhere.
import {
  BoxGeometry,
  Color,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
} from "three";

export type SurfaceName =
  | "snow_02"
  | "bark_brown_02"
  | "brown_planks_05"
  | "red_slate_roof_tiles_01"
  | "cobblestone_floor_01"
  | "aerial_rocks_02";

type Channel = "diff" | "nor" | "rough";

const loader = new TextureLoader();
const textures = new Map<string, Texture>();

function texture(name: SurfaceName, channel: Channel, tile: number): Texture {
  const key = `${name}:${channel}:${tile}`;
  let t = textures.get(key);
  if (!t) {
    t = loader.load(`/textures/${name}_${channel}.jpg`);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(1 / tile, 1 / tile);
    t.anisotropy = 8;
    if (channel === "diff") t.colorSpace = SRGBColorSpace;
    textures.set(key, t);
  }
  return t;
}

interface SurfaceOptions {
  /** Real-world size of one texture tile, in metres. */
  tile?: number;
  /** Multiplies the albedo (tint). */
  color?: string;
  /** Use only the relief (normal + roughness) and a flat colour instead of the photo. */
  reliefOnly?: boolean;
  normalScale?: number;
  roughness?: number;
  metalness?: number;
  vertexColors?: boolean;
}

const materials = new Map<string, MeshStandardMaterial>();

/** Shared material for a surface. Same arguments return the same instance. */
export function surface(name: SurfaceName, opts: SurfaceOptions = {}): MeshStandardMaterial {
  const key = `${name}|${JSON.stringify(opts)}`;
  const cached = materials.get(key);
  if (cached) return cached;
  const tile = opts.tile ?? 2;
  const m = new MeshStandardMaterial({
    color: new Color(opts.color ?? "#ffffff"),
    map: opts.reliefOnly ? null : texture(name, "diff", tile),
    normalMap: texture(name, "nor", tile),
    roughnessMap: texture(name, "rough", tile),
    roughness: opts.roughness ?? 1,
    metalness: opts.metalness ?? 0,
    vertexColors: opts.vertexColors ?? false,
  });
  m.normalScale.setScalar(opts.normalScale ?? 1);
  materials.set(key, m);
  return m;
}

/** Felt / wool / velvet for clothing: soft sheen at grazing angles, fuzzy relief. */
export function cloth(color: string, opts: { sheen?: string; fuzzy?: boolean } = {}): MeshPhysicalMaterial {
  const key = `cloth|${color}|${opts.sheen}|${opts.fuzzy}`;
  const cached = materials.get(key);
  if (cached) return cached as MeshPhysicalMaterial;
  const m = new MeshPhysicalMaterial({
    color,
    roughness: opts.fuzzy ? 1 : 0.78,
    sheen: 0.7,
    sheenRoughness: 0.6,
    sheenColor: new Color(opts.sheen ?? color).lerp(new Color("#ffffff"), opts.fuzzy ? 0.35 : 0.08),
    normalMap: texture("snow_02", "nor", opts.fuzzy ? 0.18 : 0.35),
  });
  m.normalScale.setScalar(opts.fuzzy ? 1.6 : 0.35);
  materials.set(key, m);
  return m as MeshPhysicalMaterial;
}

/** Skin with a soft, slightly translucent look. */
export function skin(color = "#f0c3a0"): MeshPhysicalMaterial {
  const key = `skin|${color}`;
  const cached = materials.get(key);
  if (cached) return cached as MeshPhysicalMaterial;
  const m = new MeshPhysicalMaterial({
    color,
    roughness: 0.55,
    sheen: 0.6,
    sheenColor: new Color("#ffb59a"),
    sheenRoughness: 0.4,
  });
  materials.set(key, m);
  return m;
}

export function ice(): MeshPhysicalMaterial {
  const cached = materials.get("ice");
  if (cached) return cached as MeshPhysicalMaterial;
  const m = new MeshPhysicalMaterial({
    color: "#cfeaff",
    roughness: 0.08,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.82,
  });
  materials.set("ice", m);
  return m;
}

const boxes = new Map<string, BoxGeometry>();

/**
 * Box with metric UVs. BoxGeometry maps 0..1 onto every face; this rescales each
 * face to its real size so tiled textures do not stretch.
 */
export function metricBox(w: number, h: number, d: number): BoxGeometry {
  const key = `${w}|${h}|${d}`;
  const cached = boxes.get(key);
  if (cached) return cached;
  const g = new BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  // faces in order: +x, -x, +y, -y, +z, -z; 4 vertices each
  const faceSize: Array<[number, number]> = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * faceSize[f][0], uv.getY(i) * faceSize[f][1]);
    }
  }
  uv.needsUpdate = true;
  boxes.set(key, g);
  return g;
}

// ------------------------------------------------------------ building palette
/** Natural wood planks (tinted). */
export const wood = (color = "#ffffff", tile = 2) => surface("brown_planks_05", { tile, color });
/** Painted wood siding: plank relief, flat paint colour. */
export const paintedWood = (color: string) =>
  surface("brown_planks_05", { tile: 2, reliefOnly: true, color, normalScale: 0.9, roughness: 0.85 });
export const stone = (color = "#c9c4bd") => surface("cobblestone_floor_01", { tile: 1.6, color });
/** Slate tiles: relief from the scan, colour from the roof. */
export const slate = (color: string) =>
  surface("red_slate_roof_tiles_01", { tile: 1.4, reliefOnly: true, color, normalScale: 1.2 });
export const snowCover = () => surface("snow_02", { tile: 1.6, reliefOnly: true, color: "#f6f9ff", normalScale: 1.1 });
