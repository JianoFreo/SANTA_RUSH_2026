// Sculpting recipes. Each function returns the SDF parts of ONE rigid body piece in
// that piece's local space (its pivot is the origin), so the model components can
// still swing arms, legs and heads. Smooth-union radii (the last argument of `part`)
// are what make joints read as one continuous, organic surface.
import {
  chain,
  cone,
  cylinder,
  ellipsoid,
  noisy,
  part,
  rotate,
  roundBox,
  sphere,
  subtract,
  TINT,
  TINT_DARK,
  torus,
  union,
  type Part,
} from "./sdf";

const SANTA_SKIN = "#efbd98";
const ROSY = "#e59784";
const WHITE_FUR = "#f6f3ec";
const BEARD = "#f1eee8";
const SANTA_RED = "#9e1220";
const BLACK_LEATHER = "#1b1411";
const GOLD = "#e2b14a";

/** Fur ring around the Y axis at height y. */
function furRing(y: number, major: number, minor: number, seed: number, color = WHITE_FUR): Part {
  return part(noisy(torus([0, y, 0], major, minor), minor * 0.35, 22, seed), "fur", color, 0.02);
}

// ====================================================================== SANTA
export function santaTorso(): Part[] {
  const buckle = subtract(roundBox([0, 1.13, 0.675], [0.12, 0.095, 0.03], 0.02), roundBox([0, 1.13, 0.675], [0.065, 0.045, 0.06], 0.01));
  return [
    part(cone([0, 0.8, 0], [0, 1.08, 0.02], 0.57, 0.6), "velvet", SANTA_RED, 0),
    part(ellipsoid([0, 1.2, 0.05], [0.63, 0.5, 0.6]), "velvet", SANTA_RED, 0.12),
    part(cone([0, 1.25, 0], [0, 1.78, -0.03], 0.55, 0.32), "velvet", SANTA_RED, 0.14),
    part(sphere([-0.42, 1.66, -0.03], 0.19), "velvet", SANTA_RED, 0.14),
    part(sphere([0.42, 1.66, -0.03], 0.19), "velvet", SANTA_RED, 0.14),
    furRing(0.82, 0.56, 0.085, 1),
    // fur placket, split around the belt so the buckle shows
    part(noisy(chain([[0, 0.86, 0.6, 0.065], [0, 1.03, 0.66, 0.07]], 0.03), 0.02, 24, 3), "fur", WHITE_FUR, 0.02),
    part(
      noisy(chain([[0, 1.24, 0.66, 0.07], [0, 1.5, 0.58, 0.068], [0, 1.74, 0.38, 0.058]], 0.03), 0.02, 24, 4),
      "fur",
      WHITE_FUR,
      0.02,
    ),
    part(torus([0, 1.13, 0.02], 0.6, 0.07), "leather", BLACK_LEATHER, 0.015),
    part(buckle, "metal", GOLD, 0),
    part(noisy(rotate(torus([0, 1.84, 0], 0.24, 0.085), [0, 1.84, 0], -0.15, 0, 0), 0.03, 22, 5), "fur", WHITE_FUR, 0.03),
  ];
}

