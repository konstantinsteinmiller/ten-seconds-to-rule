import { describe, expect, it } from 'vitest'
import { balance } from '@/game/sim/bot'
import { Bus } from '@/game/sim/bus'
import type { Court, Outcome } from '@/game/sim/data'
import { SIGIL_FROM, SIGIL_LONG } from '@/game/sim/data'
import { FLIGHT, PIPS, Scales } from '@/game/sim/scales'

const ALL = ([1, 2, 3] as Court[]).flatMap(c => (['flawless', 'bloodied', 'cornered', 'fallen'] as Outcome[]).flatMap(o => Array.from({ length: 12 }, (_, i) => [c, o, i * 71 + 3] as const)))
/** Somebody at the keys: sees what was there `late` seconds ago, changes the finger at most every 0.1 s. */
const human = (c: Court, o: Outcome, seed: number, late: number): Scales => {
  const s = new Scales(new Bus(), c, o, seed); const seen: { tilt: number; speed: number }[] = []; let push = 0; let wait = 0
  for (let i = 0; i < 600; i++) { seen.push({ tilt: s.tilt, speed: s.speed }); const e = seen[Math.max(0, i - Math.round(late * 60))]!; wait -= 1 / 60; if (wait <= 0) { const to = e.tilt + e.speed * (late + 0.12); const want = to > 0.13 ? -1 : to < -0.13 ? 1 : 0; if (want !== push) { push = want; wait = 0.1 } } s.step(1 / 60, push) }
  return s
}
const share = (l: Scales[]): number => l.filter(s => s.full).length / l.length

describe('the scales of the verdict', () => {
  it('a quick player levels them nearly always, a slow one often, nobody by doing nothing', () => {
    const quick = ALL.map(a => human(...a, 0.2)); const slow = ALL.map(a => human(...a, 0.33)); const idle = ALL.map(([c, o, s]) => { const q = new Scales(new Bus(), c, o, s); for (let i = 0; i < 600; i++) q.step(1 / 60, 0); return q })
    const mean = (l: Scales[]): number => l.reduce((a, s) => a + s.pips, 0) / l.length; console.log('full', share(quick).toFixed(2), share(slow).toFixed(2), share(idle).toFixed(2), 'pips', mean(quick).toFixed(1), mean(slow).toFixed(1), mean(idle).toFixed(1))
    expect(share(quick)).toBeGreaterThan(0.85); expect(share(slow)).toBeGreaterThan(0.4); expect(share(idle)).toBeLessThan(0.03); expect(mean(idle)).toBeLessThan(3)
  })
  it('leaning on one key does not do it', () => { for (const [c, o, seed] of ALL) for (const p of [-1, 1]) { const s = new Scales(new Bus(), c, o, seed); for (let i = 0; i < 600; i++) s.step(1 / 60, p); expect(s.pips).toBeLessThan(6) } })
  it('the hand is always stronger than the load', () => { for (const [c, o, seed] of ALL) { const s = new Scales(new Bus(), c, o, seed); let sum = 0; for (const w of s.weights) { sum += w.side * w.mass; expect(Math.abs(sum)).toBeLessThan(0.95) } } })
  it('nothing lands while the sigil can be struck', () => { for (const [c, o, seed] of ALL) for (const w of new Scales(new Bus(), c, o, seed).weights) expect(w.at < SIGIL_FROM - 0.4 || w.at > SIGIL_FROM + SIGIL_LONG + 0.2, `${w.at}`).toBe(true) })
  it('every weight is seen coming', () => { const bus = new Bus(); const at = new Map<number, number>(); const s = new Scales(bus, 2, 'bloodied', 5); let n = 0; bus.on('heave', e => at.set(e.id, s.time)); bus.on('weigh', e => { n++; expect(s.time - at.get(e.id)!).toBeGreaterThan(FLIGHT - 0.05) }); for (let i = 0; i < 600; i++) s.step(1 / 60, 0); expect(n).toBe(6) })
  it('the player made of rules can do it', () => { const l = ALL.map(([c, o, seed]) => { const s = new Scales(new Bus(), c, o, seed); for (let i = 0; i < 600; i++) s.step(1 / 60, balance(s, 0.9)); return s }); expect(share(l)).toBeGreaterThan(0.9); expect(Math.max(...l.map(s => s.pips))).toBe(PIPS) })
})
