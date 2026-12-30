<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Engine, Hud, Lesson } from '@/game/engine'
import type { Verb } from '@/game/input'
import type { ThrustGrade } from '@/game/sim/joust'
import { MOVES } from '@/game/sim/data'
import { Reign } from '@/game/sim/reign'
import { has, ui } from '@/plates'
import { T } from '@/text'
import Pic from './Pic.vue'
import Key from './Key.vue'
const props = defineProps<{ engine: Engine; hud: Hud }>()
interface Act { id: Verb; code: string; mouse?: 'L' | 'R'; pic: string; word: string; lesson: Lesson }
/** Three verbs on foot, the same three buttons on horseback: spur, shield, lean away. */
const verbs = computed((): Act[] => { const r = props.hud.lists; return [{ id: 'cleave', code: 'KeyJ', mouse: 'L', pic: r ? 'spurs' : 'cleave', word: r ? T.spur : T.cleave, lesson: r ? 'spur' : 'cleave' }, { id: 'parry', code: 'KeyK', mouse: 'R', pic: 'parry', word: r ? T.shield : T.parry, lesson: r ? 'shield' : 'parry' }, { id: 'dash', code: 'Space', pic: r ? 'icon-lean' : 'dash', word: r ? T.lean : T.dash, lesson: r ? 'lean' : 'dash' }] })
const ring = ref<HTMLElement>(); const root = ref<HTMLElement>(); const base = ref({ x: 0, y: 0 }); const nub = ref<HTMLElement>(); const held = ref(false)
/** How the last blow went, until the next charge. */
const told = computed((): ThrustGrade | undefined => (props.hud.lists && props.hud.thrusts.length > props.hud.pass ? props.hud.thrusts.at(-1) : undefined))
/** The blow that threw him, not one after it. */
const off = computed((): boolean => !!told.value && props.hud.thrown && fell.value === props.hud.thrusts.length); const fell = ref(0); watch(() => props.hud.thrown, t => { fell.value = t ? props.hud.thrusts.length : 0 }, { flush: 'sync' })
/** What the joust is about stays on the screen until a clean hit has worked a few times, or he is thrown. */
const coached = computed((): boolean => props.hud.pass >= 0 && !props.hud.thrown && (!props.engine.known('aim') || (!!props.hud.spear && !props.engine.known(props.hud.spear))))
let finger = -1; let was = { x: 0, y: 0 }; let cLast = -1
const draw = (e: Engine): void => {
  const c = e.reign.duel; if (!c || !root.value) return
  const g = e.gathered(); const w = ring.value; if (w) { w.classList.toggle('on', !!g); root.value.classList.toggle('gathering', !!g); if (g) { w.style.transform = `translate(${(g.x * 100).toFixed(2)}vw, ${(g.y * 100).toFixed(2)}vh)`; w.style.setProperty('--k', `${100 - g.k * 100}`); w.dataset.level = g.k >= 1 ? 'full' : g.k >= MOVES.heavy.strong ? 'strong' : 'some' } }
  const k = Math.round((c.ruler.cool / c.dashCool) * 100); if (k !== cLast) { cLast = k; root.value!.style.setProperty('--cool', `${k}%`) }
}
onMounted(() => { props.engine.frame.add(draw) }); onBeforeUnmount(() => { props.engine.frame.delete(draw); if (props.engine.input) props.engine.input.stick.x = props.engine.input.stick.z = 0 })
/** A finger on the attack: a tap cuts, holding it gathers the heavy blow. */
const attack = (e: PointerEvent, id: Verb): void => { props.engine.input.press(id); if (id !== 'cleave') return; props.engine.input.holding = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) }
const release = (id: Verb): void => { if (id === 'cleave') props.engine.input.holding = false }
onBeforeUnmount(() => { if (props.engine.input) props.engine.input.holding = false })
const R = 46
const grab = (e: PointerEvent): void => { if (e.pointerType === 'mouse' || finger >= 0) return; finger = e.pointerId; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); base.value = { x: e.clientX - b.left, y: e.clientY - b.top }; held.value = true; from = { x: e.clientX, y: e.clientY }; was = { ...from } }
let from = { x: 0, y: 0 }
const move = (e: PointerEvent): void => { if (e.pointerId !== finger) return; if (props.hud.lists) { props.engine.drag(e.clientX - was.x, e.clientY - was.y); was = { x: e.clientX, y: e.clientY }; return } let x = (e.clientX - from.x) / R; let y = (e.clientY - from.y) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } props.engine.input.stick.x = x; props.engine.input.stick.z = y; if (nub.value) nub.value.style.transform = `translate(${x * R}px, ${y * R}px)` }
const drop = (e: PointerEvent): void => { if (e.pointerId !== finger) return; finger = -1; held.value = false; props.engine.input.stick.x = props.engine.input.stick.z = 0; if (nub.value) nub.value.style.transform = '' }
</script>

