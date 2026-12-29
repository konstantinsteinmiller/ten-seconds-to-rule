<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { Engine, Hud } from '@/game/engine'
import type { Verb } from '@/game/input'
import { Reign } from '@/game/sim/reign'
import { has, ui } from '@/plates'
import { T } from '@/text'
import Pic from './Pic.vue'
import Key from './Key.vue'
const props = defineProps<{ engine: Engine; hud: Hud }>()
const VERBS: { id: Verb; code: string; mouse?: 'L' | 'R' }[] = [{ id: 'cleave', code: 'KeyJ', mouse: 'L' }, { id: 'parry', code: 'KeyK', mouse: 'R' }, { id: 'dash', code: 'Space' }]
const root = ref<HTMLElement>(); const base = ref({ x: 0, y: 0 }); const nub = ref<HTMLElement>(); const held = ref(false)
let finger = -1; let cLast = -1
const draw = (e: Engine): void => {
  const c = e.reign.clash; if (!c || !root.value) return
  const k = Math.round((c.ruler.cool / c.dashCool) * 100); if (k !== cLast) { cLast = k; root.value!.style.setProperty('--cool', `${k}%`) }
}
onMounted(() => { props.engine.frame.add(draw) }); onBeforeUnmount(() => { props.engine.frame.delete(draw); if (props.engine.input) props.engine.input.stick.x = props.engine.input.stick.z = 0 })
const R = 46
const grab = (e: PointerEvent): void => { if (e.pointerType === 'mouse' || finger >= 0) return; finger = e.pointerId; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); base.value = { x: e.clientX - b.left, y: e.clientY - b.top }; held.value = true; from = { x: e.clientX, y: e.clientY } }
let from = { x: 0, y: 0 }
const move = (e: PointerEvent): void => { if (e.pointerId !== finger) return; let x = (e.clientX - from.x) / R; let y = (e.clientY - from.y) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } props.engine.input.stick.x = x; props.engine.input.stick.z = y; if (nub.value) nub.value.style.transform = `translate(${x * R}px, ${y * R}px)` }
const drop = (e: PointerEvent): void => { if (e.pointerId !== finger) return; finger = -1; held.value = false; props.engine.input.stick.x = props.engine.input.stick.z = 0; if (nub.value) nub.value.style.transform = '' }
</script>

<template lang="pug">
.clash(ref="root" :class="{ touch: hud.touch }")
  p.aim(v-if="!engine.known('cleave')") {{ T.aim }}
  .pad(v-if="hud.touch" @pointerdown="grab" @pointermove="move" @pointerup="drop" @pointercancel="drop")
    .stick(:class="{ held, hint: hud.hint === 'move' }" :style="held ? { left: base.x + 'px', top: base.y + 'px' } : {}")
      img.base(v-if="has('stick-base')" :src="ui('stick-base')" alt="" draggable="false")
      span.arrows
        Pic(name="move")
      .nub(ref="nub" :class="{ painted: has('stick-knob') }")
        img(v-if="has('stick-knob')" :src="ui('stick-knob')" alt="" draggable="false")
  .acts
    button.act.relic(v-for="(id, i) in hud.slotted.filter(r => Reign.active(r))" :key="id" type="button" :class="{ spent: hud.used[hud.slotted.indexOf(id)] }" :aria-label="T.relic[id][0]" @pointerdown.prevent="engine.number(hud.slotted.indexOf(id))")
      span.disc
        span.pic
          Pic(:name="id")
      Key.cap(:engine="engine" :hud="hud" :code="`Digit${hud.slotted.indexOf(id) + 1}`")
    button.act(v-for="v in VERBS" :key="v.id" type="button" :class="[v.id, { hint: hud.hint === v.id }]" :aria-label="T[v.id]" @pointerdown.prevent="engine.input.press(v.id)")
      span.disc(:key="`${v.id}${hud.flash[v.id] ?? 0}`" :class="{ ok: hud.flash[v.id] }")
        span.pic
          Pic(:name="v.id")
        span.cool(v-if="v.id === 'dash'" :key="hud.refused.dash" :class="{ no: hud.refused.dash }")
      span.label(v-if="!hud.touch")
        Key.cap(:engine="engine" :hud="hud" :code="v.code")
        svg.mouse(v-if="v.mouse" viewBox="0 0 20 28" aria-hidden="true")
          rect(x="1.5" y="1.5" width="17" height="25" rx="8.5" fill="#f4ead4" stroke="#17100f" stroke-width="2.4")
          path(:d="v.mouse === 'L' ? 'M10 2.7H9.6A7 7 0 0 0 2.700 10v2H10z' : 'M10 2.700h.4A7 7 0 0 1 17.300 10v2H10z'" fill="#c2342f")
          path(d="M10 2v10M2 12h16" stroke="#17100f" stroke-width="1.6")
        span.word {{ T[v.id] }}
    .act.move(v-if="!hud.touch && !engine.known('move')" :class="{ hint: hud.hint === 'move' }")
      span.keys
        Key(:engine="engine" :hud="hud" code="KeyW")
        Key(:engine="engine" :hud="hud" code="KeyA")
        Key(:engine="engine" :hud="hud" code="KeyS")
        Key(:engine="engine" :hud="hud" code="KeyD")
      span.label
        span.word {{ T.move }}
</template>

<style lang="sass" scoped>
.clash
  position: absolute
  inset: 0
  pointer-events: none
