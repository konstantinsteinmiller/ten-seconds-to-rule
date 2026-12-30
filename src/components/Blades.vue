<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Engine, Hud } from '@/game/engine'
import { has, ui } from '@/plates'
import { T } from '@/text'
import Pic from './Pic.vue'
/** The head of the HUD: the ruler's blade and the challenger's point at each other, and between them the dial. The blades are the two bars. */
const props = defineProps<{ engine: Engine; hud: Hud }>()
const whole = ref<HTMLElement>(); const tenth = ref<HTMLElement>(); const root = ref<HTMLElement>(); const guard = ref<HTMLElement>()
const left = ref(10); let shown = -1; let gLast = -1
// Written straight to the page, never late.
const draw = (e: Engine): void => {
  const n = Math.ceil(e.reign.clock.remaining * 10 - 1e-6)
  if (n !== shown && whole.value) { shown = n; whole.value.textContent = String(Math.floor(n / 10)); tenth.value!.textContent = `.${n % 10}`; left.value = Math.ceil(n / 10) }
  const c = e.reign.duel; const g = c ? Math.round(Math.max(0, 1 - c.champion.posture / c.max) * 400) / 400 : 1; if (g !== gLast && guard.value) { gLast = g; guard.value.style.transform = `translateX(${(1 - g) * 100}%)` } if (!guard.value) gLast = -1
}
onMounted(() => { props.engine.frame.add(draw); draw(props.engine) }); onBeforeUnmount(() => props.engine.frame.delete(draw))
const hp = computed(() => Math.min(1, props.hud.hp / props.hud.maxHp))
const armed = computed(() => ['P1_SATCHEL', 'P2_CLASH'].includes(props.hud.phase))
const name = computed(() => (props.hud.phase === 'P5_CORONATION' && props.hud.sentence && !props.hud.sentence.won ? T.mockery : props.hud.lists ? T.lists : T.phase[props.hud.phase]))
const at = (i: number): Record<string, string> => { const a = (i / 10) * Math.PI * 2; return { left: `${50 + 36.8 * Math.sin(a)}%`, top: `${57.8 - 33.05 * Math.cos(a)}%` } }
</script>

<template lang="pug">
.head(ref="root" :class="{ late: hud.late, rushing: hud.rushing }")
  .side
    .blade.mine(:class="{ low: hud.hp <= hud.maxHp * 0.3 }" role="meter" :aria-label="T.health" :aria-valuenow="hud.hp" aria-valuemin="0" :aria-valuemax="hud.maxHp")
      .well
        .ghost(:style="{ transform: `translateX(${(hp - 1) * 100}%)` }")
        .fill(:style="{ transform: `translateX(${(hp - 1) * 100}%)` }")
      img.steel(v-if="has('blade')" :src="ui('blade')" alt="" draggable="false")
      b.num {{ Math.min(hud.hp, hud.maxHp) }}
    .chips
      span.chip(:aria-label="`${T.tally.score} ${hud.score}`")
        span.i
          Pic(name="crown")
        | {{ hud.score.toLocaleString('en') }}
      span.chip.dark(:class="{ up: hud.tyranny > 0 }" :aria-label="`${T.tyranny} ${hud.tyranny}`")
        span.i
          Pic(name="tyranny")
        | {{ hud.tyranny < 0 ? '−' : '' }}{{ Math.abs(hud.tyranny) }}
      Transition(name="pop" mode="out-in")
        span.gain(v-if="hud.pop && hud.pop.amount" :key="hud.pop.id") +{{ hud.pop.amount }} {{ T.score[hud.pop.why] }}
  .dial(role="timer")
    img.ring(v-if="has('dial')" :src="ui('dial')" alt="" draggable="false")
    span.gem(v-for="i in 10" :key="i" :class="{ out: 11 - i > left, hot: left <= 3, set: has('gem-lit') }" :style="at(i === 10 ? 0 : i)")
      img(v-if="has('gem-lit')" :src="ui(11 - i > left ? 'gem-out' : left <= 3 ? 'gem-late' : 'gem-lit')" alt="" draggable="false")
    .count
      b(ref="whole") 10
      small(ref="tenth") .0
    .name {{ name }}
  .side.far
    Transition(name="draw")
      .blade.theirs(v-if="armed" :class="{ broken: hud.broken }" role="meter" :aria-label="T.posture")
        .well
          .fill(ref="guard")
        img.steel(v-if="has('foe')" :src="ui('foe')" alt="" draggable="false")
        b.num {{ hud.broken ? T.broken : T.posture }}
    Transition(name="draw")
      .chips(v-if="armed")
        span.chip.who
          span.i
            Pic(:name="['', 'face-vance', 'face-gorgoroth', 'face-regent'][hud.court] ?? 'crown'")
          | {{ T.champion[hud.court] }}
