<script setup lang="ts">
import type { Engine, Hud } from '@/game/engine'
import type { RelicId } from '@/game/sim/data'
import { T } from '@/text'
import Pic from './Pic.vue'
import Key from './Key.vue'
defineProps<{ engine: Engine; hud: Hud }>()
const slots = (h: Hud): (RelicId | null)[] => Array.from({ length: h.slots }, (_, i) => h.slotted[i] ?? null)
</script>

<template lang="pug">
.satchel(:class="{ shut: hud.rushing, hint: hud.hint === 'relic', no: hud.refused.relic % 2, no2: hud.refused.relic && !(hud.refused.relic % 2) }")
  .tiles
    button.tile.lifts(v-for="(v, i) in hud.vault" :key="v.id" type="button" :class="{ on: hud.slotted.includes(v.id), chained: v.chained, full: !hud.slotted.includes(v.id) && hud.slotted.length >= hud.slots }" :aria-pressed="hud.slotted.includes(v.id)" :disabled="hud.rushing" @click="engine.toggle(v.id)")
      Key.cap(:engine="engine" :hud="hud" :code="`Digit${i + 1}`")
      span.pic
        Pic(:name="v.id")
      span.words
        b {{ T.relic[v.id][0] }}
        span {{ v.chained ? T.chained : (hud.ridden && T.ridden[v.id]) || T.relic[v.id][1] }}
      span.chain(v-if="v.chained")
        Pic(name="chain")
  .belt
    .slot(v-for="(id, n) in slots(hud)" :key="n" :aria-label="id ? T.relic[id][0] : T.empty")
      Transition(name="drop")
        span.pic(v-if="id" :key="id")
          Pic(:name="id")
    button.close(type="button" :disabled="hud.rushing" @click="engine.close()")
      Key(v-if="!hud.rushing" :engine="engine" :hud="hud" code="ShiftLeft")
      | {{ hud.rushing ? T.sealed : T.close }}
</template>

<style lang="sass" scoped>
.satchel
  display: grid
  gap: calc(var(--u) * 1.3)
  justify-items: center
  width: min(calc(var(--u) * 126), 100%)
.tiles
  display: flex
  justify-content: center
  gap: calc(var(--u) * 1.1)
  width: 100%
.tile
  position: relative
  flex: 1 1 0
  max-width: calc(var(--u) * 29)
  min-width: 0
  display: grid
  justify-items: center
  align-content: start
  gap: calc(var(--u) * 0.5)
  padding: calc(var(--u) * 1.4) calc(var(--u) * 1.1) calc(var(--u) * 1.4)
  border: 0
  background: none
  color: #fbeed3
  cursor: pointer
  transition: translate 0.14s cubic-bezier(0.2, 1.7, 0.5, 1)
  animation: deal 0.36s cubic-bezier(0.2, 1.3, 0.4, 1) backwards
  @for $i from 2 through 6
    &:nth-child(#{$i})
      animation-delay: #{$i * 0.04}s
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.3) solid transparent
    border-image: var(--plate-iron) 52 fill / calc(var(--u) * 1.8) / 0
  &:hover, &:focus-visible
    --lift: calc(var(--u) * 0.7)
  &.on
    --lift: calc(var(--u) * 1.2)
    &::before
      border-image-source: var(--plate-iron-on)
  &.full .pic, &.chained .pic
    opacity: 0.5
.cap
  position: absolute
  left: calc(var(--u) * 0.9)
  top: calc(var(--u) * 0.9)
  font-size: max(12px, calc(var(--u) * 1.6))
.pic
  display: block
  width: calc(var(--u) * 7.6)
  height: calc(var(--u) * 7.6)
.words
  display: grid
  gap: 0.15em
  text-align: center
  font: 800 max(13px, calc(var(--u) * 2.1)) / 1.15 var(--text)
  b
    font: 750 max(14px, calc(var(--u) * 2.8)) / 1 var(--display)
    color: #ffe08a
.chain
  position: absolute
  inset: 12% 18% auto
  height: calc(var(--u) * 7)
.belt
  position: relative
  display: flex
  align-items: center
  gap: calc(var(--u) * 1.2)
  padding: calc(var(--u) * 0.9) calc(var(--u) * 1.4)
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.3) solid transparent
    border-image: var(--plate-leather) 52 fill / calc(var(--u) * 1.6) / 0
.slot
  position: relative
  display: grid
  place-items: center
  width: calc(var(--u) * 6.8)
  height: calc(var(--u) * 6.8)
  border-radius: calc(var(--u) * 0.8)
  background: #1b1210
  box-shadow: inset 0 0 0 calc(var(--u) * 0.28) #0f0908, 0 0 0 calc(var(--u) * 0.25) #a67a3a
  .pic
    width: 76%
    height: 76%
.close
  display: flex
  align-items: center
  gap: 0.6em
  height: calc(var(--u) * 5.2)
  padding: 0 calc(var(--u) * 1.6)
  border: calc(var(--u) * 1) solid transparent
  border-image: var(--plate-crimson) 52 fill / calc(var(--u) * 1.4) / 0
  background: none
  color: #fff3d6
  font: 800 max(12px, calc(var(--u) * 2.1)) / 1 var(--text)
  cursor: pointer
  &:hover, &:focus-visible
    border-image-source: var(--plate-crimson-on)
.hint .tile:not(.on)
  animation: deal 0.36s cubic-bezier(0.2, 1.3, 0.4, 1) backwards, beckon 1.5s ease-in-out infinite
  @for $i from 2 through 6
    &:nth-child(#{$i})
      animation-delay: #{$i * 0.04}s, #{$i * 0.12}s
  &:hover, &:focus-visible
    --bob: calc(var(--u) * 0.9)
    animation-play-state: running, paused
.no .slot
  animation: no 0.3s
.no2 .slot
  animation: no2 0.3s
.shut .tile:not(.on)
  filter: brightness(0.5)
.drop-enter-active
  animation: fall 0.22s cubic-bezier(0.3, 1.6, 0.5, 1)
@keyframes fall
  from
    transform: translateY(-140%) scale(1.3)
    opacity: 0
@keyframes deal
  from
    transform: translateY(80%)
    opacity: 0
@keyframes beckon
  0%, 60%, 100%
    transform: none
  25%
    transform: translateY(calc(var(--u) * -0.9))
@keyframes no
  20%, 70%
    transform: translateX(-6%)
    background: #7a1d1b
  45%
    transform: translateX(6%)
@keyframes no2
  20%, 70%
    transform: translateX(-6%)
    background: #7a1d1b
  45%
    transform: translateX(6%)
@media (orientation: portrait)
  .tiles
    display: grid
    grid-template-columns: repeat(2, minmax(0, 1fr))
    gap: calc(var(--u) * 0.9)
  .tile
    max-width: none
    grid-template-columns: auto 1fr
    align-items: center
    justify-items: start
    padding: calc(var(--u) * 1.1)
  .words
    text-align: left
  .pic
    width: calc(var(--u) * 5.6)
    height: calc(var(--u) * 5.6)
  .chain
    inset: 14% auto auto 3%
    width: calc(var(--u) * 6)
</style>
