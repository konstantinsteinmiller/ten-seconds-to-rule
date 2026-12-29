import { describe, expect, it } from 'vitest'
import { Bus, dice, PHASES, type Phase } from '@/game/sim/bus'
import { playStep, type Taste } from '@/game/sim/bot'
import { Clash } from '@/game/sim/clash'
import { PATTERNS, SHAPES, type Court } from '@/game/sim/data'
import { FRESH, Reign, type CourtStart } from '@/game/sim/reign'

const play = (taste: Taste, seed = 1, from: CourtStart = FRESH, courts = 99) => {
  const bus = new Bus(); const reign = new Reign(bus, from, seed); const seen: Phase[] = []; const zeros: Phase[] = []
  const steps = new Map<Phase, number[]>(); let n = 0
  bus.on('phase', e => { seen.push(e.phase); n = 0 })
  bus.on('zero', e => { zeros.push(e.phase); steps.set(e.phase, [...(steps.get(e.phase) ?? []), n]) })
  reign.open()
  const d = dice(seed * 77); const memo = new Map<number, boolean>()
  for (let i = 0; i < 60 * 400 && !reign.waiting && reign.court <= courts; i++) { n++; playStep(reign, taste, d, memo) }
  return { reign, seen, zeros, steps }
}

describe('the ten-second law', () => {
  it('waits for the first input, then every phase runs all the way to zero', () => {
    const reign = new Reign(new Bus()); reign.open()
    for (let i = 0; i < 900; i++) reign.step()
    expect(reign.clock.remaining).toBe(10)
    const { seen, zeros } = play({ skill: 1, decree: 0, mercy: true })
    expect(seen).toEqual([...PHASES, 'TRIAL', ...PHASES, 'TRIAL', ...PHASES])
    expect(zeros).toEqual(seen)
  })
  it('a phase nobody rushes is exactly 600 steps, the celebration always', () => {
    const { steps } = play({ skill: 1, decree: 1, mercy: false })
    for (const p of ['P2_CLASH', 'P3_VERDICT', 'P4_FINISHER', 'P5_CORONATION'] as const) expect(steps.get(p)).toEqual([600, 600, 600])
    expect(steps.get('P0_DECREE')![0]).toBeLessThan(300)
  })
  it('ticks every second, twice as fast in the last three, also while it races', () => {
    for (const rush of [false, true]) {
      const bus = new Bus(); const reign = new Reign(bus); const s: number[] = []; const h: number[] = []
      reign.open(); reign.begin()
      bus.on('second', e => { if (reign.phase === 'P0_DECREE') s.push(e.left) }); bus.on('half', e => { if (reign.phase === 'P0_DECREE') h.push(e.left) })
      if (rush) { reign.pick(0); reign.pick(0) }
      while (reign.phase === 'P0_DECREE') reign.step()
      expect(s).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]); expect(h).toEqual([2.5, 1.5, 0.5])
    }
  })
})

describe('rulings and satchel', () => {
  it('a timeout is Arrogant Silence: tyranny, an angry champion, a chained relic, never True Mercy', () => {
    for (const court of [1, 2, 3] as Court[]) {
      const reign = new Reign(new Bus(), { ...FRESH, court }); reign.open(); reign.begin()
      while (reign.phase === 'P0_DECREE') reign.step()
      expect(reign.decree).toBe('silence'); expect(reign.tyranny).toBe(1); expect(reign.edict.angry).toBe(true)
      const last = reign.vault.at(-1)!
      expect(last.chained).toBe(true); reign.toggle(last.id); expect(reign.slotted).toEqual([])
    }
  })
  it('a pick can change until it is sealed, and an unsealed pick counts at zero', () => {
    const reign = new Reign(new Bus()); reign.open(); reign.pick(0); reign.pick(1)
    while (reign.phase === 'P0_DECREE') reign.step()
    expect(reign.decree).toBe('levy')
  })
  it('two slots, three with the vault, and nothing moves after the lock', () => {
    const reign = new Reign(new Bus(), { ...FRESH, court: 2 }); reign.open(); reign.pick(2); reign.pick(2)
    while (reign.phase === 'P0_DECREE') reign.step()
    for (const id of ['seal', 'flask', 'spurs', 'horn'] as const) reign.toggle(id)
    expect(reign.slotted).toEqual(['seal', 'flask', 'spurs'])
    while (reign.phase === 'P1_SATCHEL') reign.step()
    reign.toggle('seal'); expect(reign.slotted).toHaveLength(3); expect(reign.maxHp).toBe(85)
  })
})

