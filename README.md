<h1 align="center">Santa Rush: Evergleam Village</h1>

<p align="center">
  <strong>An open-world 3D Christmas adventure built with React Three Fiber.</strong>
  <br />
  Explore a snowy valley as Santa, interact with villagers, complete six quests, collect toys, fill your sack, and prepare the sleigh for the Christmas Eve Rush.
</p>

<p align="center">
  <a href="https://santa-rush-evergleam.onrender.com/">
    <img src="https://img.shields.io/badge/▶_PLAY_IT_LIVE_HERE!!!-2E8B57?style=for-the-badge" alt="Play Live" />
  </a>
  <br />
  <strong>Share the link with your friends so you can play together!</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.0.0-orange" alt="version: 1.0.0" />
  <img src="https://img.shields.io/badge/react-19-blue" alt="react: 19" />
  <img src="https://img.shields.io/badge/three.js-0.187-blue" alt="three.js: 0.187" />
  <img src="https://img.shields.io/badge/typescript-7-blue" alt="typescript: 7" />
  <img src="https://img.shields.io/badge/express-5-brightgreen" alt="express: 5" />
  <img src="https://img.shields.io/badge/websockets-realtime-brightgreen" alt="websockets: realtime" />
  <img src="https://img.shields.io/badge/database-postgresql-brightgreen" alt="database: postgresql" />
  <img src="https://img.shields.io/badge/players-multiplayer-brightgreen" alt="players: multiplayer" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/react--three--fiber-9-blueviolet" alt="react-three-fiber: 9" />
  <img src="https://img.shields.io/badge/drei-10-blueviolet" alt="drei: 10" />
  <img src="https://img.shields.io/badge/post--processing-bloom%20%2B%20AO-blueviolet" alt="post-processing: bloom + AO" />
  <img src="https://img.shields.io/badge/lighting-HDRI-blueviolet" alt="lighting: HDRI" />
  <img src="https://img.shields.io/badge/characters-SDF%20sculpted-blueviolet" alt="characters: SDF sculpted" />
  <img src="https://img.shields.io/badge/world-procedural%203D-blueviolet" alt="world: procedural 3D" />
</p>

<p align="center">
  <img width="100%" alt="Santa Rush village" src="https://github.com/user-attachments/assets/e0fce0d4-a90b-48cf-8d45-3b5a889dee12" />
</p>

<p align="center">
  <img width="100%" alt="Santa Rush world" src="https://github.com/user-attachments/assets/09046023-4fbc-4d1c-9347-31b3dd8e2c86" />
</p>

## Tech stack

### Game client (`game/`)

| Area | Tech |
|---|---|
| UI framework | React 19, React Router 8 |
| Language | TypeScript 7 |
| 3D engine | Three.js, React Three Fiber 9, Drei 10 |
| Post-processing | `@react-three/postprocessing`, `postprocessing`, N8AO ambient occlusion |
| Styling | Tailwind CSS 4 (Vite plugin) |
| Build tool | Vite 8 |
| HTTP client | Axios |
| Characters | Signed-distance-field sculpts meshed with marching cubes in Web Workers |
| Assets | Poly Haven CC0 PBR textures and night HDRI |

### Server (`server/`)

| Area | Tech |
|---|---|
| Runtime | Node.js, TypeScript (run with `tsx` in development) |
| API | Express 5, CORS |
| Real-time multiplayer | WebSockets (`ws`) on the same HTTP server, at `/ws` |
| Database | PostgreSQL: Serverless in production, embedded PGlite locally (no setup needed) |
| Auth | JWT (`jsonwebtoken`), passwords hashed with `bcryptjs` |
| Config | `dotenv` |
| Tests | Vitest, Supertest |
| Dev tooling | Nodemon |

### Project and hosting

| Area | Tech |
|---|---|
| Monorepo | Root npm scripts with `concurrently` (`npm run dev` starts the server and the game together) |
| Hosting | Render (one web service runs the API, the WebSocket server and the built game) |
| Database hosting | Neon |

## Controls

| Keys | Action |
|---|---|
| WASD / arrows | Walk (relative to the camera) |
| Shift | Run |
| Space | Hop |
| E / Enter | Talk to the nearest villager |
| 1-3, Esc | Pick a dialogue choice, leave |
| Mouse drag, wheel | Orbit, zoom |
| Q / R | Turn the camera |
| M | Mute |

## The world

The valley is 345 m across, walled in by mountains, with the plaza tree at its centre.

- **Village**: Grand Toy Workshop (with a present conveyor), four toy stalls (carpentry, paint, wrapping, candy) where elves work, cottages, Claus Cottage, the reindeer stable and the sleigh.
- **Out in the valley**: Whispering Pines (E), Lumber Camp (N), North Overlook (far N), Peppermint Grove with candy-cane trees (NW), Glimmer Lake with slippery ice (W), Ice Cave (far SW), Ribbon Hills and the tallest peak (SE).
- **Tasks**: Tinsel, Bramble, Juniper, Pip, Clove and Comet each need items found out in the valley. Items for an active task show a light beam and appear on the minimap. Finished toys appear in the world: a train circles the plaza tree, toys fill the stall shelves and the sleigh lanterns light up.
- **Workshop board**: every finished batch is broadcast over WebSockets to everyone playing. Other players' progress shows up as toasts.

## Graphics

- **Rendering**: ACES tone mapping, N8AO ambient occlusion, bloom, vignette, SMAA,
  image-based lighting from a night HDRI, soft 4096px moon shadows, and exponential fog.
  The **Graphics: High / Low** button in the HUD turns the post-processing off and lowers
  the shadow and pixel resolution for slower machines. The choice is saved in the browser.
- **Surfaces**: scanned PBR textures (colour, normal, roughness). Every mesh uses metric
  UVs (`surfaces.ts` → `metricBox`), so a plank or slate tile is the same real size everywhere.
- **Procedural shapes**: pines and firs are stacked tiers of drooping, noise-warped branches
  with patchy snow on top (`utils/treeGeometry.ts`, 5 variants, instanced). Boulders are
  displaced spheres with snow on their upward faces.
- **Sculpted characters and the sleigh**: each body piece (torso, head, arm, leg) is a signed
  distance field. Its parts are smooth-unioned into one continuous surface, and noise in the
  field gives fur, beards and snow real clumps. Marching cubes then meshes it inside Web Workers
  (`components/Characters/sculpt/`), so the game never stalls; each piece appears as soon as it
  is ready. Every surface region (velvet, fur, hair, skin, leather, knit, linen, lacquer, metal,
  snow) wears its own scanned texture. The elves share one set of sculpts and get their outfit
  colour as a material tint. To change a character, edit its recipe in `sculpt/figures.ts`.

Texture and HDRI credits: [Poly Haven](https://polyhaven.com), CC0. Textures: `snow_02`,
`bark_brown_02`, `brown_planks_05`, `red_slate_roof_tiles_01`, `cobblestone_floor_01`,
`aerial_rocks_02`, `velour_velvet`, `wool_boucle`, `knitted_fleece`, `fabric_leather_02`,
`rough_linen`. HDRI: `kloppenheim_02`. Ambient occlusion: [n8ao](https://github.com/N8python/n8ao).
