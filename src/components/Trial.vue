<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Engine, Hud } from '@/game/engine'
import { T } from '@/text'
import Key from './Key.vue'
import Pic from './Pic.vue'
/** The ten seconds between two courts: what to do, how much of it is done, and for the petitions the letters themselves. */
const props = defineProps<{ engine: Engine; hud: Hud }>()
const sign = computed(() => ({ tithe: 'coin', traitors: 'icon-traitor', petitions: 'petition-stamped' })[props.hud.trial ?? 'tithe'])
const mark = ref<HTMLElement>()
const draw = (e: Engine): void => { const m = mark.value; if (!m) return; const at = e.looked(); m.style.visibility = at ? 'visible' : 'hidden'; if (at) m.style.transform = `translate(${(at.x * 100).toFixed(2)}vw, ${(at.y * 100).toFixed(2)}vh)` }
onMounted(() => props.engine.frame.add(draw)); onBeforeUnmount(() => props.engine.frame.delete(draw))
const letter = computed(() => props.hud.letters[props.hud.letter])
</script>

<template lang="pug">
.trial(v-if="hud.trial" :class="hud.trial")
  .task
    span.pic
      Pic(:name="sign")
    .words
      b {{ T.trial[hud.trial][0] }}
      span {{ T.trial[hud.trial][1] }}
  .splat(v-for="q in hud.splats" :key="`s${q.id}`" :style="{ left: `${q.x * 100}%`, top: `${q.y * 100}%`, rotate: `${q.turn}deg` }")
    Pic(name="splat")
  .fly(v-if="hud.trial === 'tithe' && hud.caught" :key="`c${hud.caught.id}`" :style="{ '--x': `${hud.caught.x * 100}vw`, '--y': `${hud.caught.y * 100}vh` }")
    Pic(name="coin")
  .mark(v-if="hud.trial === 'traitors'" ref="mark")
    span(:key="hud.found" :class="{ found: hud.found }")
      Pic(name="icon-traitor")
  .writing(v-if="hud.trial === 'petitions' && letter" :class="{ locked: hud.locked }")
    .table
      Pic(name="desk")
    button.way.burn(type="button" @pointerdown.prevent="engine.answer(false)")
      span.tool
        Pic(name="fire-bowl")
      span.name
        Key(:engine="engine" :hud="hud" code="KeyA")
        | {{ T.burn }}
    button.way.stamp(type="button" @pointerdown.prevent="engine.answer(true)")
      span.tool(:key="hud.answered?.stamp ? `p${hud.answered.id}` : 'press'" :class="{ press: hud.answered?.stamp }")
        Pic(name="stamp-press")
      span.name
        Key(:engine="engine" :hud="hud" code="KeyD")
        | {{ T.stamp }}
    .desk
      .letter.next(:key="hud.letter")
        Pic(:name="`petition-${letter}`")
      Transition(name="off")
        .letter.away(v-if="hud.answered" :key="`a${hud.answered.id}`" :class="{ stamp: hud.answered.stamp, wrong: !hud.answered.right }")
          Pic(:name="hud.answered.stamp ? `petition-${hud.answered.was}` : 'petition-burning'")
          span.wax(v-if="hud.answered.stamp")
            Pic(name="seal-gold")
  .count(:class="{ full: hud.done >= hud.goal }")
    span.sack(v-if="hud.trial === 'tithe'" :key="hud.done")
      Pic(name="gold-sack")
    i(v-for="n in hud.goal" :key="n" :class="{ on: n <= hud.done }")
      Pic(:name="sign")
    b(v-if="hud.done > hud.goal") +{{ hud.done - hud.goal }}
  .keys(v-if="hud.trial === 'traitors' && !hud.touch")
    Key(:engine="engine" :hud="hud" code="KeyA")
    Key(:engine="engine" :hud="hud" code="KeyD")
    | {{ T.look }}
    Key(:engine="engine" :hud="hud" code="ShiftLeft")
    | {{ T.accuse }}
</template>

<style lang="sass" scoped>
.trial
  position: absolute
  inset: 0
  pointer-events: none
  color: #fff6e0
