import { expect, it } from 'vitest'
import { Bus, dice } from '@/game/sim/bus'
import { playStep } from '@/game/sim/bot'
import type { Court } from '@/game/sim/data'
import { FRESH, Reign } from '@/game/sim/reign'

/** One clash per seed at three skills: how often the posture breaks, how often the ruler falls. */
const table = [0, 0.5, 0.95].flatMap(skill => ([1, 2, 3] as Court[]).map(court => {
  let broke = 0; let fell = 0; let hurt = 0; const n = 40
  for (let seed = 1; seed <= n; seed++) {
    const reign = new Reign(new Bus(), { ...FRESH, court }, seed); reign.open(); const d = dice(seed * 13); const memo = new Map<number, boolean>()
    while (reign.phase !== 'P3_VERDICT') playStep(reign, { skill, decree: 0, mercy: false, relics: ['spurs', 'flask'] }, d, memo)
    broke += reign.clash!.champion.breaks ? 1 : 0; fell += reign.clash!.falls ? 1 : 0; hurt += reign.clash!.hurtTotal
  }
  return { skill, court, broke: broke / n, fell: fell / n, hurt: Math.round(hurt / n) }
}))
it('gets harder by court and rewards skill', () => {
  if (process.env.SHOW) process.stderr.write(table.map(t => JSON.stringify(t)).join('\n') + '\n')
  const at = (skill: number, court: number) => table.find(t => t.skill === skill && t.court === court)!
  for (const c of [1, 2, 3]) { expect(at(0.95, c).broke).toBeGreaterThanOrEqual(0.8); expect(at(0.95, c).hurt).toBeLessThan(at(0, c).hurt); expect(at(0.95, c).fell).toBeLessThan(0.15) }
  expect(at(0, 1).fell).toBeLessThan(0.1)
  expect(at(0, 3).hurt).toBeGreaterThan(at(0, 1).hurt)
})