export function santaHead(): Part[] {
  const skull = subtract(
    sphere([0, 0, 0], 0.27),
    union([sphere([-0.085, 0.06, 0.245], 0.05), sphere([0.085, 0.06, 0.245], 0.05)]),
    0.03,
  );
  const mustache = (s: number) =>
    part(
      noisy(chain([[0, -0.05, 0.29, 0.03], [s * 0.08, -0.06, 0.28, 0.042], [s * 0.15, -0.1, 0.23, 0.03], [s * 0.18, -0.15, 0.18, 0.014]], 0.02), 0.012, 30, 7 + s),
      "hair",
      BEARD,
      0.02,
    );
  const brow = (s: number) =>
    part(noisy(chain([[s * 0.04, 0.14, 0.25, 0.022], [s * 0.1, 0.15, 0.235, 0.026], [s * 0.15, 0.13, 0.2, 0.018]], 0.02), 0.01, 34, 11 + s), "hair", BEARD, 0.015);
  return [
    part(skull, "skin", SANTA_SKIN, 0),
    part(ellipsoid([0, -0.07, 0.07], [0.22, 0.17, 0.2]), "skin", SANTA_SKIN, 0.08),
    part(sphere([0, 0.0, 0.275], 0.06), "skin", ROSY, 0.04),
    part(sphere([-0.13, -0.02, 0.2], 0.07), "skin", ROSY, 0.06),
    part(sphere([0.13, -0.02, 0.2], 0.07), "skin", ROSY, 0.06),
    part(ellipsoid([-0.265, 0, -0.02], [0.035, 0.075, 0.055]), "skin", SANTA_SKIN, 0.03),
    part(ellipsoid([0.265, 0, -0.02], [0.035, 0.075, 0.055]), "skin", SANTA_SKIN, 0.03),
    // beard, in three overlapping masses of curls
    part(noisy(ellipsoid([0, -0.2, 0.1], [0.28, 0.27, 0.21]), 0.035, 14, 21), "hair", BEARD, 0.04),
    part(noisy(ellipsoid([0, -0.38, 0.13], [0.18, 0.16, 0.13]), 0.03, 16, 22), "hair", BEARD, 0.05),
    part(noisy(ellipsoid([0, -0.03, -0.12], [0.28, 0.21, 0.19]), 0.03, 14, 23), "hair", BEARD, 0.04),
    mustache(-1),
    mustache(1),
    brow(-1),
    brow(1),
    // floppy hat with a fur brim and pompom
    part(noisy(torus([0, 0.17, -0.02], 0.27, 0.075), 0.026, 22, 24), "fur", WHITE_FUR, 0.02),
    part(
      chain([[0, 0.19, -0.02, 0.265], [0, 0.38, -0.08, 0.2], [0, 0.55, -0.2, 0.125], [0, 0.6, -0.37, 0.065], [0, 0.52, -0.5, 0.035]], 0.06),
      "velvet",
      SANTA_RED,
      0.03,
    ),
    part(noisy(sphere([0, 0.47, -0.56], 0.09), 0.03, 18, 25), "fur", WHITE_FUR, 0.02),
  ];
}

/** Right arm, hanging from the shoulder pivot. Mirror with scale-x -1 for the left. */
export function santaArm(): Part[] {
  return [
    // shoulder cap overlaps the torso so the arm grows out of it; slight bend at the elbow
    part(sphere([-0.06, 0.02, 0], 0.17), "velvet", SANTA_RED, 0),
    part(chain([[0, 0, 0, 0.16], [0.03, -0.27, 0.02, 0.14], [0.0, -0.5, 0.07, 0.12]], 0.05), "velvet", SANTA_RED, 0.06),
    part(noisy(rotate(torus([0, -0.52, 0.075], 0.12, 0.055), [0, -0.52, 0.075], 0.25, 0, 0), 0.02, 22, 31), "fur", WHITE_FUR, 0.02),
    part(ellipsoid([0, -0.66, 0.1], [0.095, 0.115, 0.08]), "leather", BLACK_LEATHER, 0.04),
    part(cone([-0.06, -0.62, 0.13], [-0.08, -0.71, 0.17], 0.035, 0.03), "leather", BLACK_LEATHER, 0.03),
  ];
}

export function santaLeg(): Part[] {
  return [
    part(cone([0, 0.02, 0], [0, -0.42, 0], 0.16, 0.14), "velvet", SANTA_RED, 0),
    part(cone([0, -0.44, 0], [0, -0.7, 0.03], 0.14, 0.13), "leather", BLACK_LEATHER, 0.02),
    part(ellipsoid([0, -0.78, 0.09], [0.135, 0.08, 0.21]), "leather", BLACK_LEATHER, 0.06),
    furRing(-0.44, 0.145, 0.055, 41),
  ];
}

export function santaSack(): Part[] {
  return [
    part(noisy(ellipsoid([0, 0, 0], [0.62, 0.62, 0.52]), 0.03, 6, 51), "linen", "#b89468", 0),
    part(cone([0, 0.5, 0], [0, 0.68, 0], 0.22, 0.12), "linen", "#b89468", 0.08),
    part(noisy(ellipsoid([0, 0.8, 0], [0.18, 0.12, 0.16]), 0.03, 12, 52), "linen", "#b89468", 0.05),
    part(torus([0, 0.66, 0], 0.13, 0.035), "matte", "#c9a86a", 0.01),
  ];
}