.aim
  position: absolute
  left: 50%
  top: calc(var(--u) * 24)
  translate: -50%
  margin: 0
  padding: 0.4em 1em 0.5em
  border: calc(var(--u) * 1) solid transparent
  border-image: var(--plate-crimson) 52 fill / calc(var(--u) * 1.5) / 0
  color: #fff6e0
  font: 800 max(13px, calc(var(--u) * 2.7)) / 1.1 var(--text)
  white-space: nowrap
  animation: aim 3.4s ease-out forwards
@keyframes aim
  0%
    transform: scale(1.6)
    opacity: 0
  8%, 88%
    transform: none
    opacity: 1
  100%
    opacity: 0
.pad
  position: absolute
  inset: 30% 45% 0 0
  pointer-events: auto
  touch-action: none
.stick
  position: absolute
  left: calc(var(--u) * 15 + env(safe-area-inset-left))
  top: calc(100% - var(--u) * 15)
  translate: -50% -50%
  width: 108px
  height: 108px
  border-radius: 50%
  background: rgba(23, 16, 15, 0.5)
  box-shadow: inset 0 0 0 3px #a67a3a, 0 0 0 3px #17100f
  opacity: 0.8
  .base, .nub img
    position: absolute
    inset: 0
    width: 100%
    height: 100%
  .painted
    background: none !important
    box-shadow: none !important
  .arrows
    position: absolute
    inset: 20%
    opacity: 0.55
  .nub
    position: absolute
    inset: 28%
    border-radius: 50%
    background: #e8ad3a
    box-shadow: inset 0 -5px 0 #a86f1c, 0 0 0 3px #17100f
  &.held
    opacity: 1
  &.hint
    animation: call 1.1s ease-in-out infinite
.acts
  position: absolute
  left: 50%
  bottom: calc(var(--u) * 1.6 + env(safe-area-inset-bottom))
  translate: -50%
  display: flex
  align-items: flex-end
  gap: calc(var(--u) * 2.4)
.act
  position: relative
  display: grid
  justify-items: center
  gap: calc(var(--u) * 0.8)
  padding: 0
  border: 0
  background: none
  color: #fbeed3
  pointer-events: auto
  touch-action: none
  cursor: pointer
.disc
  position: relative
  display: grid
  place-items: center
  width: calc(var(--u) * 7.4)
  height: calc(var(--u) * 7.4)
  background: #2b1f1b
  box-shadow: inset 0 0 0 calc(var(--u) * 0.32) #a67a3a, 0 0 0 calc(var(--u) * 0.38) #17100f
  overflow: hidden
  .pic
    width: 70%
    height: 70%
.cleave .disc
  background: #6d1f1d
  clip-path: none
  border-radius: calc(var(--u) * 1.2)
.parry .disc
  background: #274a68
  border-radius: calc(var(--u) * 1.2) calc(var(--u) * 1.2) 50% 50%
.dash .disc
  background: #4b3a52
  border-radius: 50%
.relic .disc
  width: calc(var(--u) * 6)
  height: calc(var(--u) * 6)
  border-radius: calc(var(--u) * 0.8)
.spent
  opacity: 0.35
.cool
  position: absolute
  inset: 0
  background: conic-gradient(rgba(12, 8, 8, 0.78) var(--cool, 0%), transparent 0)
  &.no
    animation: refuse 0.28s
.label
  display: flex
  align-items: center
  gap: 0.45em
  padding: 0.35em 0.6em
  background: #17100f
  font: 800 max(12px, calc(var(--u) * 1.8)) / 1 var(--text)
.mouse
  width: 1.15em
  height: 1.6em
.relic .cap
  position: absolute
  top: calc(var(--u) * -0.8)
  left: calc(var(--u) * -0.8)
  font-size: max(12px, calc(var(--u) * 1.6))
.keys
  display: grid
  grid-template: "w w w" "a s d"
  gap: 0.35em
  padding: 0.5em
  background: #17100f
  font-size: max(12px, calc(var(--u) * 1.8))
  > :first-child
    grid-area: w
    justify-self: center
.hint .disc, .hint .keys, .stick.hint
  outline: calc(var(--u) * 0.5) solid #ffd15a
  outline-offset: calc(var(--u) * 0.3)
  animation: call 0.8s ease-in-out infinite
.disc.ok
  animation: ok 0.42s ease-out
  &::after
    content: ''
    position: absolute
    inset: 0
    background: #52b544
    opacity: 0
    animation: flash 0.42s ease-out
@keyframes call
  50%
    transform: scale(1.14)
@keyframes ok
  0%
    transform: scale(1.12)
@keyframes flash
  0%, 30%
    opacity: 0.75
@keyframes refuse
  0%, 60%
    background: rgba(190, 40, 34, 0.75)
    transform: translateX(-7%)
  30%, 90%
    transform: translateX(7%)
@keyframes shatter
  0%
    transform: scale(1.14) rotate(-1.5deg)
.touch
  .acts
    left: auto
    right: calc(var(--u) * 2.5 + env(safe-area-inset-right))
    bottom: calc(var(--u) * 2.5 + env(safe-area-inset-bottom))
    translate: 0 0
    display: block
    width: 190px
    height: 176px
  .act
    position: absolute
  .disc
    width: 72px
    height: 72px
  .cleave
    right: 0
    bottom: 4px
    .disc
      width: 88px
      height: 88px
  .parry
    right: 100px
    bottom: 0
  .dash
    right: 14px
    bottom: 104px
  .relic
    right: 104px
    bottom: 88px
    .disc
      width: 54px
      height: 54px
    & + .relic
      right: 168px
      bottom: 78px
@media (orientation: portrait)
  .aim
    top: calc(var(--u) * 28)
    white-space: normal
    width: 88vw
    text-align: center
</style>
