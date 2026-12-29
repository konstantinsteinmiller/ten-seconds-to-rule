<script lang="ts">
import type { IconName } from './icons'
/** Painted picture for each name, and the drawn sign that stands in where there is none yet. */
const PAINTED: Record<string, [string, IconName]> = {
  health: ['icon-heart', 'health'], crown: ['icon-crown', 'crown'], tyranny: ['icon-tyranny', 'tyranny'], cleave: ['icon-cleave', 'cleave'], parry: ['icon-parry', 'parry'], dash: ['icon-dash', 'dash'], clutch: ['icon-hourglass', 'clutch'], coin: ['icon-coin', 'crown'], tomato: ['icon-tomato', 'health'], wax: ['seal', 'seal'], mercy: ['sign-mercy', 'mercy'], move: ['sign-move', 'move'], pause: ['sign-pause', 'pause'], lock: ['sign-lock', 'lock'], chain: ['sign-chain', 'chain'], dagger: ['icon-dagger', 'cleave'], skull: ['icon-skull', 'tyranny'],
  seal: ['relic-seal', 'seal'], flask: ['relic-flask', 'flask'], spurs: ['relic-spurs', 'spurs'], horn: ['relic-horn', 'horn'], whetstone: ['relic-whetstone', 'whetstone'], phial: ['relic-phial', 'phial'],
}
</script>

<script setup lang="ts">
import { computed } from 'vue'
import { has, ui } from '@/plates'
import Icon from './Icon.vue'
const props = defineProps<{ name: string }>()
const src = computed(() => { const n = PAINTED[props.name]?.[0] ?? props.name; return has(n) ? ui(n) : '' })
const sign = computed((): IconName => PAINTED[props.name]?.[1] ?? 'crown')
</script>

<template lang="pug">
img.painted(v-if="src" :src="src" alt="" draggable="false")
Icon(v-else :name="sign")
</template>

<style lang="sass" scoped>
.painted
  display: block
  width: 100%
  height: 100%
  object-fit: contain
  pointer-events: none
</style>
