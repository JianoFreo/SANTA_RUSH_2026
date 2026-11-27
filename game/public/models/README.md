# Character models

Put real, sculpted models here as **.glb** files with these exact names.
The game picks each one up on the next page load. No code changes are needed,
and any missing file falls back to the built-in procedural model.

| File            | Used for                         | Fitted to   |
|-----------------|----------------------------------|-------------|
| `santa.glb`     | the player                       | 2.35 m tall |
| `elf.glb`       | every elf (outfit tinted per elf) | 1.5 m tall  |
| `mrs-claus.glb` | Mrs. Claus                       | 1.95 m tall |
| `snowman.glb`   | Frost                            | 3.1 m tall  |
| `reindeer.glb`  | Comet, the stable and sleigh team | 2.4 m tall  |
| `sleigh.glb`    | the sleigh                       | 5.6 m long  |

- **Any scale or origin works.** Models are auto-scaled, stood on the ground and centred.
- **Rigged models** play their own clips, matched by name:
  idle / walk (or run) / work (or hammer) / talk (or wave).
- **Static sculpts** (no skeleton) are fine too. They get a procedural walk bob, lean and nod.
- **If a model faces the wrong way**, set `yaw` for its slot in
  `src/game/components/Characters/models/modelSlots.ts` (for example `Math.PI`).
- **Elf outfits:** materials whose name contains tunic/shirt/coat/jacket/outfit/cloth/top
  take each elf's colour. Edit `tintMaterials` if your model names them differently.
- **FBX or OBJ downloads:** convert to .glb first (Blender: File > Import, then
  File > Export > glTF 2.0 (.glb)).
- **Licences:** CC-BY models need credit. Add the author and link to `CREDITS.md`
  in the project root.
