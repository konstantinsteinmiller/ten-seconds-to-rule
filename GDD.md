# TEN SECONDS TO RULE

**Game Design Document (GDD) — Jam Master Edition**

**Theme:** "10 Seconds"

**Core Genre:** Stylized 3D Fantasy Throne-Room Tactical Action / Micro-Loop Decision Game

**Target Stack:** Three.js + Vue.js (WebGL2, TypeScript-ready architecture, stylized cel/ink-outline PBR + baked/procedural lighting, Web Audio API + VO triggers)

**Target Session Length:** 3–6 minutes (3 throne-room encounters + sovereign finale)

## 1. World-Class Game Pitch

> **Your crown is a countdown. Every decree, skirmish, satchel-grab, and triumph has ten seconds before the hall turns on you.**
>
> **TEN SECONDS TO RULE** drops you onto a towering fantasy throne above a hall of kneeling knights, horned fiends, and flickering braziers. Every single beat obeys the **10-Second Law**: 10 seconds to judge a decree, 10 seconds to slam open your royal inventory before the chest locks, 10 seconds to fight off the breach before the chamber shifts, 10 seconds for a dramatic voiced verdict cutscene, 10 seconds for a finishing blow, and 10 seconds of roaring celebration—or humiliating mockery—before the next petitioners kneel.

### Why This Wins a Game Jam

1. **Unmistakable Visual Identity:** The attached throne-room illustration translates directly into a memorable 3D diorama—chunky heroic proportions, crisp dark ink outlines, crimson carpet runners, sword-crested banners, and warm amber firelight.

2. **Total Theme Integration:** "10 Seconds" isn't just a UI bar; it governs decrees, inventory access, arena brawls, cutscenes, finishers, and celebrations with zero off-clock dead air.

3. **Vue.js + Three.js Synergy:** Three.js renders the throne dais, kneeling crowd, camera rails, ink-outline shaders, and ember VFX; Vue.js renders royal decree cards, slamming satchel slots, subtitle banners, and deterministic 10.0s telemetry.

4. **High-Stakes Replayability:** Hesitating on a decree forces a reckless default ruling that mutates the kneeling faction's aggression, relic availability, and throne ending.

## 2. High Concept & Core Loop Architecture

### 2.1 The Universal 10-Second Law

Every phase of the game executes on a **Deterministic 10.000s Phase Clock** (`PHASE_DURATION = 10.0`). Time never secretly pauses behind a modal; the dramatic countdown ticks across both the Three.js throne-room clock sigil and the Vue HUD.

| Phase ID | Name | Duration | Player Agency | Diegetic / Narrative Payoff |
| :--- | :--- | :--- | :--- | :--- |
| `P0_DECREE` | **The Royal Judgment (Choice Window)** | 10.0s | Pick 1 of 3 decrees (`1/2/3` or click); timeout triggers *Default: "Arrogant Silence"* | Alters enemy faction stance, arena hazards, and VO disposition |
| `P1_SATCHEL` | **The Vault Latch (Inventory Window)** | 10.0s | Slot up to 2 relics/potions into active throne slots before lock | Heavy iron lid slams shut at `0.0s`; unslotted items remain locked |
| `P2_CLASH` | **The 10-Second Breach (Combat)** | 10.0s | Move, cleave, dash-iframe, parry, fire slotted relics on the dais steps | Hard-capped 10s skirmish; posture/damage determines the verdict |
| `P3_VERDICT` | **The Scales of the Verdict** | 10.0s | Keep the scales level while the court throws its weight into the pans + VO + optional *Crown Interrupt* (`E` during `2.5s–4.0s`) | Pillars crack, banners flare, or reinforcements kneel/rise |
| `P4_FINISHER` | **The Sovereign Blow (Finishing Round)** | 10.0s | 3 converging blade-beats (`7.2s`, `4.2s`, `1.3s`) to execute or spare | Seals loyalty, shatters armor, or risks a botched strike |
| `P5_CORONATION` | **The Roar or Mockery (Celebration)** | 10.0s | Orbiting camera, ember/gold confetti burst, decree tally, next-petition lock | Full 10s celebration on victory—or 10s of jeers on defeat |

Two more windows of ten seconds frame the six (round 2, 2026-12-29):

| Phase ID | Name | Duration | Player Agency | Diegetic / Narrative Payoff |
| :--- | :--- | :--- | :--- | :--- |
| `OATH` | **The Law of Ten (Intro)** | 10.0s | Skip with `Shift`; can be heard again from the title | Before the first court of a new player: why every ruling ends in a fight |
| `TRIAL` | **A Trial of the Crown (Mini-Game)** | 10.0s | One of three, see 8.7 | After the won courts 1 and 2: wounds heal, the score grows, the rhythm changes |

