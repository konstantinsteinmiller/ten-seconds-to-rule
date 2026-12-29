<script setup lang="ts">
import { ICONS, type IconName } from './icons'
defineProps<{ name: IconName }>()
</script>

<template lang="pug">
svg.icon(viewBox="-1 -1 34 34" aria-hidden="true")
  path.ink(v-for="(p, i) in ICONS[name]" :key="'i' + i" :d="p[1]")
  path(v-for="(p, i) in ICONS[name]" :key="i" :class="p[0]" :d="p[1]")
</template>

<style lang="sass" scoped>
.icon
  display: block
  width: 100%
  height: 100%
  .ink
    fill: #17100f
    stroke: #17100f
    stroke-width: 3
    stroke-linejoin: round
  .b
    fill: #a3a2ac
  .l
    fill: #efe6d2
  .d
    fill: #4d3d3a
  .g
    fill: #e8ad3a
  .r
    fill: #c2342f
</style>
