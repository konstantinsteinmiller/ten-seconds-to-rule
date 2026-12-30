# Ten Seconds to Rule

You're king, everybody wants your chair, and every decision takes exactly ten
seconds. Make a ruling, raid the chest, win the duel with sword or lance, pass the sentence. Three
challengers, three trials, three endings, about five minutes per reign.

A 3D browser game made for a game jam with the theme "10 Seconds". It runs on
desktop and phones, in both orientations, with no download and no account.

- **Store texts, how to play, controls:** [description.md](description.md)
- **Game design:** [GDD.md](GDD.md)
- **Look:** [art-style.md](art-style.md)
- **Credits and licences:** [CREDITS.md](CREDITS.md)

## Quick start

Needs Node 22.18 or newer (the asset scripts are TypeScript run by Node) and pnpm.

```bash
pnpm install
pnpm dev          # http://localhost:2610
pnpm test         # rules, figures, z-fighting, triangle budget, voices
pnpm type-check
pnpm build        # type-check + dist/
pnpm build:itch   # the same, packed as ten-seconds-to-rule-<version>.zip
```

The zip has `index.html` at its root and loads nothing from other servers, so
it can be uploaded to itch.io as it is.

Add `?tier=low` to the address to force the light picture for weak devices. The
game switches to it by itself when frames get slow.

## How it is built

Vue 3 for the interface, three.js for the hall, Web Audio for sound, TypeScript
throughout.

| Folder | What is in it |
|---|---|
| `src/game/sim` | The rules. No graphics, fixed 60 steps a second, same input = same result |
| `src/game/stage` | The hall, the figures, their movement, camera and effects |
| `src/game/audio` | Music, effects and the Herald's voice |
| `src/components` | The interface |
| `scripts/models` | Builds the hall and packs all models into one file |
| `tools/sculpt` | Sculpts the figures in Blender and makes the light versions |
| `tools/motion` | Turns motion capture into the game's movements |
| `tools/art-desk` | Queue for the painted interface art |
| `tests` | Vitest |

Store pictures: `node scripts/screenshots.mjs` (dev server running) and
`python scripts/promo/covers.py` write into `promotion/`.

Trailer: `pnpm cinematic-trailer` plays the shots in the running game and writes
`promotion/videos/ten-seconds-to-rule-cinematic-trailer.mp4`; `--draft` makes a small one.

After a change to the hall or a figure, pack the models again:

```bash
node --experimental-strip-types scripts/models/bake.ts
```

What was decided along the way and what is still open:
[outstanding-decisions.md](outstanding-decisions.md).
