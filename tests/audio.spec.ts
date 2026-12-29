import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LINES } from '@/game/audio/lines'
import { notesAt, STEPS } from '@/game/audio/score'
import { EFFECTS, RATE, VOICES } from '@/game/audio/synth'
import { PHASES } from '@/game/sim/bus'

describe('sound', () => {
  it('every effect and instrument is clean: no silence in front, no clipping, no click at the end', () => {
    const t0 = performance.now()
    for (const [name, f] of [...Object.entries(EFFECTS), ...Object.entries(VOICES)]) {
      const x = f(); const top = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
      expect(top, `${name} level`).toBeGreaterThan(0.15); expect(top, `${name} clips`).toBeLessThanOrEqual(0.98)
      expect(x.every(Number.isFinite), `${name} finite`).toBe(true)
      expect(x.findIndex(v => Math.abs(v) > top * 0.02) / RATE, `${name} starts late`).toBeLessThan(/cheer|jeer|murmur|drag|gather|pad/.test(name) ? 0.12 : 0.06)
      if (name !== 'fire') expect(Math.abs(x.at(-1)!), `${name} ends hard`).toBeLessThan(0.01)
    }
    if (process.env.SHOW) process.stderr.write(`synth ${(performance.now() - t0).toFixed(0)} ms\n`)
  }, 20000)
  it('the score fills every phase and never piles up', () => {
    for (const p of PHASES) for (const court of [1, 2, 3]) for (const mood of ['win', 'iron', 'loss'] as const) {
      let n = 0; for (let s = 0; s < STEPS; s++) { const q = notesAt(p, s, court, mood); n += q.length; expect(q.reduce((a, b) => a + b.g, 0), `${p} ${court} ${mood} ${s}`).toBeLessThan(2.7); for (const k of q) expect(Number.isFinite(k.n)).toBe(true) }
      expect(n).toBeGreaterThan(12)
    }
  })
  it('every line of the Herald has its recording', () => { for (const k of Object.keys(LINES)) expect(existsSync(`public/audio/voice/${k}.mp3`), k).toBe(true) })
})