**Why they fight.** The Law of Ten: whoever is wronged by a ruling may draw a blade on the ruler, and the ruler has ten seconds to prove the crown right. So every challenger comes with a grievance, answers the ruling in their own words in the satchel phase, and only then draws.

### 2.2 Core Gameplay Loop (ASCII Flow)

```text
[Court Session Start]
         │
         ▼
(10s) P0_DECREE ──► (10s) P1_SATCHEL ──► (10s) P2_CLASH
         ▲                                      │
         │                                      ▼
(10s) P5_CORONATION ◄── (10s) P4_FINISHER ◄── (10s) P3_VERDICT
         │
         ├── if Court < 3 and won: (10s) TRIAL ──► Advance Hall Tier
         └── if Court == 3: Sovereign Ending Verdict
```

## 3. Full Game Genre Explanation

**Primary Genre:** Stylized Fantasy Throne-Room Tactical Action / Micro-Loop Decision Game (3D).

**Sub-Genres:**

* **Courtroom / Decree Strategy:** Rapid moral and political choices where timeout carries a named, theatrical penalty.

* **Compact Arena Action:** Readable 3D melee cleaves, parries, and dash windows compressed into 10-second bursts around the throne steps.

* **Diegetic Time-Pressure Inventory:** High-stakes satchel management that physically locks on zero.

## 4. Complete Art Direction & Visual Identity (Reference-Anchored)

### 4.1 Art Style Name

**Illustrated Bastion 3D (Ink-Outlined Heroic Fantasy)** — Directly derived from the attached throne-room artwork: chunky, charismatic proportions, dark hand-inked contours, weathered ashlar stone arches, crimson tapestries with golden sword emblems, and rich amber brazier lighting.

### 4.2 Color Palette (Hex & Role)

* **Vault Umber & Ashlar Shadow (Arches / Deep Hall):** `#1B1614`

* **Weathered Stone Midtone (Walls / Flooring / Throne):** `#6E665F`

* **Royal Crimson (Carpets / Banners / Danger Accents):** `#9E2A2B`

* **Gilded Crest Gold (Sword Emblems / Clocks / Parries):** `#E0A938`

* **Heroic Cobalt & Leather (Ruler Tunic / Trim):** `#2F6690` / `#8C583A`

* **Fiend Plum & Steel (Kneeling Brutes / Plate Armor):** `#6D597A` / `#B8B8C2`

* **Brazier Amber (Firelight / Countdown `< 3s` Surge):** `#FF8C24`

### 4.3 3D Modeling & Shading Rules (Three.js)

* **Proportions & Silhouettes:** Broad shoulders, stout boots, heavy gauntlets, oversized greatsword resting beside the throne, pointed gothic arches, and tiered red carpet steps.

* **Ink Outlines:** Inverted-hull outline pass (`BackSide` dark `#14100F` mesh scaled by `~1.025–1.04` on characters, throne, and props) paired with quantized/stepped `MeshToonMaterial` or custom `onBeforeCompile` ramp shading so 3D frames read like the illustration.

* **Environmental Storytelling:** Kneeling knights and horned petitioners populate the left and right flanks of the hall; hanging banners sway gently; stone floor tiles catch specular torch reflections.

* **Diegetic 3D Clock:** A floating gilded astrolabe/hour-ring suspended above the throne arch (and etched into the dais floor) rotates in sync with the `10.0s` phase clock.

* **Post-Processing:** `EffectComposer` with soft warm bloom on braziers/blades, subtle edge vignette, and crisp frame-edge ink pulse when `remaining <= 3.0s`.

### 4.4 Deterministic Vision Board Specification

* **Framing:** 16:9 widescreen, low-heroic 3/4 court camera (`fov: 40`) framing the throne on the left-center, kneeling court across the foreground/right, and vaulted arches behind; letterboxed by `5%` during `P3_VERDICT`.

* **Focal Hierarchy:** (1) Ruler & active threat silhouettes with dark ink rim, (2) 3D Clock Ring & brazier contrast, (3) Grounded telegraph arcs on the carpet/stone, (4) Compact Vue decree/satchel cards.

* **Anti-Clutter Rule:** At most 3 choice cards or 6 satchel tiles on screen; decree copy stays under 9 words so players can read, judge, and act before `5.0s`.

## 5. Voice-Over (VO) & Narrative Direction

### 5.1 Persona

