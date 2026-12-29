<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { Engine, Hud } from '@/game/engine'
import { LEVEL, PIPS } from '@/game/sim/scales'
import { T } from '@/text'
import Pic from './Pic.vue'
import Key from './Key.vue'
/** The verdict: the word, the sigil, and the scales the player keeps level while the court throws its weight in. */
const props = defineProps<{ engine: Engine; hud: Hud }>()
/** Degrees the needle swings to each side. */
const SWING = 58
const needle = ref<SVGGElement>(); const root = ref<HTMLElement>(); let was = ''
const draw = (e: Engine): void => {
  const s = e.reign.scales; if (!s || !needle.value || !root.value) return
  needle.value.setAttribute('transform', `rotate(${(s.tilt * SWING).toFixed(1)} 100 104)`)
  // what the hands do, and in the first courts which one is needed
  const need = props.hud.hint === 'scales' && !s.level ? (s.tilt > 0 ? 'needL' : 'needR') : ''; const now = `${s.level ? 'level ' : ''}${s.push < -0.1 ? 'downL ' : s.push > 0.1 ? 'downR ' : ''}${need}`
  if (now !== was) { was = now; root.value.className = `scales ${now}` }
}
const held = new Map<number, -1 | 1>()
const push = (e: PointerEvent, side: -1 | 1): void => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); held.set(e.pointerId, side); props.engine.push(side) }
const off = (e: PointerEvent): void => { held.delete(e.pointerId); props.engine.push([...held.values()].pop() ?? 0) }
onMounted(() => props.engine.frame.add(draw)); onBeforeUnmount(() => { props.engine.frame.delete(draw); props.engine.push(0) })
const at = (deg: number, r: number): string => { const a = (deg * Math.PI) / 180; return `${(100 + Math.sin(a) * r).toFixed(1)} ${(104 - Math.cos(a) * r).toFixed(1)}` }
const arc = (from: number, to: number, r: number): string => `M${at(from, r)}A${r} ${r} 0 0 1 ${at(to, r)}`
const band = arc(-SWING * LEVEL, SWING * LEVEL, 76)
</script>

<template lang="pug">
.verdict
  .word(v-if="hud.outcome" :class="hud.outcome")
    b {{ T.outcome[hud.outcome] }}
    span {{ T.outcomeLine[hud.outcome] }}
  div(ref="root" class="scales")
    button.half.left(type="button" :aria-label="T.scales.press.left" @pointerdown.prevent="push($event, -1)" @pointerup="off" @pointercancel="off" @contextmenu.prevent)
      span.hand
        Pic(name="push-hand")
        Key(:engine="engine" :hud="hud" code="KeyA")
    button.half.right(type="button" :aria-label="T.scales.press.right" @pointerdown.prevent="push($event, 1)" @pointerup="off" @pointercancel="off" @contextmenu.prevent)
      span.hand
        Pic(name="push-hand")
        Key(:engine="engine" :hud="hud" code="KeyD")
    .gauge(:class="{ full: hud.steady }")
      svg.dial(viewBox="0 0 200 112" aria-hidden="true")
        path.ink(:d="arc(-SWING, SWING, 76)")
        path.off(:d="arc(-SWING, SWING, 76)")
        path.gap(:d="arc(-SWING * LEVEL - 2.4, SWING * LEVEL + 2.4, 76)")
        path.on(:d="band")
        g(ref="needle")
          path.tip(d="M100 16L108 42L103.4 42L103.4 100L96.6 100L96.6 42L92 42Z")
        circle.pin(cx="100" cy="104" r="9")
      .pips
        i(v-for="n in PIPS" :key="n" :class="{ on: n <= hud.pips }")
      .task {{ hud.steady ? T.scales.full : T.scales.task }}
  button.sigil(v-if="hud.sigil !== 'closed'" type="button" :class="hud.sigil" @pointerdown.prevent="engine.strike(false)")
    svg.ring(viewBox="0 0 120 120" aria-hidden="true")
      circle.ink(cx="60" cy="60" r="52")
      circle.run(cx="60" cy="60" r="52" pathLength="100")
    span.pic
      Pic(name="crown")
    span.say
      Key(:engine="engine" :hud="hud" code="KeyE")
      | {{ hud.sigil === 'taken' ? T.taken : T.interrupt }}
</template>

<style lang="sass" scoped>
.verdict
  position: absolute
  inset: 0
  pointer-events: none
.word
  position: absolute
  left: calc(var(--u) * 3 + env(safe-area-inset-left))
  top: calc(var(--u) * 24)
  display: grid
  gap: calc(var(--u) * 0.8)
  padding: calc(var(--u) * 1.6) calc(var(--u) * 4) calc(var(--u) * 1.8) calc(var(--u) * 2.4)
  color: #fff3d6
  animation: brand 0.4s cubic-bezier(0.2, 1.5, 0.4, 1) 0.35s backwards, gone 0.3s ease-in 3.4s forwards
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.3) solid transparent
    border-image: var(--plate-iron) 52 fill / calc(var(--u) * 1.8) / 0
  b
    font: 750 calc(var(--u) * 9) / 0.9 var(--display)
  span
    font: 800 max(12px, calc(var(--u) * 2.4)) / 1.1 var(--text)
  &.flawless b
    color: #ffd15a
  &.bloodied b
    color: #ff9c85
  &.cornered b
    color: #c9d0e4
  &.fallen b
    color: #ff7d68
.scales
  position: absolute
  inset: 0
