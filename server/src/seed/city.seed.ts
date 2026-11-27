// The delivery city: a big snowy grid of rooftops reached through the portal.
// Generated on the server (deterministic) so it can check that a delivery
// really happened at a chimney. The client draws it from this same data.
import type { City, CityHouse, CityWatchtower } from "../types/world.types.js";
import { mulberry32 } from "../utils/random.js";

const BLOCKS = 10; // 10 x 10 blocks
const BLOCK = 76; // block size incl. street (m)
const STREET = 18;
/** Gable roofs rise this fraction of the house's short side (shared with the client). */
const GABLE = 0.25;
/** The four middle blocks are a park with the main watchtower. */
const PARK: Array<[number, number]> = [
  [4, 4],
  [4, 5],
  [5, 4],
  [5, 5],
];

const WALLS = [
  "#d9c9a8",
  "#c9b39a",
  "#e3d2c2",
  "#b7a58c",
  "#d6c3b0",
  "#a88f7a",
  "#cfc6b8",
  "#bfae9a",
  "#e0d6c4",
];
const ROOFS = [
  "#5a2a22",
  "#3f4a5c",
  "#4a3a30",
  "#6b3a2e",
  "#3d4a3a",
  "#55514c",
  "#463040",
];

function buildCity(): City {
  const rand = mulberry32(20261224);
  const houses: CityHouse[] = [];
  const half = (BLOCKS * BLOCK) / 2;

  for (let bx = 0; bx < BLOCKS; bx++) {
    for (let bz = 0; bz < BLOCKS; bz++) {
      if (PARK.some(([px, pz]) => px === bx && pz === bz)) continue;
      const x0 = -half + bx * BLOCK + STREET / 2;
      const z0 = -half + bz * BLOCK + STREET / 2;
      const inner = BLOCK - STREET;
      // two long plots per block, split one way or the other; a few left as gardens
      const alongX = rand() < 0.5;
      for (let i = 0; i < 2; i++) {
        {
          if (rand() < 0.08) continue;
          const half2 = inner / 2;
          const cxPlot = alongX ? x0 + inner / 2 : x0 + half2 * i + half2 / 2;
          const czPlot = alongX ? z0 + half2 * i + half2 / 2 : z0 + inner / 2;
          // huge houses: roofs long enough to land a sleigh on and roam around
          const width = 40 + rand() * 12; // the long side
          const depth = 20 + rand() * 6;
          const x = cxPlot + (rand() - 0.5) * 2;
          const z = czPlot + (rand() - 0.5) * 2;
          // taller houses toward the middle of town
          const central = 1 - Math.min(1, Math.hypot(x, z) / half);
          const height = 7 + rand() * 5 + central * 6;
          // mostly flat roofs: those are the landing pads
          const roof: CityHouse["roof"] = rand() < 0.3 ? "gable" : "flat";
          // the front wall (with the ladder) faces the street, not the neighbour
          const rotation = (alongX ? 0 : Math.PI / 2) + (i === 0 ? Math.PI : 0) + (rand() - 0.5) * 0.06;
          // chimney sits on one roof slope, off-centre
          const cx = (rand() - 0.5) * width * 0.6;
          const cz = (rand() < 0.5 ? -1 : 1) * depth * 0.22;
          const cos = Math.cos(rotation);
          const sin = Math.sin(rotation);
          const roofRise =
            roof === "gable" ? Math.min(width, depth) * GABLE : 0;
          const top =
            height + roofRise * (1 - Math.abs(cz) / (depth / 2)) + 1.6;
          houses.push({
            house_id: `H-${String(houses.length + 1).padStart(3, "0")}`,
            x: Math.round(x * 10) / 10,
            z: Math.round(z * 10) / 10,
            width: Math.round(width * 10) / 10,
            depth: Math.round(depth * 10) / 10,
            height: Math.round(height * 10) / 10,
            rotation,
            roof,
            wall_color: WALLS[Math.floor(rand() * WALLS.length)],
            roof_color: ROOFS[Math.floor(rand() * ROOFS.length)],
            chimney: {
              x: Math.round((x + cx * cos + cz * sin) * 100) / 100,
              z: Math.round((z - cx * sin + cz * cos) * 100) / 100,
              top: Math.round(top * 100) / 100,
            },
            awake_phase: rand() * Math.PI * 2,
          });
        }
      }
    }
  }

  // street intersections sit at -half + i * BLOCK
  const at = (i: number) => -half + i * BLOCK;
  const towers: CityWatchtower[] = [
    {
      tower_id: "T-1",
      x: 0,
      z: 0,
      height: 36,
      phase: 0,
      speed: 0.3,
      reach: 140,
    },
    {
      tower_id: "T-2",
      x: at(2),
      z: at(2),
      height: 26,
      phase: 2.1,
      speed: -0.45,
      reach: 75,
    },
    {
      tower_id: "T-3",
      x: at(8),
      z: at(8),
      height: 26,
      phase: 4.2,
      speed: 0.4,
      reach: 75,
    },
    {
      tower_id: "T-4",
      x: at(8),
      z: at(2),
      height: 26,
      phase: 1.1,
      speed: -0.35,
      reach: 75,
    },
    {
      tower_id: "T-5",
      x: at(2),
      z: at(8),
      height: 26,
      phase: 3.3,
      speed: 0.5,
      reach: 75,
    },
    {
      tower_id: "T-6",
      x: at(5),
      z: at(1),
      height: 24,
      phase: 0.7,
      speed: 0.45,
      reach: 60,
    },
    {
      tower_id: "T-7",
      x: at(5),
      z: at(9),
      height: 24,
      phase: 2.8,
      speed: -0.45,
      reach: 60,
    },
    {
      tower_id: "T-8",
      x: at(1),
      z: at(5),
      height: 24,
      phase: 5.0,
      speed: 0.4,
      reach: 60,
    },
    {
      tower_id: "T-9",
      x: at(9),
      z: at(5),
      height: 24,
      phase: 3.9,
      speed: -0.4,
      reach: 60,
    },
  ];

  const runwayZ = half + 55;
  return {
    name: "Hollyhock City",
    size: BLOCKS * BLOCK,
    grid: { blocks: BLOCKS, block: BLOCK, street: STREET, park: PARK },
    bounds: half + 260,
    night_seconds: 420,
    max_busts: 3,
    // arrive through the portal high over the southern outskirts, heading north
    spawn: { x: 0, y: 70, z: half + 190 },
    runway: { x1: -210, x2: 210, z: runwayZ, width: 22 },
    // the way home: a portal in the sky beyond the north edge
    portal: { x: 0, y: 70, z: -(half + 90), radius: 13 },
    houses,
    towers,
  };
}

export const city = buildCity();

/** Is a house's window lit (kids awake) at server time t (seconds)? Shared with the client. */
export function kidsAwake(house: CityHouse, t: number): boolean {
  return Math.sin(t * 0.21 + house.awake_phase) > 0.62;
}