**The Court Herald (Lord Vane)** — Theatrical, booming, slightly impatient fantasy announcer (warm baritone, subtle hall reverb, crisp consonants that cut over crackling torches).

### 5.2 VO Timing Contract

Every line is authored to land cleanly inside a `10.0s` window with a `1.5s` pre-buzzer tail:

* `P0_DECREE` (0.3s–7.2s): States the petition; at `3.0s`: *"Decree—now!"*

* `P1_SATCHEL` (0.3s–6.5s): *"Open the chest before the iron remembers its lock."*

* `P2_CLASH` (0.2s–3.8s): *"Ten seconds! Keep the carpet clean!"*

* `P3_VERDICT` (0.5s–8.4s): Reacts dynamically to damage taken, parries, and the active decree.

* `P4_FINISHER` (0.2s–5.2s): *"Pass sentence!"*

* `P5_CORONATION` (0.4s–7.6s): Thunderous courtly acclaim on victory; dry, echoing snickers if defeated.

## 6. Full Sound Design & Audio Architecture

### 6.1 Procedural + Sampled Web Audio Stack

* **Master Clock Tick:** Carved oak gavel/pendulum tick every `1.0s`; doubles at `<= 3.0s`; deep war-drum pulse on `1.5s`, `0.5s`, and `0.0s`.

* **Phase Transitions:** Brass horn chord (`P0`), heavy chest latch *clank* (`P1` lock), greatsword ring (`P2`), vaulted stone boom (`P3`), anvil strike (`P4`), courtly lute-and-brass swell (`P5`).

* **Combat & Environment:** Crackling brazier bed, boot steps on flagstones, velocity-scaled blade arcs, metallic shield/parry chime, `45ms` hitstop impact crunch.

* **Ducking:** VO ducks hall music/ambience by `-9 dB`; combat impacts and `0.0s` buzzer remain un-ducked for clarity.

* **Music:** Two endless 60 s tracks of six ten-second phrases, one phrase per phase: ruling, chest and coronation in the play track; fight, scales and finisher in the fight track. Closing pieces for won, lost and tyrant. Great blows push the music back for a moment; a pause dulls it.

## 7. Game Feel ("Juice") Specification

| Mechanic | Hitstop | Camera Shake | VFX / Shader | Input Buffer |
| :--- | :--- | :--- | :--- | :--- |
| **Greatsword Cleave** | `40ms` | `0.14` decay `0.16s` | Amber-gold crescent slash + stone sparks | `140ms` |
| **Parry / Riposte** | `90ms` | `0.30` decay `0.22s` | Crest-gold shockwave + FOV kick (`-3°`) | `180ms` |
| **Ruler Hit** | `70ms` | `0.36` decay `0.28s` | Crimson banner flash + brief desaturation | `120ms` |
| **Clock `<= 3.0s`** | `0ms` | Micro-tremor `0.04` | Torchlight flicker + ink-border pulse | N/A |
| **Phase Lock (`0.0s`)** | `100ms` | `0.45` decay `0.35s` | Gavel flash + radial dust wave | Cleared |

### Deterministic Game Feel Board Rules

* **Controls:** `WASD`/Arrows to move, `Space`/`Shift` to Dash (`0.22s` iframes), `Left Click`/`J` to Cleave, `Right Click`/`K` to Parry, `E`/`F` for Finisher/Interrupt, `1/2/3` for Decrees.

* **Readability:** Every enemy attack projects a crisp 35% windup telegraph on the flagstones/carpet; chaining 3–4 actions fits comfortably inside `P2_CLASH`.

### The language of a fight

Every mark on the floor and over a head uses the same signs. Shape alone is enough to read them; colour repeats it.

| Sign | Meaning | Used for |
| :--- | :--- | :--- |
| Red rim with teeth pointing in | Get out, it cannot be parried | Slam, floor sigils, the burning outer ring |
| Orange rim with running arrows, three guards closing over the head | Parry it | Sweeps, pendulum, charge, embers |
| Guards locked, white glints | Parry now | The parry window, the finisher's beats |
| Gold arcs without teeth | Yours | Embers left by Gilded Spurs and the Brazier Phial, the opening in the lists, a cheer to greet |
| Eight cells filling over the ruler's head, cream, then orange, then gold with four points closing in | The heavy blow is gathered; orange: it hurls him; gold: full | Holding the attack |
| Golden dots under a button | Hits in a row without a wound, five light the button | The sword dance |

The mark is the hit area: the same numbers draw it and test the hit (`tests/marks.spec.ts`).

## 8. Mechanics in Absolute Detail

