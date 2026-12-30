import { describe, expect, it } from 'vitest'
import { Bus, dice } from '@/game/sim/bus'
import { playStep } from '@/game/sim/bot'
import { LISTS, type Court } from '@/game/sim/data'
import { Joust, pace } from '@/game/sim/joust'
import { FRESH, Reign } from '@/game/sim/reign'

const table = [0, 0.5, 0.95].flatMap(skill => ([1, 2, 3] as Court[]).map(court => {
  let broke = 0; let fell = 0; let hurt = 0; const n = 40
  for (let seed = 1; seed <= n; seed++) {
    const reign = new Reign(new Bus(), { ...FRESH, court }, seed, { lances: (court - 1) % 2 }); reign.open(); const d = dice(seed * 13); const memo = new Map<number, boolean>()
    while (reign.phase !== 'P3_VERDICT') playStep(reign, { skill, decree: 0, mercy: false, relics: ['spurs', 'flask'] }, d, memo)
    broke += reign.joust!.champion.breaks ? 1 : 0; fell += reign.joust!.falls ? 1 : 0; hurt += reign.joust!.hurtTotal
  }
  return { skill, court, broke: broke / n, fell: fell / n, hurt: Math.round(hurt / n) }
}))
const bare = (court: Court = 1, relics: never[] = []): { bus: Bus; j: Joust } => { const bus = new Bus(); return { bus, j: new Joust(bus, court, { tyranny: 0 }, relics, 100, 100, dice(3)) } }

describe('the lists', () => {
  it('get harder by court and reward skill', () => {
    if (process.env.SHOW) process.stderr.write(table.map(t => JSON.stringify(t)).join('\n') + '\n')
    const at = (skill: number, court: number) => table.find(t => t.skill === skill && t.court === court)!
    for (const c of [1, 2, 3]) { expect(at(0.95, c).broke).toBeGreaterThanOrEqual(0.8); expect(at(0.95, c).hurt).toBeLessThan(at(0, c).hurt); expect(at(0.95, c).fell).toBeLessThan(0.15); expect(at(0, c).broke).toBeLessThan(0.2) }
    expect(at(0, 1).fell).toBeLessThan(0.1)
  })
  it('the lances meet when the clock says, however hard the horse is driven', () => {
    for (const drive of [false, true]) { const { bus, j } = bare(); const met: number[] = []; bus.on('thrust', () => { met.push(j.time); expect(Math.abs(j.gap - LISTS.reach)).toBeLessThan(0.35) }); for (let i = 0; i < 600; i++) j.step({ x: 0, z: 0, cleave: drive && i % 20 === 5 }); expect(met.length).toBe(3); met.forEach((t, i) => expect(Math.abs(t - LISTS.hit[i]!)).toBeLessThan(0.02)) }
  })
  it('starts at a walk and ends at a gallop', () => { expect(pace(0, 0)).toBeLessThan(1.6); expect(pace(0, 1)).toBeGreaterThan(3); expect(pace(0, 2.5)).toBeGreaterThan(8.5) })
  it('a shield raised in time takes an orange blow, only a lean escapes a red one', () => {
    for (const [court, seedPass, press, ok] of [[1, 0, 'parry', true], [1, 2, 'parry', false], [1, 2, 'dash', true], [1, 0, 'dash', true]] as const) {
      const { j } = bare(court); let hp = 100; for (let i = 0; i < 600; i++) { if (Math.abs(j.time - LISTS.from[seedPass]!) < 0.001) hp = j.hp; const now = j.pass === seedPass && j.tell && j.until < (press === 'dash' ? 0.3 : 0.1) && j.ruler.state === 'free'; j.step({ x: 0, z: 0, [press]: !!now }); if (j.pass === seedPass && j.met) break }
      expect(j.hp === hp, `${press} pass ${seedPass}`).toBe(ok)
    }
  })
  it('anywhere in the golden ring is a clean hit, and clean hits alone throw every one of them', () => {
    expect(LISTS.good).toBeCloseTo(0.25 * 1.3, 3)
    for (const court of [1, 2, 3] as const) for (let a = 0; a < 6.28; a += 0.52) {
      const { bus, j } = bare(court); const grades: string[] = []; bus.on('thrust', e => grades.push(e.grade)); const r = LISTS.good * 0.97
      for (let i = 0; i < 600; i++) { const o = j.opening; j.step({ x: 0, z: 0, aim: { x: o.x + Math.cos(a) * r - j.aim.x, y: o.y + Math.sin(a) * r - j.aim.y } }) }
      expect(grades.every(g => g === 'good' || g === 'perfect'), `court ${court}: ${grades}`).toBe(true); expect(j.champion.breaks, `court ${court}`).toBeGreaterThan(0)
    }
  })
  it('nobody is thrown by a lance that is not steered', () => {
    for (const court of [1, 2, 3] as const) for (let s = 1; s <= 30; s++) { const j = new Joust(new Bus(), court, { tyranny: 0 }, [], 100, 100, dice(s)); for (let i = 0; i < 600; i++) j.step({ x: 0, z: 0 }); expect(j.champion.breaks).toBe(0) }
  })
  it('swords and lances take turns over a whole reign and into the next', () => {
    for (const reigns of [0, 1]) { const r = new Reign(new Bus(), { ...FRESH }, 4, { lances: (reigns + 1) % 2 }); const seen: boolean[] = []; const d = dice(9); const memo = new Map<number, boolean>(); r.bus.on('phase', e => { if (e.phase === 'P2_CLASH') { seen.push(!!r.joust); expect(!!r.joust).toBe(!r.clash) } }); r.open(); for (let i = 0; i < 600 * 24 && r.waiting !== 'end'; i++) { playStep(r, { skill: 1, decree: 0, mercy: false }, d, memo); if (r.waiting === 'retry') r.retry() } expect([...new Set(seen.map((v, i) => v === (i % 2 === (reigns ? 0 : 1))))]).toEqual([true]) }
  })
  it('the court answers whoever greets the right side', () => {
    const r = new Reign(new Bus(), { ...FRESH }, 4); const d = dice(2); const memo = new Map<number, boolean>(); r.open(); while (r.phase !== 'P5_CORONATION') playStep(r, { skill: 1, decree: 0, mercy: false }, d, memo); const a = r.acclaim!; while (r.phase === 'P5_CORONATION') playStep(r, { skill: 1, decree: 0, mercy: false }, d, memo); expect(a.done).toBe(a.goal)
  })
})
