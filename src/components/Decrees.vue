<script setup lang="ts">
import type { Engine, Hud } from '@/game/engine'
import { DECREES, EDICTS } from '@/game/sim/data'
import { has, ui } from '@/plates'
import { T } from '@/text'
import Key from './Key.vue'
import Pic from './Pic.vue'
/** Three scrolls. The first press chooses, the second (or Shift) presses the seal into the wax. */
defineProps<{ engine: Engine; hud: Hud }>()
const risk = (n: number): string => (n ? `${T.tyranny} ${n > 0 ? '+' : '−'}${Math.abs(n)}` : T.noTyranny)
const roll = has('scroll') ? { '--roll': `url("${new URL(ui('scroll'), document.baseURI).href}")` } : { '--roll': 'var(--plate-vellum)' }
</script>

<template lang="pug">
.decrees(:class="{ chosen: hud.picked >= 0, sealed: !!hud.decree, hint: hud.hint === 'decree' && hud.picked < 0, no: hud.refused.relic % 2, no2: hud.refused.relic && !(hud.refused.relic % 2), plain: !has('scroll') }" :style="roll")
  button.card.lifts(v-for="(id, i) in DECREES[hud.court]" :key="id" type="button" :class="{ on: hud.picked === i, off: hud.decree && hud.decree !== id }" :aria-pressed="hud.picked === i" @click="engine.pick(i)")
    Key.cap(:engine="engine" :hud="hud" :code="`Digit${i + 1}`")
    span.emblem
      Pic(:name="`decree-${id}`")
    span.name {{ T.decree[id][0] }}
    span.what {{ (hud.ridden && T.ridden[id]) || T.decree[id][1] }}
    span.risk(:class="{ up: EDICTS[id].tyranny > 0, down: EDICTS[id].tyranny < 0 }")
      span.i
        Pic(name="tyranny")
      | {{ risk(EDICTS[id].tyranny) }}
    span.wax(v-if="hud.picked === i" :class="{ pressed: hud.decree === id }")
      span.blob
        Pic(:name="hud.decree === id ? 'seal-gold' : 'wax'")
      b
        Key(v-if="!hud.decree" :engine="engine" :hud="hud" code="ShiftLeft")
        | {{ hud.decree === id ? T.sealed : T.seal }}
</template>

<style lang="sass" scoped>
.decrees
  display: grid
  grid-template-columns: repeat(3, minmax(0, 1fr))
  gap: calc(var(--u) * 1.4)
  width: min(calc(var(--u) * 116), 100%)
  align-items: end
.card
  position: relative
  display: grid
  grid-template-columns: auto 1fr
  align-content: center
  align-items: center
  column-gap: calc(var(--u) * 1.2)
  row-gap: calc(var(--u) * 0.6)
  min-height: calc(var(--u) * 25)
  padding: calc(var(--u) * 4.4) calc(var(--u) * 5.2) calc(var(--u) * 4.2)
  border: 0
  background: none
  color: #21130e
  text-align: left
  cursor: pointer
  transition: translate 0.16s cubic-bezier(0.2, 1.6, 0.5, 1), opacity 0.2s
  animation: deal 0.42s cubic-bezier(0.2, 1.3, 0.4, 1) backwards
  &:nth-child(2)
    animation-delay: 0.07s
  &:nth-child(3)
    animation-delay: 0.14s
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 5) solid transparent
    border-image: var(--roll) 14% 17% 14% 17% fill / calc(var(--u) * 4.6) calc(var(--u) * 5) / 0
  &:hover, &:focus-visible
    --lift: calc(var(--u) * 0.9)
  &.on
    --lift: calc(var(--u) * 2.2)
  &.off
    opacity: 0
    translate: 0 calc(var(--u) * 3)
.plain .card::before
  border-image: var(--plate-vellum) 52 fill / calc(var(--u) * 1.8) / 0
.chosen .card:not(.on)::before
  filter: brightness(0.78)
