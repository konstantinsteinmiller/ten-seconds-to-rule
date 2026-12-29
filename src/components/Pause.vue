<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import type { Engine, Hud } from '@/game/engine'
import { T } from '@/text'
import Pic from './Pic.vue'
import Key from './Key.vue'
const props = defineProps<{ engine: Engine; hud: Hud }>()
const s = reactive({ ...props.engine.save.volumes, calm: props.engine.save.calm }); const sure = ref(false); const box = ref<HTMLElement>()
const apply = (): void => { const v = props.engine.save; v.volumes = { music: s.music, sfx: s.sfx, voice: s.voice }; v.calm = s.calm; props.engine.settings() }
const over = (): void => { if (sure.value) props.engine.restart(); else sure.value = true }
/** Tab stays inside, the arrows walk, Space and Enter press. */
const key = (e: KeyboardEvent): void => {
  const all = [...box.value!.querySelectorAll<HTMLElement>('button, input')]; const i = all.indexOf(document.activeElement as HTMLElement); const slider = (document.activeElement as HTMLInputElement | null)?.type === 'range'
  const by = e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
  if (by) { e.preventDefault(); all[(i + by + all.length) % all.length]!.focus() } else if (!slider && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) e.preventDefault()
}
onMounted(() => { addEventListener('keydown', key); void nextTick(() => box.value?.querySelector<HTMLElement>('.on')?.focus()) }); onBeforeUnmount(() => removeEventListener('keydown', key))
const HOW = [['cleave', 'KeyJ'], ['parry', 'KeyK'], ['dash', 'Space']] as const
</script>

<template lang="pug">
.shade
  .box(ref="box" role="dialog" aria-modal="true" :aria-label="T.pause")
    h2 {{ T.pause }}
    label.set(v-for="k in ['music', 'sfx', 'voice']" :key="k")
      span {{ T[k] }}
      input(type="range" min="0" max="1" step="0.05" v-model.number="s[k]" :style="{ '--v': s[k] }" @input="apply")
    label.set.tick
      span {{ T.calm }}
      input(type="checkbox" v-model="s.calm" @change="apply")
    .how
      span(v-for="h in HOW" :key="h[0]")
        i
          Pic(:name="h[0]")
        Key(:engine="engine" :hud="hud" :code="h[1]")
        | {{ T[h[0]] }}
    button.on(type="button" @click="engine.pause(false)") {{ T.goOn }}
    button.over(type="button" @click="over") {{ sure ? T.sure : T.abdicate }}
</template>

<style lang="sass" scoped>
.shade
  position: fixed
  inset: 0
  z-index: 20
  display: grid
  place-items: center
  overflow: auto
  background: rgba(14, 9, 9, 0.72)
.box
  position: relative
  display: grid
  gap: calc(var(--u) * 1.7)
  width: min(calc(var(--u) * 62), 92vw)
  margin: calc(var(--u) * 2) 0
  padding: calc(var(--u) * 3) calc(var(--u) * 4)
  color: #2a1a14
  font: 800 max(12px, calc(var(--u) * 2.4)) / 1.1 var(--text)
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.6) solid transparent
    border-image: var(--plate-vellum) 52 fill / calc(var(--u) * 2.4) / 0
h2
  margin: 0
  font: 750 calc(var(--u) * 5) / 1 var(--display)
  color: #7c1c1d
.set
  display: grid
  grid-template-columns: 1fr 1.6fr
  align-items: center
  gap: calc(var(--u) * 2)
input[type=range]
  appearance: none
  width: 100%
  height: calc(var(--u) * 3.4)
  margin: 0
  background: linear-gradient(#7c1c1d, #7c1c1d) 0 50% / calc(var(--v) * 100%) calc(var(--u) * 0.9) no-repeat, linear-gradient(#2a1a14, #2a1a14) 0 50% / 100% calc(var(--u) * 0.9) no-repeat
  cursor: pointer
  &::-webkit-slider-thumb
    appearance: none
    width: calc(var(--u) * 2.6)
    height: calc(var(--u) * 2.6)
    background: #e8ad3a
    box-shadow: 0 0 0 calc(var(--u) * 0.35) #2a1a14
    rotate: 45deg
  &::-moz-range-thumb
    width: calc(var(--u) * 2.6)
    height: calc(var(--u) * 2.6)
    border: 0
    border-radius: 0
    background: #e8ad3a
    box-shadow: 0 0 0 calc(var(--u) * 0.35) #2a1a14
input[type=checkbox]
  appearance: none
  width: calc(var(--u) * 3.6)
  height: calc(var(--u) * 3.6)
  margin: 0
  background: #f6ead0
  box-shadow: inset 0 0 0 calc(var(--u) * 0.4) #2a1a14
  cursor: pointer
  &:checked
    background: #7c1c1d
    box-shadow: inset 0 0 0 calc(var(--u) * 0.4) #2a1a14, inset 0 0 0 calc(var(--u) * 0.9) #f6ead0
.how
  display: flex
  flex-wrap: wrap
  gap: calc(var(--u) * 1) calc(var(--u) * 2.4)
  span
    display: flex
    align-items: center
    gap: 0.45em
  i
    width: 1.7em
    height: 1.7em
button
  position: relative
  padding: calc(var(--u) * 1.6)
  border: 0
  background: none
  color: #fff3d6
  font: 800 max(12px, calc(var(--u) * 2.5)) / 1 var(--text)
  cursor: pointer
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.2) solid transparent
    border-image: var(--plate-cobalt) 52 fill / calc(var(--u) * 1.7) / 0
.over
  color: #7c1c1d
  &::before
    border-image-source: none
</style>
