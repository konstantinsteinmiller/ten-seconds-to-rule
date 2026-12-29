// node tools/art-desk/todo.mjs: writes ui-todo.md: every piece of art, painted or still drawn by code.
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SHEETS } from './sheets.mjs'
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'); const at = p => existsSync(resolve(ROOT, p))
const WHERE = { dial: 'countdown in the middle of the HUD', blade: "the ruler's health", foe: "the challenger's guard", scroll: 'the three decrees', tray: 'shelf of the satchel', kit: 'wax seals, ribbon, buttons, plate, keycap, shield', plates: 'frame of every panel, button and label', gems: 'the ten seconds round the dial', relics: 'satchel and relic buttons', decrees: 'emblem on every decree', icons: 'score, tyranny, blows, trials, tally', petitions: 'the letters of the petitions trial', endings: 'crest of the three endings', portraits: 'faces beside the words of the Herald and the challengers', signs: 'mercy, move, pause, lock, chain, thumb stick', glass: 'window behind the throne' }
const state = id => (['png', 'jpg'].some(e => at(`art-sheets/painted/${id}.${e}`)) ? 'x' : ' ')
const rows = Object.entries(SHEETS).map(([id, s]) => { const names = s.cut?.names?.filter(Boolean).map(n => (s.cut.nine ? `plate-${n}` : n)) ?? [id]; const cut = names.filter(n => at(`public/images/ui/${n}.webp`)).length; return `- [${state(id)}] **${id}**: ${WHERE[id] ?? ''}. ${state(id) === 'x' ? `Painted, ${cut} of ${names.length} pieces cut.` : 'Still drawn by code.'} Pieces: ${names.join(', ')}` })
const open = Object.keys(SHEETS).filter(id => state(id) === ' ').length
writeFileSync(resolve(ROOT, 'ui-todo.md'), `# UI art: what is painted and what is not

${Object.keys(SHEETS).length - open} of ${Object.keys(SHEETS).length} sheets are painted. This file is written by \`node tools/art-desk/todo.mjs\`.

## To go on (also after Gemini's limit)

1. \`node tools/art-desk/court.mjs\` paints every sheet that is missing, one after the other, and stops by itself at the limit. Start it again later: it goes on where it stopped.
2. \`python tools/art-desk/cut.py\` cuts all sheets into \`public/images/ui/\`. The game takes a painted piece as soon as it is there and draws its own stand-in where one is missing.
3. \`node tools/art-desk/todo.mjs\` writes this list again.

To have a sheet painted anew: move its file out of \`art-sheets/painted/\` and start with step 1. What is asked for is in \`tools/art-desk/sheets.mjs\`.

## Sheets

${rows.join('\n')}

## Drawn by code on purpose

- **Attack marks on the floor, the ring over the strike, the ring of light round the arena**: they show the true reach and grow in time with the blow, so they are drawn to measure for every blow.
- **Fire, sparks, slashes, the coronation's leaves of gold and streams of light**: moving light, made on the graphics chip.
- **Coins, tomatoes, chest, throne, banners, hall and all figures**: 3D models.
- **Fills of the two blades**: they move with every hit, inside the painted frames.
`)
console.log(`ui-todo.md: ${open} sheets to paint`)