.cap
  position: absolute
  left: calc(var(--u) * 2.6)
  top: calc(var(--u) * 2.8)
  z-index: 1
  font-size: max(14px, calc(var(--u) * 2.5))
.emblem
  grid-row: 1 / span 2
  width: calc(var(--u) * 8.4)
  height: calc(var(--u) * 8.4)
.name
  align-self: end
  font: 750 calc(var(--u) * 3.3) / 0.95 var(--display)
  color: #7a1213
.what
  align-self: start
  font: 800 max(13px, calc(var(--u) * 2.2)) / 1.12 var(--text)
.risk
  grid-column: 1 / -1
  display: flex
  align-items: center
  gap: 0.4em
  font: 800 max(13px, calc(var(--u) * 2.05)) / 1 var(--text)
  color: #3a2a22
  .i
    width: 1.7em
    height: 1.7em
  &.up
    color: #8a0f10
  &.down
    color: #0f3e66
.wax
  position: absolute
  right: calc(var(--u) * 1.2)
  bottom: calc(var(--u) * 0.6)
  display: flex
  align-items: center
  animation: bob 0.9s ease-in-out infinite
  .blob
    width: calc(var(--u) * 7.6)
    height: calc(var(--u) * 7.6)
    margin-right: calc(var(--u) * -2.2)
  b
    display: flex
    align-items: center
    gap: 0.45em
    order: -1
    margin-right: calc(var(--u) * -1.6)
    padding: 0.3em 1.3em 0.35em 0.5em
    border: calc(var(--u) * 0.8) solid transparent
    border-image: var(--plate-crimson) 52 fill / calc(var(--u) * 1.3) / 0
    color: #fff6e0
    font: 800 max(13px, calc(var(--u) * 2.15)) / 1 var(--text)
    white-space: nowrap
  &.pressed
    animation: stamp 0.26s cubic-bezier(0.3, 1.8, 0.5, 1)
// The call to choose holds still on the card somebody is at. (`deal` stays in the list, or it would be dealt again.)
.hint .card
  animation: deal 0.42s cubic-bezier(0.2, 1.3, 0.4, 1) backwards, beckon 1.5s ease-in-out infinite
  &:nth-child(2)
    animation-delay: 0.07s, 0.2s
  &:nth-child(3)
    animation-delay: 0.14s, 0.4s
  &:hover, &:focus-visible
    --bob: calc(var(--u) * 1.1)
    animation-play-state: running, paused
.no
  animation: no 0.3s
.no2
  animation: no2 0.3s
@keyframes no
  20%, 70%
    transform: translateX(-1.5%)
  45%
    transform: translateX(1.5%)
@keyframes no2
  20%, 70%
    transform: translateX(-1.5%)
  45%
    transform: translateX(1.5%)
@keyframes deal
  from
    transform: translateY(120%) rotate(3deg)
@keyframes beckon
  0%, 60%, 100%
    transform: none
  25%
    transform: translateY(calc(var(--u) * -1.1))
@keyframes bob
  50%
    transform: scale(1.06)
@keyframes stamp
  from
    transform: scale(2.1) rotate(-10deg)
@media (orientation: portrait)
  .decrees
    grid-template-columns: 1fr
    gap: calc(var(--u) * 0.8)
  .card
    min-height: 0
    padding: calc(var(--u) * 1.5) calc(var(--u) * 2.4) calc(var(--u) * 1.6) calc(var(--u) * 1.6)
    &::before
      border-image: var(--plate-vellum) 52 fill / calc(var(--u) * 1.8) / 0
    &.on
      --lift: 0px
      scale: 1.02
      &::before
        border-image-source: var(--plate-vellum-on)
    &.off
      translate: 0 0
  .cap
    left: calc(var(--u) * 0.4)
    top: calc(var(--u) * 0.4)
  .risk
    position: absolute
    right: calc(var(--u) * 2.2)
    top: calc(var(--u) * 1.9)
    grid-column: auto
  .wax
    right: calc(var(--u) * 0.8)
    bottom: calc(var(--u) * -2)
</style>