describe('the clash is fair', () => {
  const fresh = (court: Court, bus = new Bus()) => new Clash(bus, court, { tyranny: 0 }, [], 100, 100, dice(3))
  it('nothing hurts that was not marked on the floor for at least half a second', () => {
    for (const court of [1, 2, 3] as Court[]) for (let seed = 1; seed < 12; seed++) {
      const bus = new Bus(); const c = fresh(court, bus); const long = new Map<number, number>(); let marked = 0
      bus.on('hurt', () => { expect(marked, `court ${court}`).toBeGreaterThanOrEqual(0.5) })
      const d = dice(seed)
      let x = 0; let z = 0
      for (let i = 0; i < 600; i++) {
        if (i % 30 === 0) { x = d() * 2 - 1; z = d() * 2 - 1 }
        for (const m of c.marks) { long.set(m.id, m.t); marked = Math.max(marked, m.t) }
        c.step({ x, z })
      }
    }
  })
  it('a sweep is turned aside in the window and lands outside it', () => {
    for (const [early, want] of [[0.1, true], [0.5, false]] as const) {
      const c = fresh(1); let pressed = false
      while (c.time < 2.6) { const m = c.marks[0]; const go = !pressed && !!m && m.long - m.t < early; if (go) pressed = true; c.step({ x: 0, z: 0, parry: go }) }
      expect(c.parries > 0).toBe(want); expect(c.hurtTotal > 0).toBe(!want)
    }
  })
  it('a slam cannot be blocked, a dash gets through it', () => {
    const run = (dash: boolean) => { const c = fresh(1); while (c.time < 8.6) { const m = c.marks.find(q => q.kind === 'slam'); const near = !!m && m.long - m.t < 0.08; c.step({ x: dash && near ? 1 : 0, z: 0, dash: dash && near, parry: !dash && near }) } return c }
    const base = SHAPES.sweep.damage * 2
    expect(run(false).hurtTotal).toBe(base + SHAPES.slam.damage); expect(run(true).hurtTotal).toBe(base)
  })
  it('every script fits its ten seconds', () => { for (const p of Object.values(PATTERNS)) for (const a of p) expect(a.at).toBeLessThan(8.8) })
  it('a fallen ruler stands up again', () => {
    const c = new Clash(new Bus(), 3, { tyranny: 0, taken: 9 }, [], 40, 100, dice(1))
    for (let i = 0; i < 600; i++) c.step({ x: 0, z: 0 })
    expect(c.outcome).toBe('fallen'); expect(c.falls).toBeGreaterThan(0)
  })
})

describe('sentences and endings', () => {
  it('reaches all three endings', () => {
    expect(play({ skill: 1, decree: 0, mercy: true }).reign.sentence!.ending).toBe('TRUE_SOVEREIGN')
    expect(play({ skill: 1, decree: 1, mercy: false }).reign.sentence!.ending).toBe('IRON_TYRANT')
    expect(play({ skill: 1, decree: 2, mercy: true, strikes: 0 }, 1, { ...FRESH, court: 3 }).reign.sentence!.ending).toBe('SHATTERED_CROWN')
  })
  it('True Mercy with a spared Regent forgives any tyranny', () => {
    const r = play({ skill: 1, decree: 2, mercy: true }, 1, { ...FRESH, court: 3, tyranny: 5 }).reign
    expect(r.sentence!.ending).toBe('TRUE_SOVEREIGN')
  })
  it('a lost court is mocked for ten seconds and can be tried again', () => {
    const { reign } = play({ skill: 0, decree: -1, mercy: false, strikes: 0 })
    const { court, tyranny } = reign.start
    expect(reign.waiting).toBe('retry'); reign.retry()
    expect(reign.phase).toBe('P0_DECREE'); expect(reign.court).toBe(court); expect(reign.hp).toBe(100); expect(reign.tyranny).toBe(tyranny)
  })
  it('mashing spoils a beat, waiting for it does not', () => {
    const reign = new Reign(new Bus()); reign.open(); reign.begin()
    while (reign.phase !== 'P4_FINISHER') reign.step()
    reign.strike(false); expect(reign.beats[0]).toBe(null)
    while (reign.clock.remaining > 7.8) reign.step()
    reign.strike(false); expect(reign.beats[0]).toBe('miss')
    while (reign.clock.remaining > 4.2) reign.step()
    reign.strike(true); expect(reign.beats[1]).toBe('perfect')
  })
  it('the same seed plays the same reign', () => {
    const [a, b] = [play({ skill: 0.6, decree: 1, mercy: false }, 9).reign, play({ skill: 0.6, decree: 1, mercy: false }, 9).reign]
    expect([a.score, a.hp, a.sentence]).toEqual([b.score, b.hp, b.sentence])
  })
})