<template lang="pug">
.clash(ref="root" :class="{ touch: hud.touch }")
  p.aim(v-if="!hud.lists && !engine.known('cleave')") {{ T.aim }}
  p.aim.tip(v-if="!hud.lists && (hud.hint === 'heavy' || hud.hint === 'dance')" :key="hud.hint") {{ hud.hint === 'heavy' ? T.holdOn : T.dances }}
  .gather(v-if="!hud.lists" ref="ring" aria-hidden="true")
    svg(viewBox="0 0 100 100")
      circle.bed(cx="50" cy="50" r="36")
      circle.track(cx="50" cy="50" r="36")
      circle.fill(cx="50" cy="50" r="36" pathLength="100")
      path.cuts(d="M50 6V22M81.100 18.900L69.800 30.200M94 50H78M81.100 81.100L69.800 69.800M50 94V78M18.900 81.100L30.200 69.800M6 50H22M18.900 18.900L30.200 30.200")
      path.tips(d="M50 12L42 0H58ZM88 50L100 42V58ZM50 88L58 100H42ZM12 50L0 58V42Z")
  p.aim.low(v-if="hud.lists && coached && !told" :class="[hud.spear && !engine.known(hud.spear) ? hud.spear : 'goal']" :key="`${hud.pass}${hud.spear && !engine.known(hud.spear) ? hud.spear : ''}`")
    template(v-if="hud.spear && !engine.known(hud.spear)") {{ hud.spear === 'shield' ? T.shieldNow : T.leanNow }}
    template(v-else)
      b {{ T.knock }}
      span {{ T.aimLance }}
  Transition(name="told")
    p.told(v-if="told" :key="hud.thrusts.length" :class="told")
      b {{ off ? T.thrown : T.thrust[told] }}
      span(v-if="off || !hud.thrown") {{ off ? T.thrownLine : T.rest(hud.rest, 3 - hud.thrusts.length) }}
  .passes(v-if="hud.lists")
    i(v-for="n in 3" :key="n" :class="[hud.thrusts[n - 1] ?? '', { on: hud.pass === n - 1 && !hud.thrusts[n - 1] }]")
      Pic(name="icon-lance")
  .steer(v-if="hud.lists && hud.touch && hud.hint === 'aim'")
    Pic(name="push-hand")
  .pad(v-if="hud.touch" :class="{ wide: hud.lists }" @pointerdown="grab" @pointermove="move" @pointerup="drop" @pointercancel="drop")
    .stick(v-if="!hud.lists" :class="{ held, hint: hud.hint === 'move' }" :style="held ? { left: base.x + 'px', top: base.y + 'px' } : {}")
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
    button.act(v-for="v in verbs" :key="v.id" type="button" :class="[v.id, { hint: hud.hint === v.lesson }]" :aria-label="v.word" @pointerdown.prevent="attack($event, v.id)" @pointerup="release(v.id)" @pointercancel="release(v.id)")
      span.disc(:key="`${v.lesson}${hud.flash[v.lesson] ?? 0}`" :class="{ ok: hud.flash[v.lesson] }")
        span.pic
          Pic(:name="v.pic")
        span.goad(v-if="hud.lists && v.id === 'cleave'")
          i(v-for="n in 3" :key="n" :class="{ on: hud.spurs >= n }")
        span.cool(v-if="v.id === 'dash'" :key="hud.refused.dash" :class="{ no: hud.refused.dash }")
      span.label(v-if="!hud.touch")
        Key.cap(:engine="engine" :hud="hud" :code="v.code")
        svg.mouse(v-if="v.mouse" viewBox="0 0 20 28" aria-hidden="true")
          rect(x="1.5" y="1.5" width="17" height="25" rx="8.5" fill="#f4ead4" stroke="#17100f" stroke-width="2.4")
          path(:d="v.mouse === 'L' ? 'M10 2.7H9.6A7 7 0 0 0 2.700 10v2H10z' : 'M10 2.700h.4A7 7 0 0 1 17.300 10v2H10z'" fill="#c2342f")
          path(d="M10 2v10M2 12h16" stroke="#17100f" stroke-width="1.6")
        span.word {{ v.word }}
    button.act.dance(v-if="!hud.lists" type="button" :class="{ ready: hud.glow >= 5, on: hud.dancing, hint: hud.hint === 'dance' }" :aria-label="T.dance" @pointerdown.prevent="engine.dance()")
      span.disc(:key="`d${hud.flash.dance ?? 0}`")
        span.pic
          Pic(name="icon-dance")
        span.cool(:key="hud.refused.dance" :class="{ no: hud.refused.dance }")
      span.dots(aria-hidden="true")
        i(v-for="n in 5" :key="n" :class="{ on: hud.glow >= n }")
      span.label(v-if="!hud.touch")
        Key.cap(:engine="engine" :hud="hud" code="KeyE")
        span.word {{ T.dance }}
    .act.move(v-if="!hud.touch && !engine.known(hud.lists ? 'aim' : 'move')" :class="{ hint: hud.hint === 'move' || hud.hint === 'aim' }")
      span.keys
        Key(:engine="engine" :hud="hud" code="KeyW")
        Key(:engine="engine" :hud="hud" code="KeyA")
        Key(:engine="engine" :hud="hud" code="KeyS")
        Key(:engine="engine" :hud="hud" code="KeyD")
      span.label
        span.word {{ hud.lists ? T.steer : T.move }}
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
.low
  top: 58%
  white-space: normal
  text-align: center
  border-image-source: var(--plate-cobalt)
  animation-duration: 12s
  b, span
    display: block
  b
    font: 750 1.55em / 1.05 var(--display)
    color: #ffe08a
  span
    margin-top: 0.15em
  &.shield, &.lean
    font: 750 calc(var(--u) * 5) / 1 var(--display)
    animation: warn 0.5s cubic-bezier(0.2, 1.6, 0.4, 1) both
  &.lean
    border-image-source: var(--plate-crimson)
