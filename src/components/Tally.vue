<script setup lang="ts">
import { computed } from 'vue'
import type { Engine, Hud } from '@/game/engine'
import type { Ending } from '@/game/sim/data'
import { T } from '@/text'
import Pic from './Pic.vue'
import Key from './Key.vue'
const props = defineProps<{ engine: Engine; hud: Hud }>()
const s = computed(() => props.hud.sentence)
const title = computed(() => (!s.value ? '' : s.value.ending ? T.ending[s.value.ending][0] : !s.value.won ? T.lost : s.value.botched ? T.botched : s.value.mercy ? T.mercy : T.won))
const under = computed(() => (s.value?.ending ? T.ending[s.value.ending][1] : T.court[props.hud.court]))
const rows = computed((): [string, string, string][] => [['tyranny', T.tally.tyranny, String(props.hud.tyranny).replace('-', '−')], ['parry', T.tally.parries, String(props.hud.parries)], ['clutch', T.tally.clutches, String(props.hud.clutches)], ['crown', T.tally.score, props.hud.score.toLocaleString('en')]])
const ENDS: [Ending, string][] = [['TRUE_SOVEREIGN', 'ending-true'], ['IRON_TYRANT', 'ending-iron'], ['SHATTERED_CROWN', 'ending-shattered']]
const crest = computed(() => ENDS.find(e => e[0] === s.value?.ending)?.[1] ?? 'crown')
</script>

<template lang="pug">
.tally(v-if="s" :class="{ lost: !s.won, done: hud.waiting }")
  .head(:class="{ crowned: s.ending }")
    span.crest(v-if="s.ending")
      Pic(:name="crest")
    b {{ title }}
    span {{ under }}
  .rows
    .row(v-for="(r, i) in rows" :key="r[1]" :style="{ animationDelay: `${1.1 + i * 0.32}s` }")
      span.pic
        Pic(:name="r[0]")
      span.what {{ r[1] }}
      b {{ r[2] }}
  .ends(v-if="hud.waiting === 'end'")
    span.end(v-for="e in ENDS" :key="e[0]" :class="{ found: hud.endings.includes(e[0]) }" :aria-label="T.ending[e[0]][0]")
      span.pic
        Pic(:name="e[1]")
      | {{ hud.endings.includes(e[0]) ? T.ending[e[0]][0] : '?' }}
  button.go(v-if="hud.waiting" type="button" @click="engine.go()")
    Key(:engine="engine" :hud="hud" code="Enter")
    | {{ hud.waiting === 'retry' ? T.retry : T.again }}
</template>

<style lang="sass" scoped>
.tally
  display: grid
  justify-items: center
  gap: calc(var(--u) * 1.4)
  width: min(calc(var(--u) * 104), 100%)
.head
  position: relative
  display: grid
  justify-items: center
  gap: calc(var(--u) * 0.5)
  padding: calc(var(--u) * 1.6) calc(var(--u) * 5) calc(var(--u) * 1.6)
  color: #fff3d6
  text-align: center
  animation: brand 0.45s cubic-bezier(0.2, 1.5, 0.4, 1) 0.25s backwards
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.3) solid transparent
    border-image: var(--plate-crimson) 52 fill / calc(var(--u) * 1.8) / 0
  b
    font: 750 calc(var(--u) * 6.6) / 0.95 var(--display)
    color: #ffe08a
  span
    font: 800 max(12px, calc(var(--u) * 2.2)) / 1.1 var(--text)
.crowned
  padding-left: calc(var(--u) * 13)
.crest
  position: absolute
  left: calc(var(--u) * -6)
  top: 50%
  width: calc(var(--u) * 18)
  height: calc(var(--u) * 18)
  translate: 0 -54%
.lost .head::before
  border-image-source: var(--plate-iron)
.lost .head b
  color: #ffb3a0
.rows
  position: relative
  display: flex
  gap: calc(var(--u) * 3)
  padding: calc(var(--u) * 1.4) calc(var(--u) * 2.6)
  color: #fff6e0
  font: 800 max(13px, calc(var(--u) * 2.4)) / 1 var(--text)
  animation: come 0.3s cubic-bezier(0.2, 1.6, 0.4, 1) 0.9s backwards
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.1) solid transparent
    border-image: var(--plate-iron) 52 fill / calc(var(--u) * 1.6) / 0
.row
  display: flex
  align-items: center
  gap: 0.5em
  animation: come 0.3s cubic-bezier(0.2, 1.6, 0.4, 1) backwards
  b
    color: #ffd98c
    font-size: 1.25em
    font-variant-numeric: tabular-nums
.pic
  flex: none
  display: block
  width: 1.7em
  height: 1.7em
.end .pic
  width: 2.6em
  height: 2.6em
.ends
  display: flex
  flex-wrap: wrap
  justify-content: center
  gap: calc(var(--u) * 1.2)
.end
  display: flex
  align-items: center
  gap: 0.4em
  padding: 0.4em 0.8em
  background: #17100f
  box-shadow: 0 0 0 calc(var(--u) * 0.16) #6a5140
  color: #cdbda2
  font: 800 max(12px, calc(var(--u) * 1.9)) / 1 var(--text)
  .pic
    opacity: 0.35
  &.found
    box-shadow: 0 0 0 calc(var(--u) * 0.2) #e8ad3a
    color: #ffe08a
    .pic
      opacity: 1
.go
  position: relative
  display: flex
  align-items: center
  gap: 0.6em
  padding: calc(var(--u) * 1.7) calc(var(--u) * 4)
  border: 0
  background: none
  color: #fff3d6
  font: 800 calc(var(--u) * 2.8) / 1 var(--text)
  cursor: pointer
  animation: come 0.3s cubic-bezier(0.2, 1.6, 0.4, 1)
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.3) solid transparent
    border-image: var(--plate-cobalt) 52 fill / calc(var(--u) * 1.8) / 0
  &:hover, &:focus-visible
    scale: 1.04
@keyframes brand
  from
    transform: scale(1.8)
    opacity: 0
@keyframes come
  from
    transform: translateY(60%) scale(0.8)
    opacity: 0
@media (orientation: portrait)
  .rows
    display: grid
    grid-template-columns: 1fr 1fr
    gap: calc(var(--u) * 1.4) calc(var(--u) * 2.4)
  .crowned
    margin-top: calc(var(--u) * 13)
    padding-top: calc(var(--u) * 4)
  .crest
    left: 50%
    top: calc(var(--u) * -6)
    translate: -50% -50%
  .head
    padding-inline: calc(var(--u) * 3)
    b
      font-size: calc(var(--u) * 5)
</style>