</template>

<style lang="sass" scoped>
.head
  --b: 47
  position: relative
  display: grid
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr)
  justify-content: center
  align-items: start
  width: 100%
  color: #fff6e0
.side
  display: grid
  grid-template-columns: minmax(0, 1fr)
  justify-items: end
  margin: calc(var(--u) * 1) calc(var(--u) * -2.4) 0 0
  &.far
    justify-items: start
    margin: calc(var(--u) * 1) 0 0 calc(var(--u) * -2.4)
.blade
  position: relative
  width: calc(var(--u) * var(--b))
  aspect-ratio: 1100 / 326
  &.theirs
    aspect-ratio: 1100 / 290
    margin-top: calc(var(--u) * 0.35)
  .steel
    position: absolute
    inset: 0
    width: 100%
    height: 100%
.well
  position: absolute
  inset: 33.5% 3% 34% 31%
  overflow: hidden
  background: #180c0b
  clip-path: polygon(0 0, 89% 0, 100% 50%, 89% 100%, 0 100%)
  .fill, .ghost
    position: absolute
    inset: 0
    background: #e0302b
    transition: transform 0.12s ease-out
  // Light above, shade below: flat strips. (A gradient in a bar that jolts costs a stutter.)
  .fill::before, .fill::after
    content: ''
    position: absolute
    inset: 0 0 74%
    background: #ff7a63
  .fill::after
    inset: 74% 0 0
    background: #a81a1c
  .ghost
    background: #ffe9b8
    transition: transform 0.5s 0.25s ease-in
.theirs .well
  inset: 35% 25% 35% 3.500%
  clip-path: polygon(12% 0, 100% 0, 100% 100%, 12% 100%, 0 50%)
  .fill
    background: #a9c3e6
    transition: none
  .fill::before
    background: #ffffff
  .fill::after
    background: #6f8cb8
.num
  position: absolute
  inset: 33.5% 12% 34% 34%
  display: grid
  place-items: center
  font: 800 max(13px, calc(var(--u) * 3.1)) / 1 var(--text)
  font-variant-numeric: tabular-nums
  color: #ffffff
  -webkit-text-stroke: 0.26em #17100f
  paint-order: stroke fill
.theirs .num
  inset: 35% 26% 35% 12%
  font-size: max(12px, calc(var(--u) * 2.5))
.low .fill
  animation: alarm 0.45s ease-in-out infinite alternate
@keyframes alarm
  to
    opacity: 0.5
.broken
  animation: shatter 0.35s
  .num
    color: #ffe04f
    font-size: max(13px, calc(var(--u) * 3.1))
// (No turning: a clipped bar that turns needs a graphics program of its own, 0.3 s in the middle of the fight.)
@keyframes shatter
  0%
    transform: scale(1.16)
  30%
    transform: translateX(-2.5%) scale(1.1)
  60%
    transform: translateX(1.5%) scale(1.04)
.dial
  position: relative
  z-index: 1
  width: calc(var(--u) * 18)
  aspect-ratio: 503 / 560
  .ring
    position: absolute
    inset: 0
    width: 100%
    height: 100%