// ======================================================================== ELF
const ELF_SKIN = "#f2c4a0";
const ELF_ROSY = "#ea9a8a";

export function elfTorso(): Part[] {
  const hemPoints: Part[] = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return part(
      cone([Math.sin(a) * 0.3, 0.56, Math.cos(a) * 0.3], [Math.sin(a) * 0.37, 0.4, Math.cos(a) * 0.37], 0.07, 0.012),
      "velvet",
      TINT,
      0.04,
    );
  });
  return [
    part(cone([0, 0.5, 0], [0, 1.03, 0], 0.33, 0.2), "velvet", TINT, 0),
    ...hemPoints,
    part(torus([0, 0.66, 0], 0.285, 0.035), "leather", BLACK_LEATHER, 0.01),
    part(roundBox([0, 0.66, 0.3], [0.05, 0.04, 0.015], 0.01), "metal", GOLD, 0),
    // pointed petal collar
    ...Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return part(
        cone([Math.sin(a) * 0.1, 1.06, Math.cos(a) * 0.1], [Math.sin(a) * 0.22, 0.98, Math.cos(a) * 0.22], 0.05, 0.012),
        "velvet",
        TINT_DARK,
        0.02,
      );
    }),
  ];
}

export function elfHead(): Part[] {
  const skull = subtract(
    sphere([0, 0, 0], 0.2),
    union([sphere([-0.065, 0.03, 0.185], 0.04), sphere([0.065, 0.03, 0.185], 0.04)]),
    0.02,
  );
  const ear = (s: number) => part(cone([s * 0.16, 0, -0.01], [s * 0.34, 0.13, -0.06], 0.055, 0.008), "skin", ELF_SKIN, 0.04);
  return [
    part(skull, "skin", ELF_SKIN, 0),
    part(ellipsoid([0, -0.08, 0.04], [0.16, 0.12, 0.15]), "skin", ELF_SKIN, 0.08),
    part(sphere([0, -0.03, 0.205], 0.036), "skin", ELF_ROSY, 0.03),
    part(sphere([-0.1, -0.06, 0.15], 0.045), "skin", ELF_ROSY, 0.05),
    part(sphere([0.1, -0.06, 0.15], 0.045), "skin", ELF_ROSY, 0.05),
    ear(-1),
    ear(1),
    part(noisy(ellipsoid([0, 0.05, -0.07], [0.205, 0.14, 0.17]), 0.022, 20, 61), "hair", "#7a4a26", 0.03),
    part(noisy(torus([0, 0.1, -0.02], 0.2, 0.045), 0.016, 26, 62), "fur", WHITE_FUR, 0.02),
    part(
      chain([[0, 0.11, -0.02, 0.2], [0, 0.33, -0.08, 0.14], [0, 0.5, -0.22, 0.08], [0, 0.55, -0.4, 0.04], [0, 0.48, -0.5, 0.024]], 0.05),
      "velvet",
      TINT_DARK,
      0.02,
    ),
    part(sphere([0, 0.44, -0.53], 0.045), "metal", GOLD, 0.01),
  ];
}

export function elfArm(): Part[] {
  return [
    part(cone([0, 0.02, 0], [0, -0.3, 0.01], 0.07, 0.055), "velvet", TINT, 0),
    part(noisy(torus([0, -0.31, 0.01], 0.055, 0.025), 0.01, 30, 71), "fur", WHITE_FUR, 0.015),
    part(ellipsoid([0, -0.37, 0.02], [0.05, 0.06, 0.045]), "skin", ELF_SKIN, 0.03),
  ];
}

export function elfLeg(): Part[] {
  const stripes = (_x: number, y: number) => (Math.floor((y + 1) / 0.055) % 2 === 0 ? "#b3202a" : "#f3eee6");
  return [
    part(cone([0, 0.02, 0], [0, -0.42, 0], 0.07, 0.05), "knit", stripes, 0),
    part(
      chain([[0, -0.45, 0, 0.075], [0, -0.48, 0.1, 0.065], [0, -0.44, 0.2, 0.035], [0, -0.37, 0.22, 0.016]], 0.03),
      "leather",
      "#4a2e1c",
      0.03,
    ),
  ];
}

