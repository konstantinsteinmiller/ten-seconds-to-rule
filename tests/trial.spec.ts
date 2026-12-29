import { describe, expect, it } from 'vitest'
import { playStep } from '@/game/sim/bot'
import { Bus, dice, type Phase } from '@/game/sim/bus'
import { ARENA } from '@/game/sim/data'
import { Reign } from '@/game/sim/reign'
import { GOAL, Trial, TRIALS, type TrialId, type TrialInput } from '@/game/sim/trial'

const run = (id: TrialId, seed: number, play: (t: Trial) => TrialInput) => { const bus = new Bus(); const t = new Trial(bus, id, dice(seed)); const seen: string[] = []; bus.on('knife', () => seen.push('knife')); bus.on('splat', e => seen.push(e.hit ? 'hit' : 'splat')); for (let i = 0; i < 600; i++) t.step(1 / 60, play(t)); return { t, seen } }
const idle = (): TrialInput => ({ x: 0, z: 0 })

describe('the trials between the courts', () => {
  it('idle hands earn nothing, and are never punished to death', () => { for (const id of TRIALS) for (let s = 1; s < 8; s++) { const { t, seen } = run(id, s, idle); if (id !== 'tithe') expect(t.done).toBe(0); if (id === 'traitors') expect(seen).toEqual(['knife', 'knife', 'knife']) } })
  it('tribute: all of it lands inside the ring, and enough can be caught on foot', () => {
    for (let s = 1; s < 30; s++) { const bus = new Bus(); const t = new Trial(bus, 'tithe', dice(s)); bus.on('toss', e => expect(Math.hypot(e.x, e.z)).toBeLessThan(ARENA)); for (let i = 0; i < 600; i++) t.step(1 / 60, idle()) }
    let good = 0; for (let s = 1; s <= 20; s++) { const r = new Reign(new Bus(), undefined, s, { trials: ['tithe', 'tithe'] }); r.open(); const d = dice(s); const memo = new Map<number, boolean>(); let best = 0; while (!r.waiting && r.court === 1) { playStep(r, { skill: 1, decree: 0, mercy: true }, d, memo); if (r.trial) best = r.trial.done } if (best >= GOAL.tithe) good++ } expect(good).toBeGreaterThan(14)
  })
  it('traitors: the right one counts once, a wrong one costs a moment', () => {
    const { t, seen } = run('traitors', 3, q => ({ x: 0, z: 0, accuse: q.round >= 0 && q.since > 0.5 ? q.traitor : undefined })); expect(t.done).toBe(3); expect(seen).toEqual([])
    const w = run('traitors', 3, q => ({ x: 0, z: 0, accuse: q.round >= 0 ? (q.traitor + 1) % 14 : undefined })).t; expect(w.done).toBe(0); expect(w.wrong).toBeGreaterThan(5)
  })
  it('petitions: the crown is stamped, everything else burns, and guessing does not pay', () => {
    const every = (n: number, f: (q: Trial) => boolean) => (q: Trial): TrialInput => ({ x: 0, z: 0, answer: Math.round(q.time * 60) % n === 0 ? f(q) : undefined })
    expect(run('petitions', 5, every(40, q => q.letters[q.letter]!.startsWith('true'))).t.done).toBeGreaterThanOrEqual(GOAL.petitions)
    for (let s = 1; s < 20; s++) expect(run('petitions', s, every(6, () => true)).t.done).toBeLessThan(GOAL.petitions)
  })
  it('the oath is told once, on the clock, and can be cut short', () => {
    const seen: Phase[] = []; const bus = new Bus(); bus.on('phase', e => seen.push(e.phase)); const r = new Reign(bus, undefined, 1, { oath: true }); r.open(); r.begin(); for (let i = 0; i < 599; i++) r.step(); expect(r.phase).toBe('OATH'); r.step(); expect(seen).toEqual(['OATH', 'P0_DECREE'])
    const q = new Reign(new Bus(), undefined, 1, { oath: true }); q.open(); q.begin(); q.skipOath(); expect(q.phase).toBe('P0_DECREE')
  })
})
