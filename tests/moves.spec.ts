import { expect, describe, it } from 'vitest'
import { Bus } from '@/game/sim/bus'
import { Clash, type ClashInput } from '@/game/sim/clash'
import { CUTS, MOVES } from '@/game/sim/data'

/** A fight with the ruler close by; `calm`: the champion's list of blows is over. */
const fight = (calm = true) => {
  const bus = new Bus(); const c = new Clash(bus, 1, { tyranny: 0 }, [], 100, 100, () => 0.5); c.ruler.z = 0.4; if (calm) (c as unknown as { next: number }).next = 99
  const said: string[] = []; for (const e of ['swing', 'charging', 'charged', 'tumble', 'dance', 'hurt', 'broken'] as const) bus.on(e, () => said.push(e))
  const heavy: number[] = []; bus.on('heavy', e => { if (e.hit) heavy.push(e.k) })
  return { c, said, heavy, run: (s: number, input: Partial<ClashInput> = {}) => { for (let i = 0; i < Math.round(s * 60); i++) c.step({ x: 0, z: 0, ...input }) }, tap: () => { c.step({ x: 0, z: 0, cleave: true, hold: true }); for (let i = 0; i < 28; i++) c.step({ x: 0, z: 0 }) } }
}

describe('the heavy blow', () => {
  it('a tap stays a cut, however often', () => {
    const f = fight(); for (let i = 0; i < 4; i++) f.tap()
    expect(f.said).not.toContain('charging'); expect(f.c.hits).toBe(4)
  })
  it('held for two seconds it is gathered in full, hits far harder and hurls him for half a second', () => {
    const f = fight(); f.c.step({ x: 0, z: 0, cleave: true, hold: true }); f.run(1.85, { hold: true }); expect(f.said).toContain('charging')
    f.run(0.3, { hold: true }); expect(f.said).toContain('charged'); const before = f.c.champion.posture; f.run(0.25)
    expect(f.heavy).toEqual([1]); expect(f.c.champion.posture - before).toBeGreaterThanOrEqual(55); expect(f.c.champion.state).toBe('tumble')
    let n = 0; while (f.c.champion.state === 'tumble' && n < 200) { if (f.c.hitstop <= 0) n++; f.run(1 / 60) } expect(n).toBeGreaterThanOrEqual(26); expect(n).toBeLessThanOrEqual(31); expect(f.c.champion.y).toBe(0)
  })
  it('hits harder the longer it is held, and only a long hold hurls', () => {
    const blow = (s: number) => { const f = fight(); f.c.step({ x: 0, z: 0, cleave: true, hold: true }); f.run(s, { hold: true }); const p = f.c.champion.posture; f.run(0.3); return { p: f.c.champion.posture - p, hurled: f.said.includes('tumble') } }
    const [a, b, d] = [blow(0.8), blow(1.4), blow(2.1)]; expect(b.p).toBeGreaterThan(a.p); expect(d.p).toBeGreaterThan(b.p); expect(a.hurled).toBe(false); expect(b.hurled).toBe(true)
  })
  it('a dash breaks it off', () => { const f = fight(); f.c.step({ x: 0, z: 0, cleave: true, hold: true }); f.run(1, { hold: true }); f.c.step({ x: 1, z: 0, dash: true, hold: true }); expect(f.c.ruler.state).toBe('dash'); expect(f.heavy).toEqual([]) })
})

describe('the sword dance', () => {
  it('five hits in a row light five glows; before that it is refused', () => {
    const f = fight(); for (let i = 1; i <= 4; i++) { f.tap(); expect(f.c.ruler.glow).toBe(i) }
    f.c.step({ x: 0, z: 0, dance: true }); expect(f.c.ruler.state).not.toBe('dance')
    f.tap(); expect(f.c.ruler.glow).toBe(MOVES.dance.dots); f.c.step({ x: 0, z: 0, dance: true }); expect(f.c.ruler.state).toBe('dance'); expect(f.c.ruler.glow).toBe(0)
  })
  it('cuts from every side, unhurt, and ends in front with the enemy hurled or broken', () => {
    const f = fight(); f.c.ruler.glow = 5; const p = f.c.champion.posture; const sides = new Set<number>(); const was = f.c.hits; let last = -1
    f.c.step({ x: 0, z: 0, dance: true }); for (let i = 0; i < 130; i++) { f.run(1 / 60); if (f.c.ruler.cut !== last) { last = f.c.ruler.cut; sides.add(Math.floor(((Math.atan2(f.c.ruler.x - f.c.champion.x, f.c.ruler.z - f.c.champion.z) + Math.PI) / (Math.PI * 2)) * 5)) } }
    expect(f.c.hits - was).toBe(CUTS.length); expect(sides.size).toBeGreaterThanOrEqual(4); expect(f.said).not.toContain('hurt'); expect(f.c.champion.posture - p).toBeGreaterThan(60); expect(f.said.includes('tumble') || f.said.includes('broken')).toBe(true); expect(f.c.ruler.state).toBe('free')
  })
  it('a wound puts every glow out', () => {
    const f = fight(false); f.c.ruler.glow = 4; for (let i = 0; i < 60 * 4 && !f.said.includes('hurt'); i++) f.run(1 / 60)
    expect(f.said).toContain('hurt'); expect(f.c.ruler.glow).toBe(0)
  })
})
