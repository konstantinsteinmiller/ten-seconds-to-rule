<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import Clash from '@/components/Clash.vue'
import Blades from '@/components/Blades.vue'
import Challenge from '@/components/Challenge.vue'
import Decrees from '@/components/Decrees.vue'
import Key from '@/components/Key.vue'
import Pic from '@/components/Pic.vue'
import Pause from '@/components/Pause.vue'
import Rings from '@/components/Rings.vue'
import Satchel from '@/components/Satchel.vue'
import SentenceBar from '@/components/Sentence.vue'
import Tally from '@/components/Tally.vue'
import Verdict from '@/components/Verdict.vue'
import Trial from '@/components/Trial.vue'
import { LINES } from '@/game/audio/lines'
import { createHud, Engine, type Hud } from '@/game/engine'
import { has, ui } from '@/plates'
import { T } from '@/text'

const engine = new Engine(); const hud = engine.hud; const canvas = ref<HTMLCanvasElement>()
if (import.meta.env.DEV || import.meta.env.MODE === 'qa') (window as unknown as { __game: Engine }).__game = engine
const sample: Hud = { ...createHud(), slotted: ['horn', 'phial'], vault: [{ id: 'seal', chained: true }, { id: 'spurs', chained: false }], hint: 'parry', picked: 1, flash: { dash: 1 }, trial: 'petitions', goal: 10, letters: ['true'], outcome: 'flawless', phase: 'P2_CLASH', hp: 60, tyranny: 1, sigil: 'open', beats: ['perfect', 'miss', null], sentence: { won: true, botched: false, mercy: true, ending: 'TRUE_SOVEREIGN' }, waiting: 'end' }
// The challenger answers the ruling first; the Herald's words have the same place and wait.
const answered = ref(false); watch(() => hud.phase, () => { answered.value = false })
const answering = computed(() => hud.phase === 'P1_SATCHEL' && !answered.value)
const words = computed(() => (hud.line ? LINES[hud.line].text : ''))
// The page's own loader stands until the hall is drawn; it only gets its numbers from here.
const bar = document.getElementById('bar'); const loader = document.getElementById('loader')
watch(() => hud.progress, p => { if (bar) { bar.style.animation = 'none'; bar.style.transform = `translateX(${(Math.max(0.03, p) - 1) * 100}%)` } })
watch(() => hud.state, s => { if (s === 'title' && loader) { loader.classList.add('gone'); setTimeout(() => loader.remove(), 500) } if (s === 'failed' && loader) { loader.querySelector('.track')?.remove(); loader.querySelector('p')!.textContent = hud.reason === 'gl' ? T.noGl : T.failed } })
let last = 0; let still = 0
const stall = setInterval(() => { if (hud.state !== 'loading') { clearInterval(stall); return } still = hud.progress === last ? still + 1 : 0; last = hud.progress; if (still === 8 && loader) loader.querySelector('p')!.textContent = T.stuck }, 1000)
onMounted(() => { { const c = canvas.value!; const d = Math.min(devicePixelRatio, 3); c.width = Math.round(innerWidth * d); c.height = Math.round(innerHeight * d) } requestAnimationFrame(() => requestAnimationFrame(() => void engine.boot(canvas.value!))) })
</script>

<template lang="pug">
.game(:class="{ touch: hud.touch }")
  //- Painted once, unseen, behind the loader: the first clash then has nothing new to draw.
  .warming(v-if="hud.painting" aria-hidden="true")
    .top
      Blades(:engine="engine" :hud="sample")
    .stage
      Clash(:engine="engine" :hud="sample")
      Clash(:engine="engine" :hud="{ ...sample, glow: 5, hint: 'dance' }")
      Verdict(:engine="engine" :hud="sample")
      Challenge(:hud="sample")
      Trial(:engine="engine" :hud="sample")
      Clash(:engine="engine" :hud="{ ...sample, lists: true, thrusts: ['good'] }")
      Rings(:engine="engine" :hud="{ ...sample, phase: 'P5_CORONATION', calls: ['good', 'miss', null], waiting: null }")
    .foot
      Decrees(:engine="engine" :hud="sample")
      Satchel(:engine="engine" :hud="sample")
      SentenceBar(:engine="engine" :hud="sample")
      Tally(:engine="engine" :hud="sample")
    .lid
      .iron
        span.i
          Pic(name="lock")
        b {{ T.locked }}
  canvas.hall(ref="canvas")
  template(v-if="hud.state === 'play' || hud.state === 'title'")
    Transition(name="bars")
      .bars(v-if="hud.phase === 'P3_VERDICT' || hud.phase === 'P4_FINISHER'")
    .top(v-if="hud.state === 'play'")
      Blades(:engine="engine" :hud="hud")
      .right
        button.pause(type="button" :aria-label="T.pause" @click="engine.pause(true)")
          span
            Pic(name="pause")
    .stage(v-if="hud.state === 'play'")
      Trial(v-if="hud.phase === 'TRIAL'" :engine="engine" :hud="hud")
      Clash(v-if="hud.phase === 'P2_CLASH'" :engine="engine" :hud="hud")
      Verdict(v-if="hud.phase === 'P3_VERDICT'" :engine="engine" :hud="hud")
      Rings(v-if="hud.phase === 'OATH' || (hud.phase === 'P5_CORONATION' && !hud.waiting)" :key="hud.phase" :engine="engine" :hud="hud")
    .foot(v-if="hud.state === 'play'" :class="[hud.phase, { afoot: hud.phase === 'P2_CLASH' && !hud.lists }]")
      Challenge(v-if="answering" :hud="hud" @said="answered = true")
      Transition(name="say")
        .say(v-if="words && !answering && hud.trial !== 'petitions'" :key="words")
          span.face
            Pic(name="face-herald")
          p
            b {{ T.herald }}
            | {{ words }}
      button.skip(v-if="hud.phase === 'OATH'" type="button" @click="engine.skipTale()")
        Key(:engine="engine" :hud="hud" code="ShiftLeft")
        | {{ T.skip }}
      Decrees(v-if="hud.phase === 'P0_DECREE'" :key="`d${hud.court}`" :engine="engine" :hud="hud")
      Satchel(v-if="hud.phase === 'P1_SATCHEL'" :engine="engine" :hud="hud")
      SentenceBar(v-if="hud.phase === 'P4_FINISHER'" :engine="engine" :hud="hud")
      Tally(v-if="hud.phase === 'P5_CORONATION'" :engine="engine" :hud="hud")
    .lid(v-if="hud.slammed" aria-hidden="true")
      .iron
        span.i
          Pic(name="lock")
        b {{ T.locked }}
    .title(v-if="hud.state === 'title'")
      h1
        img(v-if="has('logo')" :src="ui('logo')" :alt="T.title" width="1100" height="589" draggable="false")
        template(v-else) {{ T.title }}
      p.court {{ T.court[hud.court] }}
      span.start {{ engine.save.court ? T.resume : T.start }}
      button.tale(v-if="hud.told" type="button" @pointerdown.stop @pointerup.stop @click.stop="engine.tale()") {{ T.tale }}
    Pause(v-if="hud.paused" :engine="engine" :hud="hud")
</template>

<style lang="sass">
@use './style.sass'
</style>
