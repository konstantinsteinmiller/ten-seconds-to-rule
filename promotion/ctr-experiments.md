# Covers: which one, why, and what came of it

This game had no covers before, so there is nothing old to compare with. The four scenarios are compared
with each other. **The scores are judgment, not measurement**: no portal publishes controlled click rates,
and nobody can promise 20 %. The table at the end is for the measured numbers.

## The four scenarios (0 to 10, looked at 200 pixels wide)

| Scenario | One idea at a glance | Faces and feeling | Stands out | True to the game | Sum | Place |
|---|---|---|---|---|---|---|
| **Mine!** The ruler clutches the crown, the fiend grabs for it | 10 | 10 | 9 | 9 | **38** | 1, in `promotion/` |
| **Tomato** A tomato bursts on the furious king | 9 | 9 | 10 | 8 | **36** | 2, `challengers/tomato` |
| **The clash** Small king, huge fiend, sword on iron | 8 | 9 | 8 | 10 | **35** | 3, `challengers/clash` |
| **The crown in the air** Three hands, one crown | 7 | 7 | 7 | 7 | **28** | 4, `challengers/crown`, wide sizes only |

- **Mine!** tells the whole game without a word, both faces are huge, and purple against gold, red and blue separates the figures.
- **Tomato** is the odd one: least like other fantasy covers, so the best first challenger.
- **The clash** shows best what is played, but many action games look like this.
- **The crown in the air** splits the look over three small faces.

## What there is to go on

- Poki's tests: players prefer thumbnails **without** text, and a thumbnail should show what the game really is. So upload the version **without** the logo there. <https://sdk.poki.com/game-thumbnail>
- CrazyGames wants the title on the cover and puts its badges at the top left, so the logo sits at the bottom right.
- Icon tests at Supersonic favoured simple pictures with bright colours and clear contrast. <https://supersonic.com/learn/blog/5-real-life-a-b-tests-you-can-use-to-optimize-your-own-hyper-casual-game/>
- Against the obvious: at Towerlands the yelling man was **not** the best icon, a brighter one with the game's graphics won. That is why the calmer "Tomato" is the first challenger. <https://asodesk.com/blog/from-angry-guy-yelling-to-game-graphics-a-b-testing-of-the-towerlands-app-icon/>
- Steam: of 98 best sellers only 20 show a readable face, and 18 cannot be read at 120 pixels. Steam's small capsule wants the logo to nearly fill it, so it needs a picture of its own. <https://www.steampageanalyzer.com/blog/steam-capsule-trends-data>, <https://presskit.gg/field-guides/steam-capsule-art-guide>
- A pumpkin and then a witch, in turn, each beat the icon before by about 9 % at MyTona: a new motif is worth more than a new detail. <https://splitmetrics.com/cases/mytona-app-icons-halloween-update>

## Plan

1. Start with **Mine!** everywhere (Poki: without logo).
2. After at least 7 days run **Tomato** against it, then **The clash** against the winner. One change at a time.
3. Judge by click rate **and** playing time: a cover that promises the wrong game brings players who leave.

| Started | Days | Variant | Against | CTR variant / base | Conv. 1m | Playtime | D1 | Verdict |
|---|---|---|---|---|---|---|---|---|
| | | Mine! | first cover | | | | | |
| | | Tomato | Mine! | | | | | |
| | | The clash | the winner | | | | | |

All sizes are built by `python scripts/promo/covers.py` from the paintings in `art-sheets/painted/`.
