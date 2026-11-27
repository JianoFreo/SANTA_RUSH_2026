// One shared material per surface region. Colour comes from the sculpt's vertex
// colours; the scanned texture supplies the weave, pile, grain or clumps.
import { Color, MeshPhysicalMaterial, MeshStandardMaterial, type Material } from "three";
import { surface } from "../../World/surfaces";
import type { Region } from "./sdf";

const cache = new Map<Region, Material>();

function physical(base: MeshStandardMaterial, extra: Partial<MeshPhysicalMaterial>): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({
    vertexColors: true,
    normalMap: base.normalMap,
    roughnessMap: base.roughnessMap,
    roughness: base.roughness,
  });
  m.normalScale.copy(base.normalScale);
  Object.assign(m, extra);
  return m;
}

function build(region: Region): Material {
  switch (region) {
    case "velvet":
      return physical(surface("velour_velvet", { tile: 0.22, reliefOnly: true, normalScale: 1.4 }), {
        sheen: 0.8,
        sheenRoughness: 0.45,
        sheenColor: new Color("#c8c0c0"),
        roughness: 0.85,
      });
    case "fur":
      return physical(surface("wool_boucle", { tile: 0.16, reliefOnly: true, normalScale: 2.2 }), {
        sheen: 1,
        sheenRoughness: 0.8,
        sheenColor: new Color("#ffffff"),
        roughness: 1,
      });
    case "hair":
      return physical(surface("wool_boucle", { tile: 0.1, reliefOnly: true, normalScale: 1.8 }), {
        sheen: 0.8,
        sheenRoughness: 0.5,
        sheenColor: new Color("#ffffff"),
        roughness: 0.9,
      });
    case "knit":
      return physical(surface("knitted_fleece", { tile: 0.12, reliefOnly: true, normalScale: 1.6 }), {
        sheen: 0.6,
        sheenRoughness: 0.7,
        sheenColor: new Color("#ffffff"),
        roughness: 1,
      });
    case "leather":
      return physical(surface("fabric_leather_02", { tile: 0.2, reliefOnly: true, normalScale: 0.9 }), {
        roughness: 0.55,
        clearcoat: 0.7,
        clearcoatRoughness: 0.25,
      });
    case "linen": {
      return physical(surface("rough_linen", { tile: 0.25, reliefOnly: true, normalScale: 1.8 }), {
        sheen: 0.4,
        sheenRoughness: 0.8,
        sheenColor: new Color("#ffffff"),
        roughness: 1,
      });
    }
    case "snow":
      return surface("snow_02", { tile: 0.6, reliefOnly: true, vertexColors: true, normalScale: 1.4 });
    case "lacquer":
      return new MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.35,
        clearcoat: 1,
        clearcoatRoughness: 0.12,
      });
    case "skin":
      return new MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.5,
        sheen: 0.5,
        sheenColor: new Color("#ffb39a"),
        sheenRoughness: 0.35,
        clearcoat: 0.12,
        clearcoatRoughness: 0.5,
      });
    case "metal":
      return new MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.22 });
    case "gloss":
      return new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 });
    case "matte":
    default:
      return new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  }
}

const tinted = new Map<string, Material>();

/**
 * Shared material for a region. With `tint`, the material colour multiplies the vertex
 * colours, so one sculpt can be dressed in any outfit colour (all elves share geometry).
 */
export function regionMaterial(region: Region, tint?: string): Material {
  let m = cache.get(region);
  if (!m) {
    m = build(region);
    cache.set(region, m);
  }
  if (!tint) return m;
  const key = `${region}|${tint}`;
  let t = tinted.get(key);
  if (!t) {
    t = m.clone();
    (t as MeshStandardMaterial).color = new Color(tint);
    // velvet sheen takes the outfit's own hue instead of a fixed highlight
    if (t instanceof MeshPhysicalMaterial && t.sheen > 0) t.sheenColor = new Color(tint).lerp(new Color("#ffffff"), 0.45);
    tinted.set(key, t);
  }
  return t;
}
