# Santa Rush: Evergleam Village

An open-world 3D game in React Three Fiber. You play Santa the night before the
night, roaming a snowy valley where the elves are making toys. Elves, Mrs. Claus,
a snowman and the reindeer all walk around and can be talked to. Six of them need
something found out in the world. Each batch of toys they make goes into your
sack, and once the sack is full Comet harnesses the sleigh for the Rush.
<img width="1502" height="698" alt="image" src="https://github.com/user-attachments/assets/e0fce0d4-a90b-48cf-8d45-3b5a889dee12" />
<img width="1507" height="717" alt="image" src="https://github.com/user-attachments/assets/09046023-4fbc-4d1c-9347-31b3dd8e2c86" />

## Run it

```bash
npm run install:all   # root, server, game
npm run dev           # server on :5000 + game on :5173 (Vite proxies /api)
```

Open http://localhost:5173. For production, run `npm run build` and then `npm start`.
Express serves the built game from `game/dist` on port 5000.

Run the tests with `npm test` (vitest + supertest on the server).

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
- **Workshop board**: every finished batch is broadcast over SSE to everyone playing. Other players' progress shows up as toasts.

## Architecture

The layout follows the TechCare conventions.

```
package.json            root scripts delegate with --prefix
server/                 Express 5 + TypeScript, ESM (.js import suffixes)
  src/server.ts         boot, load saves, SIGTERM/SIGINT -> flush + closeAllVillageStreams
  src/app.ts            CORS, json, routers, JSON 404 for unknown /api/*, static game/dist + SPA fallback
  src/config/           env.ts (ENV.*), store.ts (the persistence layer: Map + debounced JSON file)
  src/seed/world.seed.ts  world content (single source of truth, like TABLES)
  src/routes/           world.route.ts, player.route.ts
  src/middlewares/      save.middleware.ts (loads :save_id into res.locals.save), error.middleware.ts
  src/controllers/<area>/{get,post,update}Requests.controller.ts + dto/*.dto.ts namespaces
  src/services/village-sse/  hub (debounce 150 ms, ping 25 s, max 100 screens) + handlers
  src/utils/            generateId.ts (SAVE-YY-MMDD-NNNN, Manila day), validation.ts, random.ts
  src/tests/            vitest + supertest
game/                   React 19 + Vite + Tailwind 4 + react-three-fiber + drei
  src/lib/              axios.ts (the one HTTP client), env.config.ts
  src/interface/        shared types (World, Save, Game)
  src/services/village-sse/connectVillageStream.ts   signal-only SSE client
  src/hooks/, src/utils/   keyboard, terrain height, paths, forest, collision grid, sfx
  src/game/SantaRush.tsx   the shell: ?page=title|play|finale, loadData (Promise.allSettled), all actions
  src/game/pages/          TitleScreen, PlayScreen, FinaleScreen, LoadingScreen
  src/game/components/
    World/WorldCanvas.tsx + WorldCanvas/{Environment,Terrain,Forest,Lamps,Landmarks,Collectibles,Villagers,Player,...}
          Landmarks/ and Villagers/ hold the children that only those components use
    Characters/            Santa, Elf, Reindeer, Snowman, Mrs. Claus (shared, built from primitives)
    Hud/Hud.tsx + Hud/{SackMeter,QuestLog,Minimap,InteractPrompt,DialogueBox,Toasts,ControlsHelp}
```

**Server rules.** The server decides what happens to a save. A pickup is rejected
if the reported position is more than 8 m from the spawn, a turn-in is rejected
unless the inventory holds enough items, and the sleigh only launches when all six
tasks are done. `publishVillageChange()` runs after each successful write, just as
`publishQueueChange()` does.

**Per-frame state.** Positions change 60 times a second, so they live in a
`Runtime` ref that the shell owns, not in React state. The player, the villagers,
the minimap and the camera read and write that ref. React state only changes
when something meaningful happens: the nearest villager, the open dialogue, or the save.

**Saves.** The save id is kept in `localStorage`. On the server, saves are held in
memory and written to `server/data/saves.json` (gitignored). To move to Postgres,
change `config/store.ts`; the controllers do not need to change.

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