.gem
  position: absolute
  width: 8.6%
  aspect-ratio: 1
  translate: -50% -50%
  border-radius: 50%
  background: #ffd23f
  img
    display: block
    width: 136%
    height: 136%
    margin: -18%
    position: relative
  &.set
    background: none
    &::before
      content: ''
      position: absolute
      inset: -32%
      border-radius: 50%
      background: #2a1813
  &.hot
    background: #ff4a2e
  &.out
    background: #3a2519
.count
  position: absolute
  left: 0
  right: 0
  top: 57.7%
  // the middle of the figures' ink, not of their line, on the middle of the dial's dark disc
  translate: -0.03em calc(-50% - 0.073em)
  height: 1.4em
  text-align: center
  white-space: nowrap
  contain: layout paint style
  will-change: transform
  font: 800 calc(var(--u) * 7) / 1.4 var(--display)
  font-variant-numeric: tabular-nums lining-nums
  small
    font-size: 0.5em
    color: #ffd15a
.name
  position: absolute
  left: 50%
  top: 97%
  translate: -50% -50%
  padding: 0.34em 1.05em 0.4em
  border: calc(var(--u) * 0.9) solid transparent
  border-image: var(--plate-crimson) 52 fill / calc(var(--u) * 1.3) / 0
  font: 800 max(13px, calc(var(--u) * 2.3)) / 0.8 var(--text)
  white-space: nowrap
.late .count
  color: #ff8d6a
  b
    animation: thump 0.5s ease-out infinite
.rushing .count
  color: #ffd15a
@keyframes thump
  0%
    transform: scale(1.18)
  60%
    transform: none
.chips
  position: relative
  display: flex
  gap: calc(var(--u) * 0.8)
  margin: calc(var(--u) * -1.7) calc(var(--u) * 10) 0 0
  .far &
    margin: calc(var(--u) * -1.2) 0 0 calc(var(--u) * 6)
.chip
  display: inline-flex
  align-items: center
  gap: 0.4em
  padding: 0.2em 0.7em 0.2em 0.4em
  border: calc(var(--u) * 0.7) solid transparent
  border-image: var(--plate-iron) 52 fill / calc(var(--u) * 1.1) / 0
  font: 800 max(13px, calc(var(--u) * 2.3)) / 1 var(--text)
  font-variant-numeric: tabular-nums
  white-space: nowrap
  .i
    flex: none
    width: 1.45em
    height: 1.45em
    margin: -0.2em 0
  &.dark
    border-image-source: var(--plate-vellum)
    color: #21130e
  &.up
    color: #9c1113
  &.who .i
    width: 2.1em
    height: 2.1em
    margin: -0.6em 0
.gain
  position: absolute
  right: 0
  top: calc(100% + var(--u) * 0.7)
  padding: 0.3em 0.7em
  background: #17100f
  color: #ffe08a
  font: 800 max(13px, calc(var(--u) * 2.2)) / 1 var(--text)
  white-space: nowrap
  animation: gain 1.3s ease-out forwards
@keyframes gain
  0%
    transform: translateY(-40%) scale(0.8)
    opacity: 0
  12%
    transform: scale(1.06)
    opacity: 1
  20%, 75%
    transform: none
    opacity: 1
  100%
    opacity: 0
.draw-enter-active
  transition: transform 0.32s cubic-bezier(0.2, 1.3, 0.4, 1)
.draw-leave-active
  transition: transform 0.2s ease-in, opacity 0.2s
  opacity: 0
.draw-enter-from, .draw-leave-to
  transform: translateX(70%)
@media (orientation: portrait)
  .head
    --b: 25.5
  .side, .side.far
    margin-top: calc(var(--u) * 2.4)
  .dial
    width: calc(var(--u) * 15.5)
  .count
    font-size: calc(var(--u) * 6)
  .chips
    margin: calc(var(--u) * 0.4) calc(var(--u) * 3) 0 0
    flex-direction: column
    align-items: flex-end
    gap: calc(var(--u) * 0.3)
    .far &
      margin: calc(var(--u) * 0.4) 0 0 calc(var(--u) * 2)
  // a long name takes a second line before it leaves the screen
  .chip.who
    white-space: normal
    line-height: 1.05
    text-wrap: balance
    .i
      flex: none
</style>