@keyframes warn
  0%
    transform: scale(1.7)
    opacity: 0
.told
  position: absolute
  left: 50%
  top: 60%
  translate: -50%
  margin: 0
  padding: 0.3em 1.1em 0.4em
  border: calc(var(--u) * 1) solid transparent
  border-image: var(--plate-crimson) 52 fill / calc(var(--u) * 1.6) / 0
  color: #ffe08a
  font: 750 calc(var(--u) * 5) / 1 var(--display)
  white-space: nowrap
  text-align: center
  b, span
    display: block
  b
    font-weight: 750
  span
    margin-top: 0.3em
    color: #fff6e0
    font: 800 max(13px, calc(var(--u) * 2.5)) / 1.1 var(--text)
  &.glance, &.miss
    border-image-source: var(--plate-iron)
    color: #ffb3a0
.told-enter-active
  transition: transform 0.22s cubic-bezier(0.2, 1.6, 0.4, 1), opacity 0.1s
.told-leave-active
  transition: opacity 0.12s
.told-enter-from
  transform: scale(1.7)
  opacity: 0
.told-leave-to
  opacity: 0
.passes
  position: absolute
  left: calc(var(--u) * 2.5 + env(safe-area-inset-left))
  bottom: calc(var(--u) * 2.5 + env(safe-area-inset-bottom))
  display: flex
  gap: calc(var(--u) * 0.8)
  i
    display: grid
    place-items: center
    width: calc(var(--u) * 6)
    height: calc(var(--u) * 6)
    background: #2b1f1b
    border-radius: calc(var(--u) * 0.9)
    box-shadow: inset 0 0 0 calc(var(--u) * 0.28) #7a5a30, 0 0 0 calc(var(--u) * 0.34) #17100f
    padding: calc(var(--u) * 0.6)
    > *
      opacity: 0.4
    &.on
      box-shadow: inset 0 0 0 calc(var(--u) * 0.4) #ffd15a, 0 0 0 calc(var(--u) * 0.34) #17100f
      > *
        opacity: 1
    &.perfect, &.good
      background: #3f7d33
      > *
        opacity: 1
    &.glance, &.miss
      background: #6b2622