.task
  position: absolute
  left: calc(var(--u) * 3 + env(safe-area-inset-left))
  top: calc(var(--u) * 22)
  display: flex
  align-items: center
  gap: calc(var(--u) * 1.4)
  padding: calc(var(--u) * 1.2) calc(var(--u) * 3) calc(var(--u) * 1.3) calc(var(--u) * 2)
  animation: brand 0.36s cubic-bezier(0.2, 1.5, 0.4, 1) backwards, gone 0.25s ease-in 2.6s forwards
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.4) solid transparent
    border-image: var(--plate-crimson) 52 fill / calc(var(--u) * 2) / 0
  .pic
    width: calc(var(--u) * 7)
    height: calc(var(--u) * 7)
  .words
    display: grid
    gap: calc(var(--u) * 0.3)
    white-space: nowrap
    b
      font: 750 calc(var(--u) * 5.4) / 0.9 var(--display)
      color: #ffe08a
    span
      font: 800 max(13px, calc(var(--u) * 2.5)) / 1.1 var(--text)
.count
  position: absolute
  left: 50%
  bottom: calc(var(--u) * 2 + env(safe-area-inset-bottom))
  translate: -50%
  display: flex
  align-items: center
  gap: calc(var(--u) * 0.6)
  padding: calc(var(--u) * 0.9) calc(var(--u) * 1.6)
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.1) solid transparent
    border-image: var(--plate-iron) 52 fill / calc(var(--u) * 1.6) / 0
  i
    width: calc(var(--u) * 3.6)
    height: calc(var(--u) * 3.6)
    filter: grayscale(1) brightness(0.42)
    &.on
      filter: none
      animation: got 0.3s cubic-bezier(0.2, 1.8, 0.4, 1)
  b
    font: 800 calc(var(--u) * 3) / 1 var(--text)
    color: #ffe08a
  &.full::before
    border-image-source: var(--plate-iron-on)
.traitors .count i
  width: calc(var(--u) * 5.4)
  height: calc(var(--u) * 5.4)
.sack
  width: calc(var(--u) * 8)
  height: calc(var(--u) * 8)
  margin: calc(var(--u) * -4) calc(var(--u) * 0.4) calc(var(--u) * -0.6) calc(var(--u) * -0.6)
  animation: sack 0.24s cubic-bezier(0.2, 1.8, 0.4, 1)
// a caught coin goes into the sack
.fly
  position: absolute
  left: 0
  top: 0
  width: calc(var(--u) * 6)
  height: calc(var(--u) * 6)
  margin: calc(var(--u) * -3)
  animation: into 0.42s cubic-bezier(0.5, 0, 0.8, 0.6) forwards
.splat
  position: absolute
  width: calc(var(--u) * 46)
  height: calc(var(--u) * 46)
  margin: calc(var(--u) * -23)
  animation: splat 1.1s ease-in forwards
.mark
  position: absolute
  left: 0
  top: 0
  visibility: hidden
  span
    position: absolute
    left: calc(var(--u) * -5)
    bottom: calc(var(--u) * 0.6)
    width: calc(var(--u) * 10)
    height: calc(var(--u) * 10)
    animation: bob 0.5s ease-in-out infinite alternate
    &.found
      animation: found 0.45s cubic-bezier(0.2, 1.6, 0.4, 1), bob 0.5s ease-in-out 0.45s infinite alternate
.writing
  position: absolute
  inset: 0
.table
  position: absolute
  left: 50%
  bottom: 0
  translate: -50%
  width: calc(var(--u) * 124)
  height: calc(var(--u) * 42.9)
.desk
  position: absolute
  left: 50%
  bottom: calc(var(--u) * 13)
  width: calc(var(--u) * 36)
  height: calc(var(--u) * 36)
  translate: -50%
.letter
  position: absolute
  inset: 0
  &.next
    animation: next 0.14s ease-out
  &.away
    animation: stamped 0.4s ease-in forwards
    &:not(.stamp)
      animation: burnt 0.5s ease-in forwards
    &.wrong
      filter: saturate(0.3) brightness(0.6)
  .wax
    position: absolute
    inset: 30%
    animation: hit 0.1s ease-in
.locked .letter.next
  animation: no 0.5s
  filter: brightness(0.5)
.off-leave-active
  display: none
@keyframes sack
  from
    transform: scale(1.25, 0.86)
@keyframes into
  from
    transform: translate(var(--x), var(--y)) scale(1.25)
  to
    transform: translate(50vw, calc(100vh - var(--u) * 7)) scale(0.7)
@keyframes splat
  0%
    transform: scale(0.5)
  9%
    transform: scale(1.06)
  14%, 45%
    transform: none
    opacity: 1
  100%
    transform: translateY(8%) scaleY(1.12)
    opacity: 0
@keyframes bob
  to
    transform: translateY(-9%)