### 8.1 Decree Engine (`P0_DECREE`)

* 3 Vue cards anchored along the bottom of the throne frame (`title`, `modifierTag`, `riskBadge`, `voKey`).

* **Timeout (`0.0s`):** Auto-selects **Card 3 (Arrogant Silence)**, adds `+1 Tyranny`, and shifts kneeling fiends to aggressive stance.

### 8.2 Timed Satchel (`P1_SATCHEL`)

* Up to 6 relics/consumables; **2 Active Slots**.

* Clicking toggles a relic into an open slot; at `0.0s` the chest lid slams shut with a 3D/CSS lock animation and cancels any pending drag.

* Sample Relics:

  * *Bannerman's Seal:* Wider parry window, `-15%` max HP.

  * *Hearth Flask:* Restores `35` HP at `P3_VERDICT` start if HP `< 50%`.

  * *Gilded Spurs:* `+25%` dash impulse, leaves ember trail.

### 8.3 Ten-Second Breach (`P2_CLASH`)

* Fixed-timestep loop (`dt` clamped to `0.05s`).

* Win condition for the window is **Survival + Posture/Damage Threshold** before `0.0s` (not necessarily draining a full HP bar).

* At `0.0s`, combat freezes cleanly and emits `clashOutcome` (`flawless`, `bloodied`, `cornered`, `fallen`) into `P3_VERDICT`.

* **Heavy blow:** hold the attack for up to `2.0s` and let go. It hits harder the longer it was held; from about `1.1s` on the enemy tumbles for `0.5s` and whatever he was about to do is off. A tap stays a cut. Dash or parry breaks it off.

* **Sword dance:** five hits in a row without a wound light five golden dots, one a hit; a wound puts all of them out. With five the special button (`E`/`L`) runs eight cuts from every side in about `1.5s`, untouchable, the last from the front.

### 8.3b The Lists (`P2_CLASH`, on horseback)

* Sword and lance take turns, court by court, and the next reign starts with the other weapon. A retry keeps its weapon.

* Three charges in ten seconds, outside the walls. Drag or `WASD` moves the point of the lance onto the golden ring; anywhere in it is a clean hit. Two clean hits throw Vance, three Gorgoroth (or two and the shield) and the Regent. The spurs add force up to three times.

* His lance is announced like every blow: orange guards mean the shield, red teeth mean lean away.

* Budgets: stands, castle and onlookers up to `20,000` triangles, a horse up to `5,000`, its sculpt up to `25,000`, the whole picture up to `60,000` (`tests/budget.spec.ts`). `tests/riding.spec.ts` lets no lance and no shield go through horse or rider and no hoof slide.

### 8.4 The Scales of the Verdict (`P3_VERDICT`)

* The outcome of the clash is read out while a man-high pair of scales stands between the ruler and the challenger. For the first `0.9s` the beam is held, then it is the ruler's.

* The court throws six weights into the pans, gold for the ruler, iron for the challenger, each announced `0.85s` ahead by a ring over its pan. The clash decides how far the beam leans at the start.

* The ruler presses the left or the right pan (`A` / `D`, or the halves of the screen). Every `0.46s` with the beam inside the green of the gauge lights one of `10` pips: `+30` each, `+300` for all ten.

* Ten pips give **a steady hand**: the strike windows of the sentence are `1.4×` as wide. Letting the scales tip costs nothing.

* No weight lands between `2.2s` and `3.9s`, so the sigil below never competes with the scales.

* Camera glides along a deterministic court spline.

* Zero-damage `P2_CLASH` unlocks a `1.2s` **Sovereign Sigil** prompt (`E` for bonus Crown Score).

### 8.5 Finishing Round (`P4_FINISHER`)

* A 3D crest ring converges on the kneeling champion over `10.0s` with 3 strike beats (`7.2s`, `4.2s`, `1.3s`).

* Landing at least 1 beat deals **Sentence Damage**; missing all 3 triggers a *Botched Judgment* (champion retaliates during `P5_CORONATION`).

### 8.6 Celebration Phase (`P5_CORONATION`)

* Always runs for **10.0 seconds** (skip disabled in jam builds).

* Victory spawns gold/ember bursts, orbits the throne, and tallies **Tyranny**, **Parries**, and **Buzzer Clutches**. Defeat becomes **The Mockery** (10s of courtly jeers before a 1-click retry).

* **Acclaim:** the hall calls from the left and the right; press that side as the ring closes. Won: greet whoever cheers, for score. Lost: fend off the fruit, and the next try starts against a cracked guard.

* **Oath:** the story has the same ring, once for every vow.

