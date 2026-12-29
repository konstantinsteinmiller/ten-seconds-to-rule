<script setup lang="ts">
import type { Engine, Hud } from '@/game/engine'
/** The key as it is printed on this player's keyboard. */
defineProps<{ engine: Engine; hud: Hud; code: string }>()
const NAMES: Record<string, string> = { ShiftLeft: 'Shift', Space: 'Space', Enter: 'Enter', Escape: 'Esc' }
</script>

<template lang="pug">
kbd.key(v-if="!hud.touch" :data-caps="hud.caps" :class="{ wide: NAMES[code] }") {{ NAMES[code] ?? engine.input?.cap(code) ?? code.replace(/^(Key|Digit)/, '') }}
</template>

<style lang="sass" scoped>
.key
  display: inline-grid
  place-items: center
  min-width: 1.75em
  height: 1.7em
  padding: 0 0.35em
  border-radius: 0.3em
  background: #fff6e0
  box-shadow: inset 0 -0.2em 0 #c9b58c, 0 0 0 0.16em #17100f
  color: #120a08
  font: 800 1em / 1 var(--text)
</style>
