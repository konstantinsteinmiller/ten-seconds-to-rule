# TEN SECONDS TO RULE — implementation plan

Source: `GDD.md`. Open choices: `outstanding-decisions.md`. This file is the resume
point: the log at the bottom says what is done.

## Stack

Vite, Vue 3 (pug templates), TypeScript, three.js `WebGLRenderer` (WebGL2), Web Audio,
Vitest. No physics engine, no router, no UI library.

## Shape of the code

- `src/game/sim/` — pure and deterministic, no DOM and no three.js. Fixed step 1/60 s.
  - `clock.ts` the 10.000 s phase clock and its tick events
  - `data.ts` courts, decrees, relics, tuning numbers
  - `clash.ts` movement, cleave, parry, dash, champion patterns, hazards
  - `finisher.ts` three beats, execute or spare
  - `session.ts` the reign: phases, tyranny, score, retries, endings
- `src/game/stage/` — three.js: hall, figures, crowd, clock ring, marks, effects, camera
- `src/game/audio/` — effects, music, herald queue with ducking
- `src/game/engine.ts` — the one frame loop: input, sim steps, stage, HUD snapshot
- `src/components/` — HUD. Reads one snapshot object, sends commands back.
- `src/save.ts` — one object, `ten_seconds_to_rule_state`

The stage, audio and HUD only listen to events from the simulation. None of them
decides a game rule, so tests and bots can play full reigns in Node.

## The reign

Six phases of 10 s, three courts, then the ending.

- **Decree.** Three cards. The pick can change until it is sealed (same card again) or
  the clock hits 0.0. Sealing makes the clock race down and pays score.
- **Satchel.** Two slots (three with Seize the Vault). Lid slams at 0.0.
- **Clash.** Break the champion's posture. Outcome: flawless, bloodied, cornered, fallen.
  A fallen ruler gets up again after a moment and fights on for a better last stand.
- **Verdict.** Camera rail, letterbox, a 1.2 s sigil prompt after a clash without damage.
- **Finisher.** Beats at 7.2, 4.2 and 1.3 s remaining. Blade executes, flat of the blade
  spares. Needed: 1 beat, or 2 after a fall.
- **Coronation.** 10 s of roar or mockery, no skip. Then the next court, a retry of this
  court, or the ending.

Endings: Shattered Crown (final sentence failed), Iron Tyrant (net tyranny 2 or more),
True Sovereign (below that, or True Mercy with a spared Regent).

## Order of work

1. Scaffold, donor files moved aside
2. Simulation and tests
3. Hall, figures, crowd, materials
4. Phase direction and camera for landscape and portrait
5. Clash feel and indicators (`indicator-polish`)
6. HUD, touch controls, wordless control lessons, pause
7. Audio: effects, music in 10 s phrases, herald voice (`voice-over-pipeline`)
8. Save and resume
9. Quality tiers, loader first, sharpness (`render-sharpness-guard`)
10. QA: tests, bots for every ending, browser runs, itch build

## Standard requirements

- High fidelity, interactions feel good, effects within a CPU/GPU budget.
- Starts in the first scene, no main menu. The loader shows first and keeps moving.
- Responsive from 320×658 portrait to fullscreen desktop, safe areas respected.
- Never drawn below the display's pixel ratio.
- Every indicator is polished from its first version, in one language.
- Controls are taught with glyphs that stay until used, never with timed text.
- All state lives in one saved object.

## Jam checklist (GDD section 11)

- [x] Look: ink outlines, crimson banners, sword emblems, kneeling knights and fiends, braziers
- [x] Every phase visibly runs from 10.0 to 0.0
- [x] Satchel locks at 0.0 with sound and picture
- [x] Celebration and mockery run the full 10.0 s, no skip
- [x] Three courts and three endings reachable

## Log

- **1 Scaffold.** Vite project in the root; everything of mega-droid stands in `_base-mega-droid/`
  (ignored by git).
- **2 Simulation.** `src/game/sim`. The finisher and the reign ended up in one file, `reign.ts`.
  `bot.ts` plays whole reigns for the tests and the browser scripts.