@keyframes found
  from
    transform: scale(2.4)
@keyframes next
  from
    transform: scale(0.8) translateY(-14%)
    opacity: 0.4
@keyframes stamped
  35%
    transform: none
    opacity: 1
  100%
    transform: translate(30%, -120%) rotate(12deg)
    opacity: 0
@keyframes burnt
  0%
    transform: none
  30%
    transform: translate(-30%, -8%) rotate(-6deg) scale(0.9)
    opacity: 1
  100%
    transform: translate(-112%, 16%) rotate(-16deg) scale(0.3)
    opacity: 0
@keyframes hit
  from
    transform: scale(2.4)
@keyframes press
  0%
    transform: translate(-150%, -30%) rotate(-8deg)
  30%
    transform: translate(-150%, 6%)
  50%
    transform: translate(-150%, 0)
  100%
    transform: none
@keyframes no
  20%, 60%
    transform: translateX(-3%)
  40%, 80%
    transform: translateX(3%)
.way
  position: absolute
  bottom: calc(var(--u) * 10 + env(safe-area-inset-bottom))
  display: grid
  justify-items: center
  padding: 0
  border: 0
  background: none
  color: #fff6e0
  font: 800 max(14px, calc(var(--u) * 2.9)) / 1 var(--text)
  white-space: nowrap
  pointer-events: auto
  cursor: pointer
  touch-action: manipulation
  &.burn
    right: calc(50% + var(--u) * 21)
  &.stamp
    left: calc(50% + var(--u) * 21)
  .tool
    width: calc(var(--u) * 24)
    height: calc(var(--u) * 24)
  &.stamp .tool
    width: calc(var(--u) * 21)
    height: calc(var(--u) * 21)
    margin-bottom: calc(var(--u) * 1.5)
    position: relative
    z-index: 2
    &.press
      animation: press 0.25s ease-out
  .name
    position: relative
    isolation: isolate
    display: flex
    align-items: center
    gap: 0.5em
    margin-top: calc(var(--u) * -1)
    padding: calc(var(--u) * 1.1) calc(var(--u) * 2.2)
    &::before
      content: ''
      position: absolute
      inset: 0
      z-index: -1
      border: calc(var(--u) * 1.3) solid transparent
      border-image: var(--plate-iron) 52 fill / calc(var(--u) * 1.8) / 0
  &:active .tool
    scale: 0.94
.keys
  position: absolute
  left: calc(var(--u) * 2 + env(safe-area-inset-left))
  bottom: calc(var(--u) * 2 + env(safe-area-inset-bottom))
  display: flex
  align-items: center
  gap: 0.5em
  padding: 0.5em 0.9em
  border: calc(var(--u) * 0.8) solid transparent
  border-image: var(--plate-iron) 52 fill / calc(var(--u) * 1.3) / 0
  font: 800 max(13px, calc(var(--u) * 2.1)) / 1 var(--text)
@keyframes brand
  from
    transform: scale(1.7)
    opacity: 0
@keyframes gone
  to
    transform: translateY(-40%) scale(0.7)
    opacity: 0
@keyframes got
  from
    transform: scale(1.9)
@keyframes press-up
  0%
    transform: translate(-75%, -125%) rotate(-8deg)
  30%
    transform: translate(-75%, -100%)
  50%
    transform: translate(-75%, -104%)
  100%
    transform: none
@media (orientation: portrait)
  .task
    left: 50%
    translate: -50%
    top: calc(var(--u) * 26)
    .words
      white-space: normal
      width: calc(var(--u) * 40)
  .count
    padding-inline: calc(var(--u) * 1.2)
    gap: calc(var(--u) * 0.4)
  .table
    bottom: calc(var(--u) * 4)
    width: calc(var(--u) * 150)
    height: calc(var(--u) * 51.9)
    &::after
      content: ''
      position: absolute
      inset: 99% 0 auto
      height: calc(var(--u) * 6)
      background: #2e1c14
  .desk
    bottom: calc(var(--u) * 41)
    width: calc(var(--u) * 42)
    height: calc(var(--u) * 42)
  .way
    bottom: calc(var(--u) * 12 + env(safe-area-inset-bottom))
    &.burn
      right: calc(50% + var(--u) * 5)
    &.stamp
      left: calc(50% + var(--u) * 6)
  .keys
    bottom: calc(var(--u) * 10 + env(safe-area-inset-bottom))
  .writing .press
    animation-name: press-up
</style>
