<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { Engine, Hud } from '@/game/engine'
import { BEATS } from '@/game/sim/data'
import { T } from '@/text'
import Pic from './Pic.vue'
import Key from './Key.vue'
const props = defineProps<{ engine: Engine; hud: Hud }>()
const front = ref<HTMLElement>()
const draw = (e: Engine): void => { if (front.value) front.value.style.left = `${(e.reign.clock.elapsed * 10).toFixed(2)}%` }
onMounted(() => props.engine.frame.add(draw)); onBeforeUnmount(() => props.engine.frame.delete(draw))
</script>

<template lang="pug">
.sentence(:class="{ hint: hud.hint === 'strike' }")
  .steady(v-if="hud.steady")
    span.pic
      Pic(name="icon-scales")
    | {{ T.scales.full }}
  .line
    .beat(v-for="(b, i) in BEATS" :key="i" :class="hud.beats[i] ?? ''" :style="{ left: `${(10 - b - engine.reign.good) * 10}%`, width: `${engine.reign.good * 20}%` }")
      b.grade(v-if="hud.beats[i]" :class="hud.beats[i]") {{ T.grade[hud.beats[i]] }}
    .front(ref="front")
  .choice
    button.way.blade(type="button" @pointerdown.prevent="engine.strike(false)")
      span.pic
        Pic(name="cleave")
      Key(:engine="engine" :hud="hud" code="KeyE")
      | {{ T.execute }}
    span.need {{ T.needs(hud.needed) }}
    button.way.flat(type="button" @pointerdown.prevent="engine.strike(true)")
      span.pic
        Pic(name="mercy")
      Key(:engine="engine" :hud="hud" code="KeyQ")
      | {{ T.spare }}
</template>

<style lang="sass" scoped>
.steady
  position: relative
  justify-self: center
  display: flex
  align-items: center
  gap: 0.5em
  padding: 0.45em 1.1em 0.5em 0.7em
  color: #ffe08a
  font: 800 max(13px, calc(var(--u) * 2.5)) / 1 var(--text)
  animation: steady 0.4s cubic-bezier(0.2, 1.6, 0.4, 1) backwards
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1) solid transparent
    border-image: var(--plate-iron-on) 52 fill / calc(var(--u) * 1.4) / 0
  .pic
    width: 1.9em
    height: 1.9em
@keyframes steady
  from
    transform: scale(1.6)
    opacity: 0
.sentence
  display: grid
  gap: calc(var(--u) * 1.6)
  width: min(calc(var(--u) * 92), 100%)
.line
  position: relative
  height: calc(var(--u) * 2)
  background: #17100f
  box-shadow: 0 0 0 calc(var(--u) * 0.3) #17100f, 0 0 0 calc(var(--u) * 0.5) #a67a3a
.beat
  position: absolute
  inset: 0 auto
  background: #e8ad3a
  &::after
    content: ''
    position: absolute
    left: 30%
    right: 30%
    top: 0
    bottom: 0
    background: #fff6df
  &.good, &.perfect
    background: #5fbf4c
  &.miss
    background: #7a2a26
    &::after
      opacity: 0
.grade
  position: absolute
  left: 50%
  bottom: calc(100% + var(--u) * 1.1)
  translate: -50%
  padding: 0.25em 0.6em
  background: #17100f
  color: #fbeed3
  font: 800 max(12px, calc(var(--u) * 2)) / 1 var(--text)
  white-space: nowrap
  animation: up 0.24s cubic-bezier(0.2, 1.8, 0.4, 1)
  &.perfect
    color: #ffd15a
  &.miss
    color: #ff9c85
.front
  position: absolute
  top: calc(var(--u) * -0.9)
  bottom: calc(var(--u) * -0.9)
  width: calc(var(--u) * 0.7)
  margin-left: calc(var(--u) * -0.35)
  background: #fff6df
  box-shadow: 0 0 0 calc(var(--u) * 0.25) #17100f
.choice
  display: flex
  align-items: center
  justify-content: space-between
  gap: calc(var(--u) * 1.4)
.way
  position: relative
  display: flex
  align-items: center
  gap: 0.5em
  padding: calc(var(--u) * 1.1) calc(var(--u) * 2)
  border: 0
  background: none
  color: #fff3d6
  font: 800 max(12px, calc(var(--u) * 2.4)) / 1 var(--text)
  cursor: pointer
  touch-action: manipulation
  .pic
    width: calc(var(--u) * 4)
    height: calc(var(--u) * 4)
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.2) solid transparent
    border-image: var(--plate-crimson) 52 fill / calc(var(--u) * 1.6) / 0
  &.flat::before
    border-image-source: var(--plate-cobalt)
  &:active
    scale: 0.95
.hint .way
  animation: call 0.9s ease-in-out infinite
.need
  padding: 0.35em 0.7em
  background: #17100f
  color: #fbeed3
  font: 800 max(12px, calc(var(--u) * 2)) / 1.1 var(--text)
  text-align: center
@keyframes call
  50%
    transform: scale(1.05)
@keyframes up
  from
    transform: translateY(80%) scale(0.6)
@media (orientation: portrait)
  .choice
    display: grid
    grid-template-columns: 1fr 1fr
  .need
    grid-column: 1 / -1
    grid-row: 1
  .way
    justify-content: center
    padding-block: calc(var(--u) * 2)
</style>