- **3 Models.** Sculpted in code: `node scripts/models/bake.ts [names]` writes
  `public/models/court.bin`. Look at them with `lab.html?m=ruler,vance` on the dev server.
- **4 Stage.** `src/game/stage`: `stage.ts` directs, `poses.ts` holds the key poses, `view.ts` the
  camera rig and the last picture pass (bloom, vignette, ink frame).
- **5 Marks.** `src/game/fx`. The language is in GDD section 7.
- **6 HUD.** `src/components`, all words in `src/text.ts`, plates in `src/plates.ts`.
- **7 Sound.** Effects and instruments are maths (`synth.ts`, worked out in a worker), the score is
  `score.ts` (96 beats a minute, 16 beats a phase). Herald: `node scripts/voice/generate.mjs`.
- **8 Save.** `src/save.ts`, one object, resumes at the last court begun.
- **9 Speed and sharpness.** Hidden 3D things are compiled and drawn once behind the loader; the HUD
  is painted once behind the title. Measured, alternating runs: painting it behind the loader cost
  0.7 s of boot (2.4 s against 1.75 s), never painting it cost 0.4 to 0.9 s of stutter in the first
  clash. Tried without gain and taken back: one graphics context instead of two.
- **10 Strict frames.** The sound worker is built into the bundle and has a fallback without a
  worker; the copied storage shim no longer crashes when storage is blocked.

### Checks

| What | How |
|---|---|
| Rules, balance, marks, sound, save, flush faces | `pnpm test` |
| Pictures of any phase | `node scripts/tour.mjs <out> --court 2 --shots P2:4,P5:6 [--touch --size 360x658]` |
| A court in real time, real keys or fingers | `node scripts/play.mjs <url> <out> [--touch]` |
| Boot and frame times | `node scripts/live.mjs <url> [--throttle 4] [--court 3]` |
| itch.io archive | `pnpm build:itch` |

The browser scripts need `window.__game`: the dev server, or `vite build --mode qa --outDir dist-qa`.

## Round 2: presentation (from 2026-12-29, jam closes 2026-12-31 15:00 UTC)

Asked for by the owner, passed on by the session of the other jam game. Version 1.0.0 stays as the
fallback (`ten-seconds-to-rule-1.0.0.zip`, source in `round1-source.zip`).

### Triangle budget: 60,000 for everything on stage in one picture

| What | Triangles |
|---|---|
| Ruler | 7,888 |
| Contestor (one at a time) | up to 7,954 |
| Bystanders: the 3 nearest in full, about 4,960 each | 14,900 |
| Bystanders: 11 further away, about 1,120 each | 12,300 |
| Hall, throne, props, merged | 12,520 |
| Effects, coins, flames, marks | under 2,000 |

- The ink hull draws every figure twice, so it goes; the outline becomes part of the last picture pass.
- Measured in the running game: about 53,000 in one picture, 15 to 23 draw calls. The shadow pass comes on top.
- Counted by a test over the baked models and in the running game (`qa.info`), shadow pass named apart.

### Order (each step ends playable, tests green)

1. **Budget and hall.** Screen-space ink; hall, throne and still props in one merged mesh, bevels off,
   hidden faces gone; new brazier; every surface checked for coplanar faces AND for shadow hatching.
2. **Figures.** Blender, headless: 25,000 triangle sculpt, thinned to 8,000 (ruler, Vance, Gorgoroth,
   Regent) and 5,000 (knight, fiend). Shoulders, elbows, hips and knees weighted for real bending.
3. **Movement.** Recorded human motion per action, moved onto the rig, with feet that stay put. Fight,
   parry, dash, hurt, fall, kneel, sit, sentence, hail. Crowd: watch, flinch, cheer, clap, jeer, each at
   its own time. A test walks every clip and fails on parts that cut into the body or a neighbour.
4. **Story and rhythm.** A short intro (why they fight you); a reason said before every clash;
   ten-second mini-games between the courts that fit the GDD.
5. **HUD.** Overhaul for contrast and a look of its own; Shift seals.
6. **Painted art.** Every drawn icon and plate listed in `ui-todo.md`, painted through the Art Desk as
   - **From the user, 2026-12-29:** the confetti at the coronation looks more realistic, may be a magical particle effect, and stays cheap on weak devices.
   far as the limit goes; the drawn ones stay as the fallback.
