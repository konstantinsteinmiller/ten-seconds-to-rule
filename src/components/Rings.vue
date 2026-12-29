<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Engine, Hud } from '@/game/engine'
import { T } from '@/text'
import Key from './Key.vue'
import Pic from './Pic.vue'
/** A ring that closes on a hand: press when it lies on it. In the tale the oath is sworn so, one word a picture; in front of the court it says which side is greeted, or which side something comes flying from. */
const props = defineProps<{ engine: Engine; hud: Hud }>()
const oath = computed(() => props.hud.phase === 'OATH'); const lost = computed(() => !oath.value && props.hud.sentence?.won === false)
const spots = computed((): (-1 | 0 | 1)[] => (oath.value ? [0] : [-1, 1])); const root = ref<HTMLElement>()
const marks = computed(() => (oath.value ? props.hud.vows.map(v => (v === null ? '' : v ? 'good' : 'miss')) : props.hud.calls.map(g => (g === null ? '' : g === 'miss' ? 'miss' : 'good'))))
/** Nothing left to answer: the hands go. */
const open = computed(() => !marks.value.length || marks.value.includes(''))
/** What the last answer was, so that the hand can say so. */
const last = computed(() => { const l = marks.value; let i = l.length - 1; while (i >= 0 && !l[i]) i--; return { n: i, how: l[i] ?? '' } })
const draw = (e: Engine): void => {
  if (!root.value) return; const due = e.due()
  for (const el of root.value.querySelectorAll<HTMLElement>('.spot')) {
    const d = due.find(q => q.side === Number(el.dataset.side)); el.classList.toggle('on', !!d); if (!d) continue
    const ring = el.querySelector<SVGElement>('.ring')!; ring.style.transform = `rotate(${((1 - d.k) * 150).toFixed(1)}deg) scale(${(1 + (1 - d.k) * 1.25).toFixed(3)})`; el.classList.toggle('now', d.now)
  }
}
onMounted(() => props.engine.frame.add(draw)); onBeforeUnmount(() => props.engine.frame.delete(draw))
const press = (side: -1 | 0 | 1): void => { if (side) props.engine.call(side); else props.engine.vow() }
const ARCS = [0, 120, 240].map(a => { const p = (g: number): string => `${(60 + 46 * Math.sin(((a + g) * Math.PI) / 180)).toFixed(2)} ${(60 - 46 * Math.cos(((a + g) * Math.PI) / 180)).toFixed(2)}`; return `M${p(-46)}A46 46 0 0 1 ${p(46)}` })
</script>

<template lang="pug">
.rings(ref="root" :class="{ oath, lost, hint: hud.hint === 'call' || hud.hint === 'vow' }")
  .task(v-if="!hud.waiting")
    b {{ oath ? T.vow : lost ? T.fend : T.greet }}
    span.pips
      i(v-for="(m, i) in marks" :key="i" :class="m")
        Pic(name="sign-mercy")
  button.spot(v-for="s in spots" v-show="!hud.waiting && open" :key="s" type="button" :data-side="s" :class="['at' + s]" :aria-label="oath ? T.vow : s < 0 ? T.left : T.right" @pointerdown.prevent="press(s)")
    svg.ring(viewBox="0 0 120 120" aria-hidden="true")
      path.ink(v-for="a in ARCS" :key="a" :d="a")
      path.arc(v-for="a in ARCS" :key="`l${a}`" :d="a")
    span.hand(:key="last.n" :class="last.how")
      Pic(:name="lost ? 'parry' : 'sign-mercy'")
    Key.cap(v-if="!hud.touch" :engine="engine" :hud="hud" :code="oath ? 'Space' : s < 0 ? 'KeyQ' : 'KeyE'")
</template>

<style lang="sass" scoped>
.rings
  position: absolute
  inset: 0
  pointer-events: none
.task
  position: absolute
  left: 50%
  top: calc(var(--u) * 24)
  translate: -50%
  display: flex
  align-items: center
  gap: calc(var(--u) * 1.6)
  padding: calc(var(--u) * 1) calc(var(--u) * 2.4) calc(var(--u) * 1.1)
  color: #fff6e0
  white-space: nowrap
  animation: come 0.3s cubic-bezier(0.2, 1.6, 0.4, 1) 1.2s backwards
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.2) solid transparent
    border-image: var(--plate-crimson) 52 fill / calc(var(--u) * 1.7) / 0
  b
    font: 800 max(13px, calc(var(--u) * 2.6)) / 1.1 var(--text)
.lost .task::before
  border-image-source: var(--plate-iron)
.pips
  display: flex
  gap: calc(var(--u) * 0.4)
  i
    width: calc(var(--u) * 2.6)
    height: calc(var(--u) * 3.6)
    opacity: 0.62
    filter: brightness(0)
    &.good
      opacity: 1
      filter: none
      animation: pip 0.32s cubic-bezier(0.2, 1.8, 0.4, 1)
    &.miss
      opacity: 1
      filter: grayscale(1) brightness(0.8)
.spot
  position: absolute
  top: 50%
  width: 92px
  height: 92px
  margin: -46px
  padding: 0
  border: 0
  border-radius: 50%
  background: #6d1f1d
  box-shadow: inset 0 0 0 4px #e8ad3a, 0 0 0 4px #17100f
  pointer-events: auto
  touch-action: none
  cursor: pointer
  opacity: 0.72
  scale: 0.86
  transition: scale 0.12s, opacity 0.12s
  &.at-1
    left: calc(19% + env(safe-area-inset-left))
  &.at0
    left: 50%
    top: 58%
  &.at1
    left: calc(81% - env(safe-area-inset-right))
  &.on
    opacity: 1
    scale: 1
  &.now
    scale: 1.08
    box-shadow: inset 0 0 0 5px #fff6df, 0 0 0 5px #17100f
.lost .spot
  background: #274a68
.ring
  position: absolute
  inset: -16px
  width: auto
  height: auto
  overflow: visible
  visibility: hidden
  path
    fill: none
    stroke: #17100f
    stroke-width: 15px
    vector-effect: non-scaling-stroke
  .arc
    stroke: #ffc53d
    stroke-width: 8px
.lost .ring .arc
  stroke: #ff9d2a
.on .ring
  visibility: visible
.now .ring .arc
  stroke: #fff
.hand
  position: absolute
  inset: 17%
  display: grid
  place-items: center
  &.good
    animation: slap 0.34s cubic-bezier(0.2, 1.6, 0.4, 1)
  &.miss
    animation: no 0.3s
.cap
  position: absolute
  left: 50%
  bottom: -14px
  translate: -50%
  font-size: 14px
.hint .spot.on .hand
  animation: call 0.7s ease-in-out infinite
@keyframes come
  from
    transform: translateY(-40%) scale(0.8)
    opacity: 0
@keyframes pip
  from
    transform: scale(1.9)
@keyframes slap
  0%
    transform: scale(1.5) rotate(-14deg)
@keyframes no
  0%, 60%
    transform: translateX(-9%)
  30%, 90%
    transform: translateX(9%)
@keyframes call
  50%
    transform: scale(1.14)
@media (orientation: portrait)
  .lost .spot
    top: 38%
  .lost .pips i:not(.good):not(.miss)
    filter: grayscale(1) brightness(0.7)
  .task
    top: calc(var(--u) * 27)
@media (orientation: landscape) and (max-height: 480px)
  .spot
    width: 76px
    height: 76px
    margin: -38px
    top: 46%
</style>
