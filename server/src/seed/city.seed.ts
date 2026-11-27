// The delivery city: a big snowy grid of rooftops reached through the portal.
// Generated on the server (deterministic) so it can check that a delivery
// really happened at a chimney. The client draws it from this same data.
import type { City, CityHouse, CityWatchtower } from "../types/world.types.js";
import { mulberry32 } from "../utils/random.js";

const BLOCKS = 8; // 8 x 8 blocks
const BLOCK = 34; // block size incl. street (m)
const STREET = 12;
/** The four middle blocks are a park with the main watchtower. */
const PARK: Array<[number, number]> = [
  [3, 3],
  [3, 4],
  [4, 3],
  [4, 4],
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
          if (rand() < 0.12) continue;
          const plot = inner / 2;
          const width = 6 + rand() * 3.5;
          const depth = 6 + rand() * 3;
          const x = x0 + plot * px + plot / 2 + (rand() - 0.5) * 1.5;
          const z = z0 + plot * pz + plot / 2 + (rand() - 0.5) * 1.5;
          // taller houses toward the middle of town
          const central = 1 - Math.min(1, Math.hypot(x, z) / half);
          const height = 5 + rand() * 4 + central * 5;
          const roof: CityHouse["roof"] = rand() < 0.7 ? "gable" : "flat";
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
    { tower_id: "T-1", x: 0, z: 0, height: 32, phase: 0, speed: 0.4, reach: 80 },
    { tower_id: "T-2", x: at(2), z: at(2), height: 22, phase: 2.1, speed: -0.55, reach: 45 },
    { tower_id: "T-3", x: at(6), z: at(6), height: 22, phase: 4.2, speed: 0.5, reach: 45 },
    { tower_id: "T-4", x: at(6), z: at(2), height: 22, phase: 1.1, speed: -0.45, reach: 45 },
    { tower_id: "T-5", x: at(2), z: at(6), height: 22, phase: 3.3, speed: 0.6, reach: 45 },
  ];

  const runwayZ = half + 45;
  return {
    name: "Hollyhock City",
    size: BLOCKS * BLOCK,
    grid: { blocks: BLOCKS, block: BLOCK, street: STREET, park: PARK },
    bounds: half + 200,
    night_seconds: 300,
    max_busts: 3,
    // arrive through the portal high over the southern outskirts, heading north
    spawn: { x: 0, y: 60, z: half + 140 },
    runway: { x1: -110, x2: 110, z: runwayZ, width: 18 },
    // the way home: a portal in the sky beyond the north edge
    portal: { x: 0, y: 60, z: -(half + 60), radius: 12 },
    houses,
    towers,
  };
}

export const city = buildCity();

/** Is a house's window lit (kids awake) at server time t (seconds)? Shared with the client. */
export function kidsAwake(house: CityHouse, t: number): boolean {
  return Math.sin(t * 0.21 + house.awake_phase) > 0.62;
}
