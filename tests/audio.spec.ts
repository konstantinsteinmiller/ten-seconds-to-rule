import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LINES } from '@/game/audio/lines'
import { apart, PHRASE, spotOf, STINGS, TRACK, TRACKS } from '@/game/audio/music'
import { CODE_MADE } from '@/game/audio/recorded'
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
  it('every effect ships its own recording, small and none twice', () => {
    const seen = new Map<string, string>(); let bytes = 0
    for (const n of Object.keys(EFFECTS)) {
      const f = `public/audio/sfx/${n}.mp3`; if ((CODE_MADE as readonly string[]).includes(n)) continue
      expect(existsSync(f), n).toBe(true); const h = createHash('sha1').update(readFileSync(f)).digest('hex'); expect(seen.get(h), `${n} is the same file`).toBeUndefined(); seen.set(h, n); bytes += statSync(f).size
    }
    for (const n of [...TRACKS, ...STINGS]) { const f = `public/audio/music/${n}.mp3`; expect(existsSync(f), n).toBe(true); bytes += statSync(f).size }
    expect(bytes).toBeLessThan(6e6)
  })
  it('the music has a phrase for every phase, and a court runs through without a jump', () => {
    for (const p of PHASES) for (const court of [1, 2, 3]) { const s = spotOf(p, court); expect(s.at % PHRASE).toBe(0); expect(s.at).toBeLessThan(TRACK) }
    for (const court of [1, 2, 3]) {
      for (const [a, b] of [['P0_DECREE', 'P1_SATCHEL'], ['P2_CLASH', 'P3_VERDICT'], ['P3_VERDICT', 'P4_FINISHER']] as const) { expect(spotOf(b, court).track).toBe(spotOf(a, court).track); expect(apart(spotOf(a, court).at + PHRASE, spotOf(b, court).at)).toBe(0) }
      if (court < 3) expect(apart(spotOf('P5_CORONATION', court).at + PHRASE, spotOf('P0_DECREE', court + 1).at)).toBe(0)
      expect(spotOf('TRIAL', court).at).not.toBe(spotOf('P1_SATCHEL', court).at)
    }
    expect(apart(59.99, 0.01)).toBeCloseTo(0.02)
  })
})