// ================================================================== MRS CLAUS
export function clausTorso(): Part[] {
  return [
    part(cone([0, 0.04, 0], [0, 1.0, 0], 0.62, 0.3), "velvet", TINT, 0),
    part(cone([0, 0.98, 0], [0, 1.45, 0], 0.31, 0.22), "velvet", TINT, 0.08),
    part(ellipsoid([0, 1.22, 0.12], [0.26, 0.17, 0.2]), "velvet", TINT, 0.1),
    part(ellipsoid([0, 0.62, 0.36], [0.38, 0.48, 0.1]), "linen", "#f3efe6", 0.04),
    furRing(0.07, 0.6, 0.07, 81),
    part(noisy(torus([0, 1.46, 0], 0.21, 0.07), 0.025, 22, 82), "fur", WHITE_FUR, 0.03),
  ];
}

export function clausHead(): Part[] {
  const skull = subtract(
    sphere([0, 0, 0], 0.24),
    union([sphere([-0.075, 0.03, 0.22], 0.045), sphere([0.075, 0.03, 0.22], 0.045)]),
    0.025,
  );
  return [
    part(skull, "skin", "#efc3a2", 0),
    part(ellipsoid([0, -0.07, 0.05], [0.19, 0.15, 0.18]), "skin", "#efc3a2", 0.08),
    part(sphere([0, -0.03, 0.235], 0.04), "skin", ROSY, 0.03),
    part(sphere([-0.12, -0.06, 0.18], 0.055), "skin", ROSY, 0.05),
    part(sphere([0.12, -0.06, 0.18], 0.055), "skin", ROSY, 0.05),
    part(noisy(ellipsoid([0, 0.07, -0.05], [0.265, 0.2, 0.24]), 0.022, 18, 91), "hair", "#dcdce0", 0.03),
    part(noisy(sphere([0, 0.2, -0.2], 0.12), 0.025, 18, 92), "hair", "#dcdce0", 0.05),
  ];
}

export function clausArm(): Part[] {
  return [
    part(cone([0, 0.02, 0], [0, -0.42, 0.02], 0.085, 0.07), "velvet", TINT, 0),
    furRing(-0.43, 0.07, 0.035, 95),
    part(ellipsoid([0, -0.52, 0.03], [0.06, 0.07, 0.05]), "skin", "#efc3a2", 0.03),
  ];
}

// ==================================================================== SNOWMAN
export function snowmanBody(): Part[] {
  const stick = (s: number) =>
    part(
      chain([[s * 0.5, 1.85, 0, 0.035], [s * 0.85, 2.15, 0, 0.025], [s * 1.12, 2.42, 0.05, 0.015]], 0.01),
      "matte",
      "#4f3420",
      0.01,
    );
  const twig = (s: number) => part(cone([s * 0.95, 2.25, 0.02], [s * 1.08, 2.48, 0.02], 0.014, 0.006), "matte", "#4f3420", 0.008);
  return [
    part(noisy(sphere([0, 0.7, 0], 0.85), 0.06, 2.2, 101), "snow", "#f4f7fd", 0),
    part(noisy(sphere([0, 1.72, 0], 0.62), 0.05, 2.4, 102), "snow", "#f4f7fd", 0.18),
    ...[1.55, 1.8, 2.05].map((y, i) =>
      part(noisy(sphere([0, y, 0.6 - i * 0.03 - (y - 1.55) * 0.05], 0.065), 0.015, 30, 110 + i), "matte", "#151515", 0.01),
    ),
    part(noisy(torus([0, 2.2, 0], 0.36, 0.11), 0.02, 16, 103), "knit", "#b3242c", 0.03),
    part(noisy(chain([[0.22, 2.15, 0.3, 0.09], [0.26, 1.9, 0.38, 0.08], [0.28, 1.7, 0.42, 0.06]], 0.03), 0.015, 16, 104), "knit", "#b3242c", 0.03),
    stick(-1),
    stick(1),
    twig(-1),
    twig(1),
  ];
}