.half
  position: absolute
  top: calc(var(--u) * 12)
  bottom: 0
  width: 50%
  border: 0
  padding: 0
  background: none
  pointer-events: auto
  cursor: pointer
  touch-action: none
  color: #fff3d6
  &.left
    left: 0
  &.right
    right: 0
.hand
  position: absolute
  bottom: calc(var(--u) * 2.5 + env(safe-area-inset-bottom))
  width: calc(var(--u) * 15)
  height: calc(var(--u) * 15)
  padding: calc(var(--u) * 1.6)
  transition: transform 0.09s
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.6) solid transparent
    border-image: var(--plate-iron) 52 fill / calc(var(--u) * 2.2) / 0
  .key
    position: absolute
    top: calc(var(--u) * -1)
    font-size: max(13px, calc(var(--u) * 2.6))
.left .hand
  left: calc(var(--u) * 19 + env(safe-area-inset-left))
  .key
    left: calc(var(--u) * -1)
.right .hand
  right: calc(var(--u) * 19 + env(safe-area-inset-right))
  :deep(img)
    scale: -1 1
  .key
    right: calc(var(--u) * -1)
.downL .left .hand, .downR .right .hand
  transform: translateY(calc(var(--u) * 1.4)) scale(0.94)
  &::before
    border-image-source: var(--plate-iron-on)
.needL .left .hand, .needR .right .hand
  animation: need 0.5s ease-in-out infinite alternate
  &::before
    border-image-source: var(--plate-iron-on)
.gauge
  position: absolute
  left: 50%
  bottom: calc(var(--u) * 1.5 + env(safe-area-inset-bottom))
  translate: -50%
  display: grid
  justify-items: center
  gap: calc(var(--u) * 0.9)
  width: calc(var(--u) * 40)
  padding: calc(var(--u) * 1.6) calc(var(--u) * 2) calc(var(--u) * 1.5)
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.6) solid transparent
    border-image: var(--plate-crimson) 52 fill / calc(var(--u) * 2.2) / 0
.dial
  display: block
  width: calc(var(--u) * 24)
  path
    fill: none
  .ink
    stroke: #17100f
    stroke-width: 27
  .off
    stroke: #7a3b30
    stroke-width: 18
  .gap
    stroke: #17100f
    stroke-width: 20
  .on
    stroke: #c98f2c
    stroke-width: 20
  .tip
    fill: #fff3d6
    stroke: #17100f
    stroke-width: 5
    stroke-linejoin: round
    paint-order: stroke
  .pin
    fill: #ffd15a
    stroke: #17100f
    stroke-width: 5
.level .dial .on
  stroke: #7fd86b
.pips
  display: flex
  gap: calc(var(--u) * 0.6)
  i
    width: calc(var(--u) * 2.5)
    height: calc(var(--u) * 1.5)
    background: #3a201d
    box-shadow: 0 0 0 calc(var(--u) * 0.3) #17100f
    transform: skewX(-14deg)
    &.on
      background: #ffd15a
      animation: brand 0.2s ease-out
.full .pips i.on
  background: #7fd86b
.task
  color: #fff3d6
  font: 800 max(13px, calc(var(--u) * 2.6)) / 1 var(--text)
  white-space: nowrap
.full .task
  color: #ffe08a
@keyframes need
  to
    transform: translateY(calc(var(--u) * 1.8))
.sigil
  position: absolute
  left: 50%
  top: 50%
  translate: -50% -50%
  display: grid
  justify-items: center
  gap: calc(var(--u) * 1)
  border: 0
  background: none
  color: #fff3d6
  font: 800 max(12px, calc(var(--u) * 2.5)) / 1 var(--text)
  pointer-events: auto
  cursor: pointer
  animation: brand 0.16s cubic-bezier(0.2, 1.8, 0.4, 1)
  .ring
    width: calc(var(--u) * 17)
    height: calc(var(--u) * 17)
    rotate: -90deg
    circle
      fill: none
      stroke-width: 13
      stroke: #17100f
    .run
      stroke: #ffd15a
      stroke-width: 7
      stroke-dasharray: 100
      animation: drain 1.2s linear forwards
  .pic
    position: absolute
    top: calc(var(--u) * 4.4)
    width: calc(var(--u) * 8.2)
    height: calc(var(--u) * 8.2)
  .say
    display: flex
    align-items: center
    gap: 0.5em
    padding: 0.4em 0.8em
    background: #17100f
  &.taken
    pointer-events: none
    .run
      animation: none
      stroke: #7fd86b
    animation: away 1.6s ease-in forwards
@keyframes drain
  to
    stroke-dashoffset: 100
@keyframes brand
  from
    transform: scale(1.7)
    opacity: 0
@keyframes gone
  to
    transform: scale(0.7)
    opacity: 0
@keyframes away
  0%
    transform: scale(1.3)
  15%, 70%
    transform: none
    opacity: 1
  100%
    opacity: 0
@media (orientation: portrait)
  .gauge
    bottom: calc(var(--u) * 17 + env(safe-area-inset-bottom))
  .hand
    width: calc(var(--u) * 17)
    height: calc(var(--u) * 17)
  .left .hand
    left: calc(var(--u) * 2.5)
  .right .hand
    right: calc(var(--u) * 2.5)
  .word
    left: 50%
    top: calc(var(--u) * 26)
    translate: -50%
    justify-items: center
    padding-inline: calc(var(--u) * 3)
    b
      font-size: calc(var(--u) * 7.5)
</style>