### 8.7 Trials of the Crown (`TRIAL`)

Three games of ten seconds. Each reign plays two of them, the next reign starts with another one. Meeting the goal heals up to `25` HP and pays `+300`; missing it costs nothing.

* **Tribute:** the court throws gold and tomatoes. Catch `10` coins; the mark on the floor shows where a thing lands (gold arcs: catch it, red teeth: get out).

* **Traitors:** the court kneels, claps or cheers, and one of them does not join in. Point at that one, three times. Too late, and a knife flies.

* **Petitions:** stamp every letter with the golden crown, burn the forgeries. Goal `10`; a wrong answer takes one off.

### 8.8 The Court

* Fourteen onlookers, knights on the left, fiends on the right. They watch, talk, duck, clap, cheer, jeer and kneel with recorded human movement.

* They take sides: the challenger's people cheer when he hits and groan when he is hit, the others the other way round. In court 3 the hall stands with the ruler.

## 9. Complete Scenarios & Levels

### Court 1: The Tax of Iron (Challenger: *Captain Vance*)

* **Hall State:** Lit braziers, crimson banners intact, kneeling knights in foreground.

* **P0 Decrees:** *Forgive the Tithe* (Healing parries), *Double the Levy* (+Cleave DMG), *Ignore the Herald* (No VO cue on slam, +Score).

* **P2 Pattern:** 2 telegraphed greatsword sweeps + 1 dais slam.

* **P4 Finisher:** Break Vance's crest shield.

### Court 2: The Horned Petition (Challenger: *Gorgoroth the Kneeler*)

* **Hall State:** Cracked floor tiles, fiend vanguard rises from the right arches.

* **P0 Decrees:** *Grant Sanctuary* (Reflect projectiles), *Trial by Ember* (Faster dash, tighter telegraphs), *Seize the Vault* (+1 Satchel slot for this court only).

* **P2 Pattern:** Charge-rushes + delayed amber floor sigils.

* **P4 Finisher:** Shatter his iron collar before the 10th second.

### Court 3: The Eleventh Hour Coup (Boss: *The Usurper Regent*)

* **Hall State:** Outer dais ignites at `5.0s`; banners blaze gold-red.

* **P0 Decrees:** *Crown of Ash* (Glass-cannon burst), *Stone Mandate* (Knockback immunity), *True Mercy* (Unlocks alternate ending).

* **P2 Pattern:** Pendulum combo + brief time-drag pulse at `3.0s`.

* **P4 Finisher:** Strike the throne sigil to trigger one of **3 Endings** (*True Sovereign*, *Iron Tyrant*, *Shattered Crown*).

## 10. Technical Implementation Blueprint (Vue.js + Three.js)

### 10.1 Deterministic Phase State Machine

```ts
export type PhaseId =
  | 'OATH'
  | 'TRIAL'
  | 'P0_DECREE'
  | 'P1_SATCHEL'
  | 'P2_CLASH'
  | 'P3_VERDICT'
  | 'P4_FINISHER'
  | 'P5_CORONATION';

export interface GameClockState {
  court: 1 | 2 | 3;
  phase: PhaseId;
  remaining: number; // 10.0 down to 0.0
  tyranny: number;
  hp: number;
  maxHp: number;
  slottedRelics: string[];
  score: number;
  ending?: 'TRUE_SOVEREIGN' | 'IRON_TYRANT' | 'SHATTERED_CROWN';
}
```

### 10.2 Module Boundaries

* `src/game/clock.ts`: Pure `10.0s` phase controller + deterministic tick events (`1s`, `<=3s`, `0s`).

* `src/game/engine.ts`: Three.js throne hall, ink-outline materials, kneeling crowd instancing, camera rails, hitstop, VFX pool.

* `src/game/audio.ts`: Web Audio synthesizer + Court Herald VO queue with ducking.

* `src/components/HudOverlay.vue`: Decree cards, slamming satchel drawer, clock readout, subtitles.

* `src/App.vue`: Canvas mount, input bindings, throttled state snapshots.

## 11. Jam Verification Checklist (Zero Ambiguity)

* [ ] Visuals match the attached throne-room artwork (ink outlines, crimson banners, sword emblems, kneeling knights/fiends, amber braziers).

* [ ] Every phase visibly ticks down from `10.0` to `0.0`.

* [ ] Satchel physically locks at `0.0s` with audio + visual confirmation.

* [ ] Celebration/Mockery runs a full `10.0s` with no skip button in the jam build.

* [ ] All 3 courts and 3 endings are reachable in one playthrough.