export function snowmanHead(): Part[] {
  return [
    part(noisy(sphere([0, 0, 0], 0.42), 0.035, 2.8, 121), "snow", "#f4f7fd", 0),
    part(chain([[0, -0.02, 0.36, 0.075], [0, -0.04, 0.6, 0.035], [0, -0.06, 0.78, 0.01]], 0.02), "matte", "#e8741c", 0.02),
    part(noisy(sphere([-0.14, 0.12, 0.36], 0.05), 0.012, 30, 122), "matte", "#151515", 0.01),
    part(noisy(sphere([0.14, 0.12, 0.36], 0.05), 0.012, 30, 123), "matte", "#151515", 0.01),
    ...[-0.18, -0.09, 0, 0.09, 0.18].map((x, i) =>
      part(noisy(sphere([x, -0.12 - Math.cos((i - 2) * 0.6) * 0.04 + 0.04, 0.37 - Math.abs(x) * 0.25], 0.028), 0.008, 40, 124 + i), "matte", "#151515", 0.005),
    ),
    part(cylinder([0, 0.36, 0], 0.46, 0.025, 0.012), "velvet", "#1b1b1f", 0.02),
    part(cylinder([0, 0.65, 0], 0.3, 0.29, 0.02), "velvet", "#1b1b1f", 0.02),
    part(cylinder([0, 0.44, 0], 0.305, 0.05, 0.01), "velvet", "#1f6b3e", 0),
  ];
}

// =================================================================== REINDEER
const BELLY = "#d9c6a8";

export function reindeerBody(): Part[] {
  return [
    part(noisy(ellipsoid([0, 1.05, 0], [0.37, 0.4, 0.72]), 0.012, 12, 131), "hair", TINT, 0),
    part(noisy(ellipsoid([0, 0.88, 0.02], [0.3, 0.22, 0.6]), 0.012, 14, 132), "hair", BELLY, 0.1),
    part(noisy(ellipsoid([0, 1.16, 0.55], [0.3, 0.34, 0.26]), 0.035, 12, 133), "hair", BELLY, 0.1),
    part(noisy(cone([0, 1.25, 0.5], [0, 1.64, 0.82], 0.22, 0.14), 0.012, 12, 134), "hair", TINT, 0.1),
    part(noisy(sphere([0, 1.18, -0.74], 0.12), 0.03, 16, 135), "hair", "#f2ede4", 0.05),
    // thighs blend into the body; the lower legs are separate pieces that swing
    part(ellipsoid([-0.22, 0.88, 0.48], [0.12, 0.2, 0.15]), "hair", TINT, 0.1),
    part(ellipsoid([0.22, 0.88, 0.48], [0.12, 0.2, 0.15]), "hair", TINT, 0.1),
    part(ellipsoid([-0.22, 0.88, -0.48], [0.14, 0.24, 0.18]), "hair", TINT, 0.1),
    part(ellipsoid([0.22, 0.88, -0.48], [0.14, 0.24, 0.18]), "hair", TINT, 0.1),
  ];
}

export function reindeerHarness(): Part[] {
  return [
    part(rotate(torus([0, 1.05, 0.25], 0.41, 0.045), [0, 1.05, 0.25], Math.PI / 2, 0, 0), "leather", "#8e1a22", 0),
    part(rotate(torus([0, 1.42, 0.66], 0.22, 0.04), [0, 1.42, 0.66], Math.PI / 2 + 0.6, 0, 0), "leather", "#8e1a22", 0),
    ...[-0.2, 0, 0.2].map((x) => part(sphere([x, 1.26, 0.82], 0.05), "metal", GOLD, 0)),
  ];
}