.goad
  position: absolute
  left: 0
  right: 0
  bottom: 7%
  display: flex
  justify-content: center
  gap: 5%
  i
    width: 15%
    aspect-ratio: 1
    border-radius: 50%
    background: #17100f
    box-shadow: 0 0 0 2px #17100f, inset 0 0 0 2px #a67a3a
    &.on
      background: #ffd15a
.steer
  position: absolute
  left: 30%
  top: 66%
  width: 96px
  height: 87px
  animation: steer 1.6s ease-in-out infinite
@keyframes steer
  0%, 100%
    transform: translate(-46px, 26px) scaleX(-1)
  50%
    transform: translate(42px, -34px) scaleX(-1)
.pad
  position: absolute
  inset: 30% 45% 0 0
  &.wide
    inset: 18% 0 0 0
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
.cleave.hint .disc::before
  content: ''
  position: absolute
  inset: 0
.dance
  .disc
    background: #33224f
    border-radius: 50%
    transition: filter 0.2s
  .cool
    background: rgba(12, 8, 8, 0.6)
  &.ready
    .disc
      background: #5a35a8
      box-shadow: inset 0 0 0 calc(var(--u) * 0.36) #ffd15a, 0 0 0 calc(var(--u) * 0.38) #17100f, 0 0 0 calc(var(--u) * 0.8) #ffd15a
      animation: call 0.7s ease-in-out infinite
    .cool:not(.no)
      background: none
  &.on .disc
    background: #8a63e8
// Five golden glows: one for every hit in a row, all gone with the first wound.
.dots
  display: flex
  justify-content: center
  gap: 4px
  padding: 3px 5px
  background: #17100f
  border-radius: 9px
  i
    width: 9px
    height: 9px
    border-radius: 50%
    background: #4a3a26
    box-shadow: inset 0 0 0 1.5px #7d6337
    &.on
      background: radial-gradient(circle at 42% 38%, #fffbe0 0 22%, #ffd84a 48%, #ffae1c 100%)
      box-shadow: 0 0 0 1.5px #ffe89a, 0 0 7px 2px rgba(255, 196, 46, 0.85)
      animation: lit 0.34s cubic-bezier(0.2, 1.8, 0.4, 1)
@keyframes lit
  0%
    transform: scale(2.4)
.gathering .aim
  visibility: hidden
.gather
  position: absolute
  left: 0
  top: 0
  width: 0
  height: 0
  visibility: hidden
  &.on
    visibility: visible
  svg
    position: absolute
    left: -33px
    top: -33px
    width: 66px
    height: 66px
    overflow: visible
  circle, path
    fill: none
  .bed
    stroke: #17100f
    stroke-width: 17px
  .track
    stroke: #5b4630
    stroke-width: 9px
  .fill
    stroke: #fff0b0
    stroke-width: 9px
    stroke-dasharray: 100
    stroke-dashoffset: var(--k, 100)
    transform: rotate(-90deg)
    transform-origin: 50px 50px
  .cuts
    stroke: #17100f
    stroke-width: 3px
  .tips
    fill: #ffd15a
    stroke: #17100f
    stroke-width: 3px
    opacity: 0
    transform: scale(1.7)
    transform-origin: 50px 50px
  &[data-level='strong'] .fill
    stroke: #ff9a2e
  &[data-level='full']
    .fill
      stroke: #ffd15a
    .tips
      opacity: 1
      transform: none
      transition: transform 0.16s cubic-bezier(0.2, 1.8, 0.4, 1), opacity 0.05s
    svg
      animation: call 0.4s ease-in-out infinite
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
  .dance
    right: 106px
    bottom: 82px
    gap: 5px
    .disc
      width: 68px
      height: 68px
  .relic
    right: 188px
    bottom: 4px
    .disc
      width: 54px
      height: 54px
    & + .relic
      right: 188px
      bottom: 72px
@media (orientation: portrait)
  .aim.low
    top: 60%
  .steer
    top: 72%
  .aim:not(.low)
    top: calc(var(--u) * 28)
  .aim
    white-space: normal
    width: 88vw
    text-align: center
</style>