7. **Checks** as in round 1, on the new zip.

### State: 1.1.0 built on 2026-12-29, all seven steps done

- 49 tests, type-check, one court played with real keys and one with real touches: all pass.
- Sharp on desktop at 1x and on a phone at 3x. The zip runs in a sandboxed iframe and loads nothing from elsewhere.
- Seat: hips on the cushion, knees over its edge, soles on the step; the skirt hugs the thighs, the cape ends on the seat.
- Long frames of 0.3 to 0.9 s at the chest and at the first broken guard: gone (first use of a paint inside a moving bar).


## Round 3: verdict, weapons, store pictures (2026-12-29, version 1.2.0)

- **Verdict.** The ten seconds of watching are a game now: the scales (GDD 8.4). Rules in `src/game/sim/scales.ts`, on stage in `src/game/stage/scales.ts`.
- **Look of the trials.** Traitors: the hall in half shade, one light on whoever is looked at. Tribute: bigger coins and tomatoes with trails, a painted splat. Petitions: a painted desk, a press and a fire bowl.
- **No blade through its bearer.** `src/game/stage/blade.ts` turns the weapon clear of the posed skin in every picture. `tests/blade.spec.ts` measures every recording, a third of all changes between them and six fights: zero hits; nine whole reigns in the browser: zero hits.
- **No jumps.** While nobody strikes, the arm carries the weapon in a place of its own (`bear` in `motion.ts`) where nothing is in its way. `tests/smooth.spec.ts` allows at most 2 cm of change in speed per picture; the raised sword had 26 to 49.
- **Cost.** About 1 ms per figure and picture. A tight pose may try 28 places for the fist at most; before that limit it could take 0.15 s once in a fight.
- **Cape and hair.** `tests/collar.spec.ts` keeps the Regent's collar out of his hair.
- **Store pictures.** `scripts/screenshots.mjs` and `scripts/promo/covers.py`; why that cover: `promotion/ctr-experiments.md`.
- 68 tests, type-check, one court with real keys and one with real touches, sharpness on desktop and phone, the zip in an iframe: all pass.


## Round 4: the lists, the heavy blow, the sword dance (2026-12-30, version 1.3.0)

- **The lists.** Rules in `src/game/sim/joust.ts`, on stage in `src/game/stage/lists.ts`, `rider.ts` and `steed.ts`; props in `scripts/models/lists.ts`, horses from `tools/sculpt/horse.py`.
- **Gait.** Walk, trot, canter and gallop come from footfall timing, with each hoof planted while it carries (`steed.ts`). `tools/motion/steed.mjs` draws a sheet of poses.
- **Rings.** Oath and coronation have a closing ring to meet (`acclaim.ts`, `Rings.vue`).
- **Heavy blow and sword dance** (`clash.ts`, numbers in `MOVES` in `data.ts`). After-images are one extra draw (`Shades` in `cast.ts`).
- **Tests.** `joust`, `riding`, `moves` and more cases in `budget` and `blade`.


## Round 5: the joust can be won, hands let go of the reins (2026-12-30, version 1.3.1)

- **The misplaced hand.** After a joust the left hand kept holding reins that were gone, in every scene until the next court. `motion.ts` lets go once the rider is off; `tests/riding.spec.ts` compares everybody with a body that never rode.
- **Struck in the sentence.** Whoever had not been broken fell to the floor and popped up again within a third of a second. It is a stagger now.
- **The joust.** Numbers in `LISTS` in `data.ts` (`good`, `edge`, `late`, `guard`, `pull`). A simulated thumb that lands 0.45 m beside the middle of the ring threw the three of them in 13, 1 and 0 of 100 jousts before, in 100, 96 and 100 now. The lance follows a finger as it moves on the screen (`grip` in `lists.ts`).
- **Header on phones.** Gorgoroth's name pushed both bars off a narrow screen; it takes two lines now.
- 120 tests.

## The trailer (2026-12-30)