export function reindeerHead(): Part[] {
  const antler = (s: number) => [
    part(
      chain([[s * 0.1, 0.15, -0.05, 0.034], [s * 0.2, 0.38, -0.1, 0.027], [s * 0.3, 0.58, -0.05, 0.02], [s * 0.33, 0.74, 0.08, 0.011]], 0.02),
      "matte",
      "#d9c7a4",
      0.02,
    ),
    part(cone([s * 0.19, 0.34, -0.09], [s * 0.12, 0.52, 0.05], 0.018, 0.009), "matte", "#d9c7a4", 0.015),
    part(cone([s * 0.28, 0.54, -0.06], [s * 0.42, 0.66, -0.12], 0.015, 0.008), "matte", "#d9c7a4", 0.015),
  ];
  return [
    part(noisy(ellipsoid([0, 0, 0], [0.17, 0.18, 0.2]), 0.008, 14, 141), "hair", TINT, 0),
    part(noisy(cone([0, -0.03, 0.1], [0, -0.08, 0.34], 0.13, 0.085), 0.008, 14, 142), "hair", TINT, 0.08),
    part(ellipsoid([0, -0.1, 0.36], [0.075, 0.06, 0.05]), "gloss", "#16100d", 0.03),
    part(rotate(ellipsoid([-0.18, 0.08, -0.06], [0.05, 0.11, 0.03]), [-0.18, 0.08, -0.06], 0, 0, 1.1), "hair", TINT, 0.03),
    part(rotate(ellipsoid([0.18, 0.08, -0.06], [0.05, 0.11, 0.03]), [0.18, 0.08, -0.06], 0, 0, -1.1), "hair", TINT, 0.03),
    ...antler(-1),
    ...antler(1),
  ];
}

/** Lower leg (knee pivot at origin) with a glossy hoof. */
export function reindeerLeg(): Part[] {
  return [
    part(cone([0, 0.02, 0], [0, -0.36, 0], 0.075, 0.05), "hair", TINT, 0),
    part(cone([0, -0.36, 0], [0, -0.72, 0.02], 0.05, 0.045), "hair", BELLY, 0.04),
    part(ellipsoid([0, -0.76, 0.03], [0.06, 0.05, 0.075]), "gloss", "#1c1612", 0.02),
  ];
}

// ===================================================================== SLEIGH
const LACQUER = "#8f1019";

export function sleigh(): Part[] {
  const hull = subtract(
    roundBox([0, 1.2, -0.3], [1.15, 0.55, 1.9], 0.3),
    roundBox([0, 1.62, -0.45], [0.98, 0.5, 1.6], 0.2),
    0.06,
  );
  const side = (s: number): Part[] => [
    // front scroll curling up and back over the dash
    part(
      chain([[s * 1.08, 0.85, 1.45, 0.16], [s * 1.08, 1.45, 1.95, 0.14], [s * 1.08, 2.05, 1.85, 0.11], [s * 1.08, 2.25, 1.45, 0.085], [s * 1.08, 2.05, 1.18, 0.06]], 0.06),
      "lacquer",
      LACQUER,
      0.1,
    ),
    // gold trim along the rail and the scroll edge
    part(chain([[s * 1.17, 1.74, -1.95, 0.04], [s * 1.18, 1.76, 0.4, 0.04], [s * 1.17, 1.6, 1.4, 0.04]], 0.02), "metal", GOLD, 0.02),
    // curled runner + struts
    part(
      chain(
        [
          [s * 0.95, 0.08, -2.4, 0.06],
          [s * 0.95, 0.06, 1.6, 0.06],
          [s * 0.95, 0.3, 2.55, 0.06],
          [s * 0.95, 0.78, 2.8, 0.055],
          [s * 0.95, 1.1, 2.5, 0.05],
          [s * 0.95, 0.95, 2.22, 0.04],
        ],
        0.02,
      ),
      "metal",
      GOLD,
      0,
    ),
    ...[-1.7, -0.3, 1.1].map((z) => part(cone([s * 0.95, 0.08, z], [s * 0.95, 0.75, z], 0.045, 0.04), "metal", GOLD, 0.03)),
  ];
  return [
    part(hull, "lacquer", LACQUER, 0),
    // tall curved back rest with a rolled top
    part(roundBox([0, 2.0, -2.0], [1.15, 0.75, 0.22], 0.2), "lacquer", LACQUER, 0.15),
    part(cone([-1.1, 2.75, -2.0], [1.1, 2.75, -2.0], 0.2, 0.2), "lacquer", LACQUER, 0.1),
    part(roundBox([0, 1.58, -1.0], [0.98, 0.14, 0.62], 0.12), "velvet", "#1f5a3a", 0.02),
    part(roundBox([0, 2.05, -1.72], [0.98, 0.5, 0.12], 0.1), "velvet", "#1f5a3a", 0.02),
    ...side(-1),
    ...side(1),
  ];
}
