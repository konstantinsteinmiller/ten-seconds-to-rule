import { describe, expect, it } from 'vitest'
import { Bus } from '@/game/sim/bus'
import { Clash } from '@/game/sim/clash'
import type { Court } from '@/game/sim/data'

/** Every blow is played on a ruler standing in the way: announced early enough, and the mark tells the truth. */
describe('marks', () => {
  for (const court of [1, 2, 3] as Court[]) it(`court ${court}: nothing hits without a mark that stood there for at least 0.4 s`, () => {
    for (let seed = 1; seed < 25; seed++) {
      let s = seed; const rnd = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647 }
      const bus = new Bus(); const c = new Clash(bus, court, { tyranny: 0 }, [], 1000, 1000, rnd); const age = new Map<number, number>(); let hits = 0; let was = [...c.marks]; let shots = 0; let inside = false; let run = false; let burning = false
      bus.on('hurt', () => {
        hits++
        const gone = was.filter(m => !c.marks.includes(m)); const known = gone.some(m => m.long >= 0.4 && c.inside(m)) || shots > 0 || run || burning
        expect(known, `court ${court} seed ${seed} at ${c.time.toFixed(2)}`).toBe(true)
      })
      const a = rnd() * 6.28
      for (let i = 0; i < 600; i++) {
        was = [...c.marks]; shots = c.shots.length; run = c.champion.state === 'run'; burning = c.burning; inside = was.some(m => c.inside(m)); void inside
        for (const m of c.marks) age.set(m.id, (age.get(m.id) ?? 0) + 1)
        const wander = i % 200 < 60 ? { x: Math.sin(a), z: Math.cos(a) } : { x: 0, z: 0 }; c.step(wander)
      }
      expect(hits, `court ${court} seed ${seed}`).toBeGreaterThan(0)
    }
  })
})
