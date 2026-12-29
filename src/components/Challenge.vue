<script setup lang="ts">
import { computed } from 'vue'
import type { Hud } from '@/game/engine'
import { T } from '@/text'
import Pic from './Pic.vue'
/** Why there is a fight: the challenger's answer to the ruling, in their own words. */
const props = defineProps<{ hud: Hud }>(); const emit = defineEmits<{ said: [] }>()
const over = (e: AnimationEvent): void => { if (e.target === e.currentTarget && e.animationName.startsWith('go')) emit('said') }
const face = computed(() => ['', 'face-vance', 'face-gorgoroth', 'face-regent'][props.hud.court]!)
</script>

<template lang="pug">
.challenge(@animationend="over")
  span.face
    Pic(:name="face")
  .words
    span.who {{ T.champion[hud.court] }}
    p {{ T.answer[hud.decree ?? 'silence'] }}
    span.law {{ T.challenge }}
</template>

<style lang="sass" scoped>
.challenge
  position: relative
  display: flex
  align-items: center
  max-width: min(calc(var(--u) * 96), 96vw)
  pointer-events: none
  animation: come 0.34s cubic-bezier(0.2, 1.4, 0.4, 1) 0.25s backwards, go 0.3s ease-in 3.6s forwards
.face
  flex: none
  z-index: 1
  width: calc(var(--u) * 15)
  height: calc(var(--u) * 15)
  margin-right: calc(var(--u) * -3.4)
.words
  position: relative
  display: grid
  gap: calc(var(--u) * 0.7)
  padding: calc(var(--u) * 3.6) calc(var(--u) * 3) calc(var(--u) * 1.6) calc(var(--u) * 5)
  color: #21130e
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    border: calc(var(--u) * 1.4) solid transparent
    border-image: var(--plate-vellum-on) 52 fill / calc(var(--u) * 2) / 0
.who
  position: absolute
  left: calc(var(--u) * 4.4)
  top: calc(var(--u) * -1.6)
  padding: 0.2em 0.9em 0.3em
  border: calc(var(--u) * 0.7) solid transparent
  border-image: var(--plate-crimson) 52 fill / calc(var(--u) * 1.1) / 0
  color: #fff6e0
  font: 800 max(13px, calc(var(--u) * 2.2)) / 1 var(--text)
p
  margin: 0
  font: 750 calc(var(--u) * 4.2) / 1 var(--display)
  text-wrap: balance
.law
  font: 800 max(13px, calc(var(--u) * 2)) / 1.15 var(--text)
  color: #7a1213
@keyframes come
  from
    transform: translateY(60%) scale(0.8)
    opacity: 0
@keyframes go
  to
    transform: scale(0.9)
    opacity: 0
@media (orientation: portrait)
  .face
    width: calc(var(--u) * 14)
    height: calc(var(--u) * 14)
  p
    font-size: calc(var(--u) * 3.7)
</style>
