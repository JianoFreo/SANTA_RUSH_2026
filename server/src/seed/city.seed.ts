// The delivery city: a big snowy grid of rooftops reached through the portal.
// Generated on the server (deterministic) so it can check that a delivery
// really happened at a chimney. The client draws it from this same data.
import type { City, CityHouse, CityWatchtower } from "../types/world.types.js";
import { mulberry32 } from "../utils/random.js";

const BLOCKS = 10; // 10 x 10 blocks
const BLOCK = 60; // block size incl. street (m)
const STREET = 16;
/** The four middle blocks are a park with the main watchtower. */
const PARK: Array<[number, number]> = [
  [4, 4],
  [4, 5],
  [5, 4],
  [5, 5],
];

const WALLS = ["#d9c9a8", "#c9b39a", "#e3d2c2", "#b7a58c", "#d6c3b0", "#a88f7a", "#cfc6b8", "#bfae9a", "#e0d6c4"];
const ROOFS = ["#5a2a22", "#3f4a5c", "#4a3a30", "#6b3a2e", "#3d4a3a", "#55514c", "#463040"];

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
      // 2 x 2 plots per block, some left empty (gardens) so the skyline breathes
      for (let px = 0; px < 2; px++) {
        for (let pz = 0; pz < 2; pz++) {
          if (rand() < 0.1) continue;
          const plot = inner / 2;
          // big houses: long enough to land a sleigh on, wide enough to walk around up there
          const width = 13 + rand() * 5;
          const depth = 11 + rand() * 4;
          const x = x0 + plot * px + plot / 2 + (rand() - 0.5) * 2;
          const z = z0 + plot * pz + plot / 2 + (rand() - 0.5) * 2;
          // taller houses toward the middle of town
          const central = 1 - Math.min(1, Math.hypot(x, z) / half);
          const height = 7 + rand() * 5 + central * 7;
          const roof: CityHouse["roof"] = rand() < 0.55 ? "gable" : "flat";
          const rotation = (rand() < 0.5 ? 0 : Math.PI / 2) + (rand() - 0.5) * 0.12;
          // chimney sits on one roof slope, off-centre
          const cx = (rand() - 0.5) * width * 0.5;
          const cz = (rand() < 0.5 ? -1 : 1) * depth * 0.22;
          const cos = Math.cos(rotation);
          const sin = Math.sin(rotation);
          const roofRise = roof === "gable" ? Math.min(width, depth) * 0.35 : 0;
          const top = height + roofRise * (1 - Math.abs(cz) / (depth / 2)) + 1.6;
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
    { tower_id: "T-1", x: 0, z: 0, height: 36, phase: 0, speed: 0.35, reach: 110 },
    { tower_id: "T-2", x: at(2), z: at(2), height: 24, phase: 2.1, speed: -0.5, reach: 60 },
    { tower_id: "T-3", x: at(8), z: at(8), height: 24, phase: 4.2, speed: 0.45, reach: 60 },
    { tower_id: "T-4", x: at(8), z: at(2), height: 24, phase: 1.1, speed: -0.4, reach: 60 },
    { tower_id: "T-5", x: at(2), z: at(8), height: 24, phase: 3.3, speed: 0.55, reach: 60 },
    { tower_id: "T-6", x: at(5), z: at(1), height: 22, phase: 0.7, speed: 0.5, reach: 50 },
    { tower_id: "T-7", x: at(5), z: at(9), height: 22, phase: 2.8, speed: -0.5, reach: 50 },
    { tower_id: "T-8", x: at(1), z: at(5), height: 22, phase: 5.0, speed: 0.45, reach: 50 },
    { tower_id: "T-9", x: at(9), z: at(5), height: 22, phase: 3.9, speed: -0.45, reach: 50 },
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
    runway: { x1: -170, x2: 170, z: runwayZ, width: 20 },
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
