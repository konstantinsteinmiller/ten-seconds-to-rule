# Outstanding decisions

Decisions taken with the recommended default while building autonomously. Each can be
revisited. The choice made is in **bold**.

| # | Topic | Options | Taken | Why |
|---|---|---|---|---|
| 1 | Git | commit here / new repository first | **no commits, no pushes** | `.git` is mega-droid's history and `origin` is mega-droid. The new game needs its own repository first |
| 2 | Mega-droid leftovers (`src`, `tests`, `tools`, `public`, `promotion`, `art-sheets`, …) | delete / move aside | **moved to `_base-mega-droid/`, ignored** | some of it is untracked, so deleting would lose it. You decide when it goes |
| 3 | The "attached throne-room artwork" | wait for it / build from the text | **built from GDD section 4** | no such picture is in the folder. Drop it in and the look can be matched to it |
| 4 | Waiting after an early choice | sit out the 10 s / skip / race | **sealing makes the clock race to 0.0 and pays score** | no dead air, and every phase still visibly runs 10.0 to 0.0 |
| 5 | What a timeout picks | card 3 / a ruling of its own | **"Arrogant Silence" as its own ruling, stamped over card 3** | card 3 in court 3 is True Mercy, a reward for doing nothing |
| 6 | Finisher beats 7.2 / 4.2 / 1.3 s | elapsed / remaining | **remaining** | they count down in the GDD's order |
| 7 | Crown Interrupt 2.5–4.0 s and the 1.2 s sigil | two prompts / one | **one prompt, 1.2 s long, from 2.5 s into the verdict** | they describe the same moment |
| 8 | Falling in the clash | game over / play on | **get up after a moment, then a last stand of 2 beats in the finisher** | keeps all six phases and keeps the player acting |
| 9 | Retry after a mockery | whole reign / this court | **this court** | a retry costs one minute, not three |
| 10 | When the first clock starts | at load / at first input | **first input** | a player still looking at the page should not lose the first decree |
| 11 | Pause | none / open pause | **Esc or tab change, shown on the clock** | the GDD forbids a secret pause, not an open one |
| 12 | Languages | English / the full set | **English, all copy in one file** | no translation files exist in the new game |
| 13 | Portal SDKs, ads, leaderboard | now / later | **later; plain web and itch build** | the GDD describes a jam entry |
| 14 | `art-style.md` against the GDD's cel ramp and ink outlines | guide / GDD / both | **the guide, as you asked: its proportions, planes and painted light, no hard ramp. A thin ink line runs round figures and big props only** | the guide allows that thin line, and it keeps the GDD's inked look |
| 15 | Herald's voice | none / local engine / ElevenLabs | **local Chatterbox from a designed voice, free** | no credits spent without asking. Swap by re-running `scripts/voice/generate.mjs` |
| 16 | Spare or execute | separate prompt / part of the blow | **Q or the parry key strikes with the flat, E with the blade; the majority of blows decides** | no extra prompt inside the ten seconds |
| 17 | True Mercy | the ruling alone / ruling and act | **the ruling plus a spared Regent gives True Sovereign, whatever the tyranny** | the card promises a different ending, the player still has to do it |
| 18 | Iron Tyrant | any tyranny / a threshold | **net tyranny of 2 or more** | reached by two harsh rulings or harsh sentences, not by one slip |
| 19 | "35% windup telegraph" | opacity / share of the attack's length | **a mark of true size from the start, its wash about a third opaque** | the floor stays readable and the reach is honest |
| 20 | Between two courts | loading screen / inside the ten seconds | **a torch wipe in the last second of the coronation** | no eleventh second |
| 21 | Key rebinding | now / later | **later; keys sit by position and show the player's own letters** | works on every layout already |
| 22 | Champion's posture | 90 / 105 / 125 at first | **90 / 112 / 150** | a skilled bot broke all three too early |
| 23 | Weak machines | one picture for all / a simpler one | **software drawing or two slow spells switch to a simpler picture, still at the screen's own sharpness** | players at 2 fps leave |
| 24 | Crowd inside 60,000 triangles | fewer onlookers / thinner ones at a distance | **fourteen onlookers, the nearest three in full 5,000, the others in a version of about 1,100** | the hall stays full, and the picture stays under the limit |
| 25 | Where the movement comes from | posed by hand / taken from videos / recorded people | **recordings of real people (CMU motion capture, free for games)** | realistic body language for every action; the source has to be named, it is in `CREDITS.md`, no longer in the pause menu |
| 26 | Why the fights happen | text screen / cutscene / inside the game | **a ten-second oath before the first court, then every challenger answers the ruling before drawing** | no menu, and the reason comes right before the fight |
| 27 | Against sameness | more courts / mini-games between them | **three trials of ten seconds, two per reign, taking turns** | a change of hands every minute without a longer reign |
| 28 | Missing a trial | lose health / nothing | **nothing lost** | it is a breather, not a second way to fail |
| 29 | Whom the crowd is for | neutral / takes sides | **the challenger's own people are for him, the others against** | every hit gets an answer from the hall |
| 30 | Confetti | paper / gold leaf and light | **gold leaf that flutters down, glints, and streams of light round the ruler, all on the graphics chip in one draw** | magical, and cheap enough for weak devices |
| 31 | Shape of the HUD | bars in the corners / something of its own | **two blades that point at each other are the two bars, a dial with ten gems between them** | readable at a glance and like no other game |
| 32 | Painted title logo | painted / set in type | **painted**, as you asked. The game's name went to Gemini for it | on the loading screen and on the covers |
| 33 | The sword while he sits | in his fist / leaning on the throne | **it leans beside the throne** | in the fist it went through his shoulder or the armrest |
| 34 | A dash straight through the challenger | allow / push apart / slip past | **the figures slip past each other on one side; the rules stay the same** | no bodies inside each other, and the dash keeps its reach |
| 35 | When the simpler picture switches on | below 25 / below 37 frames a second | **below 37, twice in a row** | a fight of ten seconds needs quick answers more than soft shadows |
| 36 | The stance in the fight | boxer's steps as recorded / feet planted | **feet planted, the weight shifts** | the steps on the spot looked like sliding |
| 37 | "Epic Archer" in the roadmap's line on the description | that game / this one | **this one** | the line is ticked off in Epic Archer's own roadmap, there it is done |
| 38 | What to do during the verdict | a second trial / choices / a game of balance | **scales that the court loads and the ruler keeps level** | it says "verdict" at a glance, needs two keys or two thumbs, and pays off right after, in the sentence |
| 39 | Losing at the scales | lose something / nothing | **nothing lost, a surer strike when won** | the verdict must not punish twice after a hard clash |
| 40 | How a weapon is carried between blows | as recorded, turned out of the body / a set place for the arm | **a set place** | the recordings were made without a weapon that long; turning it out of the way made it jump |
| 41 | Screenshots "half without UI, half with" | half of the scenes / every scene both ways | **every scene both ways**: 5 scenes, upright and wide, 20 pictures | nothing has to be taken again for a portal that wants the other kind |
| 42 | Which cover | four scenes painted | **"Mine!"** (the ruler clutches the crown, the fiend grabs for it); "The clash" and "Tomato" wait as challengers | see `promotion/ctr-experiments.md` |
| 43 | When the lance comes | a choice / every second court | **sword and lance take turns, and the next reign starts with the other one** | the roadmap asks for turns; over two reigns every challenger is met both ways |
| 44 | Idle ten seconds | shorten / a game in them | **a ring to meet on every vow of the oath and on every cheer after the sentence** | like the sentence's game, as asked; the sentence and the scales had theirs |
| 45 | Holding the attack | the press waits / cuts at once | **the press cuts at once and gathers from there** | a tap must never feel late |
| 46 | When the heavy blow hurls him | only in full / from half | **from 55 %, about 1.1 s; full hits hardest** | two seconds are a fifth of the fight, a shorter hold has to pay too |
| 47 | The sword dance's shield | can be hit / untouchable | **untouchable while it runs** | five clean hits earn it, being cut out of it would feel unfair |
| 48 | Herald's voice; the throne-room picture | | **voice stays; the picture was a hint at the style** | your answer, 2026-12-29 |
| 49 | How hard the joust is | bigger ring only / everything about it | **ring 30 % bigger, anywhere in it (or just touching it) is a clean hit; two clean hits throw Vance, three the others (or two and the shield for Gorgoroth); the point wobbles less and is drawn to the ring while you steer** | you asked for the ring; with the old strength three clean hits were still not enough for two of the three |
| 50 | Telling how to win it | a text before / inside the ride | **"Knock him off his horse!" with the one thing to do, "Raise your shield!" and "Lean away!" as the blow comes, and after every charge how many clean hits are left** | ten seconds have no room for a page of rules |
| 51 | The trailer's length and shape | 30 s / 60 s; wide / upright | **30 s as the roadmap says, 1920×1080 at 60 pictures a second, 18 shots cut on 15 bars of music** | an upright cut for phones needs its own cameras, say so if you want one |
| 52 | The trailer's narrator | three ElevenLabs voices compared by measure | **"Brian": the deepest, with the most life in it** | five short lines, no text on the picture; the ruler answers in his own voice from the game |
| 53 | What the trailer may show | staged pictures / the real game | **only the real game: its rules decide what hits, the presses come from the script, the cameras and the slow time are the film's** | a player must recognise what the trailer promised |
| 54 | "Grimjaw", "Rune Colossus" and the archer's list of effects in #music-1 and #sound-1 | that game / this one | **this one: Vance, Gorgoroth and the Regent get the fight music, and the 50 effects of this game five designs each** | the lines were written for another game of yours, those bosses and files do not exist here |
| 55 | How the music follows the clock | plays on regardless / follows the phases | **every track is six phrases of ten seconds, one for each phase; all tempos are multiples of 24 beats a minute, all in D** | the music turns exactly when the gavel falls |
| 56 | Which versions are in the game now | none until you choose / my suggestion | **my suggestion (A and A, and one design per effect)** | built and checked by measurement, nobody has listened: choose with `pnpm music:lab` and `pnpm sfx:lab`, "Use these in the game" puts them in |
| 57 | Format | OGG as the line says / MP3 | **MP3** | older iPhones cannot play OGG; the loop runs inside the file, so MP3's padding is never heard |
| 58 | Choir and instruments | YuE / ElevenLabs / recorded | **a recorded choir and sampled instruments; no YuE, no ElevenLabs** | YuE makes finished songs, not a clean bed that loops, and nothing was spent |
| 59 | Sound during a pause | silent / the music dulled | **the music goes on quietly as if behind a wall, the Herald waits; a hidden tab is silent** | as #music-1 asks |
| 60 | The chest and the limit of 60,000 triangles | a plainer chest / a heavier picture | **two chests: a detailed one while the camera is close, a plain one of the same outline for the fight and the scales** | the limit you set holds in both, and is tested |
| 61 | The trailer's music | your track stretched to the old cuts / new cuts | **"Steel and Thunder" at its own tempo, all 18 shots cut on its beats; from the last blow the fanfare of a won court, its great chord on the name** | stretching would have changed the piece you chose; the chest got a slightly longer shot, a few others lost up to a third of a second |