- **`pnpm cinematic-trailer`** plays 18 shots in the running game, picture by picture, five at a time, mixes the sound and writes `promotion/videos/ten-seconds-to-rule-cinematic-trailer.mp4` in about two and a half minutes. `--draft` is a small one in 45 seconds, `--mix-only` only does the sound and the final file.
- **Shots:** `tools/preview-video/film/shots.js` (who stands where, which button when, where the camera is). `film/director.js` runs the game's own rules and stage step by step; nothing in `src/` knows about the film.
- **Sound:** `film/mix.mjs` lays every effect the game asked for, and the music, from the game's own recordings (see Round 7). The narrator's lines are kept in `voice/narrator/`, so no key is needed to render; `narrator.mjs` makes new ones.
- **Look at a shot alone:** start the dev server on a port and run `node tools/preview-video/film/render.mjs out.png --sheet --shots ride --port 2610`.
- **Traps:** a plain CDP screenshot ignores the pixel density (960 wide instead of 1920; the script checks now). Two jousts in a row keep the first rider unless the hall comes back in between, which it always does in the game.

## Round 6: recorded music and effects (2026-12-30, version 1.4.0)

- **Music.** Three versions each of the track for play and the track for the fight (60 s, endless), and three closing pieces (won, lost, tyrant). Written as code in `tools/music/songs`, played by sampled instruments, mixed and mastered by `tools/music/render.mjs`; `check.mjs` finds clashing and unplayable notes, `verify.mjs` checks the finished files (−16 LUFS, peaks, the turn of the loop).
- **Effects.** Five designs for each of the 50 effects in `tools/sound-lab/designs.mjs`: recordings and sampled instruments in layers, no oscillators. `render.mjs` brings each to the loudness of the effect it replaces.
- **Choosing.** `pnpm music:lab` or `pnpm sfx:lab` opens the page; choices are kept in `tools/sound-lab/picks.json`; "Use these in the game" or `pnpm sound:install` copies them to `public/audio`. What is not chosen comes from `advice.mjs`.
- **In the game.** `src/game/audio/music.ts` knows which phrase belongs to which phase. Measured in the running game: within 20 ms of the clock. If a recording fails to load, the code-made sound plays instead (tested by blocking them).
- **Start.** The recordings are fetched only after the models. Beside them they made the start about three seconds longer on a 20 Mbit line; now there is no difference.
- **Listening to the game.** `scripts/listen.mjs` plays with the bot, records the finished sound and prints where the music is and how loud music, effects and voice are in every phase. `--code` blocks the recordings, `--lose` loses, `--engine firefox`.
- **Trap.** The libraries and the raw recordings are outside the repository, in `~/.cache/ten-seconds-music` and `~/.cache/speed-miner-music`; without them nothing can be rendered again, but the game and its files are complete.

## Round 7: the chosen sounds, the new chest, the trailer again (2026-12-30, version 1.4.1)

- **Choices.** `tools/sound-lab/picks.json` holds them: track A for play, A for the fight, and a design for 49 effects; only `miss` was left open and keeps the suggestion.
- **The chest.** `scripts/models/chest.ts`: `body` and `lid` are models of their own (`chest`, `chest-lid`), about 2,350 triangles together: boards with grooves, iron straps with rivets, gilded rims, a crowned lock, quilted velvet, a hoard of coins, gems, a goblet and a dagger's hilt. `plain` and `plainLid` are part of the hall. The stage shows the detailed ones during the oath, the decree and the satchel, until the lid has fallen shut. The left end, the back and the undersides are left out: no camera gets there.
- **The trailer.** `film/mix.mjs` plays the files of `public/audio` now, with the loudness the game gives each effect. A beat is 25 pictures at 144 beats a minute, so shot lengths are `beats(n)` in `shots.js`; `SCORE` says which bars of the track lie where.
- **Cards that jittered (1.4.2).** A card rose under the pointer, lost it at its lower edge, fell, and met it again. Everything to choose that rises has the class `lifts` now (`style.sass`): it goes on catching the pointer over the place it rose from. `scripts/hover.mjs <url>` holds a trembling pointer on every edge of every ruling and relic card, wide and upright: 64 of 112 places jittered before, none now.
