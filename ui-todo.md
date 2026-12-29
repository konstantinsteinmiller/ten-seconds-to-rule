# UI art: what is painted and what is not

22 of 22 sheets are painted. This file is written by `node tools/art-desk/todo.mjs`.

## To go on (also after Gemini's limit)

1. `node tools/art-desk/court.mjs` paints every sheet that is missing, one after the other, and stops by itself at the limit. Start it again later: it goes on where it stopped.
2. `python tools/art-desk/cut.py` cuts all sheets into `public/images/ui/`. The game takes a painted piece as soon as it is there and draws its own stand-in where one is missing.
3. `node tools/art-desk/todo.mjs` writes this list again.

To have a sheet painted anew: move its file out of `art-sheets/painted/` and start with step 1. What is asked for is in `tools/art-desk/sheets.mjs`.

## Sheets

- [x] **dial**: countdown in the middle of the HUD. Painted, 1 of 1 pieces cut. Pieces: dial
- [x] **blade**: the ruler's health. Painted, 1 of 1 pieces cut. Pieces: blade
- [x] **foe**: the challenger's guard. Painted, 1 of 1 pieces cut. Pieces: foe
- [x] **scroll**: the three decrees. Painted, 1 of 1 pieces cut. Pieces: scroll
- [x] **tray**: shelf of the satchel. Painted, 1 of 1 pieces cut. Pieces: tray
- [x] **kit**: wax seals, ribbon, buttons, plate, keycap, shield. Painted, 9 of 9 pieces cut. Pieces: seal, seal-broken, seal-gold, ribbon, button, button-dark, plate, keycap, shield
- [x] **plates**: frame of every panel, button and label. Painted, 8 of 8 pieces cut. Pieces: plate-iron, plate-crimson, plate-vellum, plate-cobalt, plate-leather, plate-iron-on, plate-vellum-on, plate-crimson-on
- [x] **trials**: . Painted, 8 of 8 pieces cut. Pieces: icon-scales, push-hand, stamp-press, fire-bowl, petition-burning, gold-sack, splat, icon-traitor
- [x] **desk**: . Painted, 1 of 1 pieces cut. Pieces: desk
- [x] **load-frame**: . Painted, 1 of 1 pieces cut. Pieces: load-frame
- [x] **load-bar**: . Painted, 1 of 1 pieces cut. Pieces: load-bar
- [x] **logo-wide**: . Painted, 0 of 1 pieces cut. Pieces: logo-wide
- [x] **logo**: . Painted, 1 of 1 pieces cut. Pieces: logo
- [x] **gems**: the ten seconds round the dial. Painted, 3 of 3 pieces cut. Pieces: gem-lit, gem-late, gem-out
- [x] **relics**: satchel and relic buttons. Painted, 6 of 6 pieces cut. Pieces: relic-seal, relic-flask, relic-spurs, relic-horn, relic-whetstone, relic-phial
- [x] **decrees**: emblem on every decree. Painted, 10 of 10 pieces cut. Pieces: decree-forgive, decree-levy, decree-ignore, decree-sanctuary, decree-ember, decree-vault, decree-ash, decree-stone, decree-mercy, decree-silence
- [x] **icons**: score, tyranny, blows, trials, tally. Painted, 12 of 12 pieces cut. Pieces: icon-heart, icon-crown, icon-tyranny, icon-cleave, icon-parry, icon-dash, icon-hourglass, icon-coin, icon-tomato, icon-dagger, icon-loyal, icon-skull
- [x] **petitions**: the letters of the petitions trial. Painted, 6 of 6 pieces cut. Pieces: petition-true, petition-true-2, petition-false, petition-false-2, petition-false-3, petition-stamped
- [x] **endings**: crest of the three endings. Painted, 3 of 3 pieces cut. Pieces: ending-true, ending-iron, ending-shattered
- [x] **portraits**: faces beside the words of the Herald and the challengers. Painted, 6 of 6 pieces cut. Pieces: face-herald, face-vance, face-gorgoroth, face-regent, face-ruler, face-crowd
- [x] **signs**: mercy, move, pause, lock, chain, thumb stick. Painted, 8 of 8 pieces cut. Pieces: sign-mercy, sign-move, sign-pause, sign-lock, sign-chain, stick-base, stick-knob, sign-loyal
- [x] **glass**: window behind the throne. Painted, 1 of 1 pieces cut. Pieces: glass

## Drawn by code on purpose

- **Attack marks on the floor, the ring over the strike, the ring of light round the arena**: they show the true reach and grow in time with the blow, so they are drawn to measure for every blow.
- **Fire, sparks, slashes, the coronation's leaves of gold and streams of light**: moving light, made on the graphics chip.
- **Coins, tomatoes, chest, throne, banners, hall and all figures**: 3D models.
- **Fills of the two blades**: they move with every hit, inside the painted frames.
