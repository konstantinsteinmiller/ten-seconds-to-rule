# Figures

Made by script in Blender, without a window: `tools/sculpt/build.py`, one figure per run.

- `high/*.glb`: the sculpts, about 25,000 triangles each.
- `game/*.json`: the light versions the game uses, with weights for the 31 bones of `tools/sculpt/rig.json`.

| Figure | Triangles in the game | From far away |
|---|---|---|
| Ruler | 7,888 | |
| Captain Vance | 7,906 | |
| Gorgoroth | 7,954 | |
| Regent | 7,864 | |
| Knight (onlooker) | 4,952 | 1,126 |
| Fiend (onlooker) | 4,962 | 1,112 |
| The ruler's horse | 4,846 | 1,110 |
| Vance's horse | 4,846 | 1,110 |
| Gorgoroth's horse | 4,846 | 1,140 |
| The Regent's horse | 4,846 | 1,110 |

`scripts/models/bake.ts` packs them with the hall into `public/models/court.bin`.
