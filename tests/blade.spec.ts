import { beforeAll, describe, expect, it, vi } from 'vitest'
import { ChampionAct, RulerAct } from '@/game/stage/acting'
import { type Body, type ClipName, clipOf, long } from '@/game/stage/motion'
import data from '@/game/stage/motion.json'
import { playStep } from '@/game/sim/bot'
import { Bus, dice } from '@/game/sim/bus'
import { Clash } from '@/game/sim/clash'
import { FRESH, Reign } from '@/game/sim/reign'
import { armed, piercing, ready } from './arms'

vi.mock('@/plates', () => ({ has: () => false, ui: () => '' }))
/** No weapon goes through its own bearer: every posed triangle of the figure against the edges, tip, guard and haft of what it carries. */
beforeAll(ready)
const say = (by: Map<string, [number, number]>): string => [...by].sort((a, b) => b[1][1] - a[1][1]).slice(0, 30).map(([k, [n, d]]) => `${(d * 100).toFixed(0)}cm ${n}x ${k}`).join('\n')
const watch = (): { by: Map<string, [number, number]>; see: (P: ReturnType<typeof piercing>, b: Body, what: string) => void; n: number; spent: number; most: number } => { const by = new Map<string, [number, number]>(); const o = { by, n: 0, spent: 0, most: 0, see: (P: ReturnType<typeof piercing>, b: Body, what: string): void => { o.n++; for (const h of P.look(b.m)) { const k = `${what} ${b.clip} t${b.time.toFixed(1)} ${h.what} stuck${(b.blade!.stuck * 100).toFixed(0)}`; const e = by.get(k) ?? [0, 0]; e[0]++; e[1] = Math.max(e[1], h.deep); by.set(k, e) } } }; return o }
const step = (b: Body, dt: number, o: { spent: number; most: number }): void => { const t = performance.now(); b.update(dt); const d = performance.now() - t; o.spent += d; o.most = Math.max(o.most, d) }
const RULER = ['ready', 'cut1', 'cut2', 'cut3', 'parry', 'dash', 'run', 'back', 'hurt', 'fall', 'getUp', 'stand', 'spent', 'hail', 'kneel'] as ClipName[]
const FOE = ['ready', 'stand', 'swagger', 'sweep', 'sweepBack', 'crouch', 'leap', 'slam', 'paw', 'ram', 'reel', 'kneel', 'kneelDown', 'getUp', 'roar', 'gloat', 'bow', 'spent'] as ClipName[]

describe('blades', () => {
  for (const name of ['ruler', 'vance', 'regent']) it(`${name}: no recording, and no change from one to another`, () => {
    const P = piercing(name); const w = watch(); const list = (name === 'ruler' ? RULER : FOE).filter(n => n in data.clips)
    for (const n of list) { const b = armed(name); b.play(n); for (let t = 0; t < long(n) + 0.2; t += 1 / 60) { step(b, 1 / 60, w); if (Math.round(t * 60) % 2 === 0) w.see(P, b, name) } void clipOf }
    for (const [i, from] of list.entries()) for (const [j, to] of list.entries()) { if (from === to || (i + j) % 3) continue; const b = armed(name); b.play(from, { at: long(from) * 0.5 }); step(b, 1 / 60, w); b.play(to, { fade: 0.2 }); for (let k = 0; k < 14; k++) { step(b, 1 / 60, w); if (k % 2) w.see(P, b, `${name} ${from}>`) } }
    console.log(name, 'pictures', w.n, 'ms each', (w.spent / w.n / 2).toFixed(3), 'worst', w.most.toFixed(1)); expect(w.by.size, say(w.by)).toBe(0)
  }, 90_000)
  for (const court of [1, 2, 3] as const) it(`no fight of court ${court}`, () => {
    const foe = ['', 'vance', 'gorgoroth', 'regent'][court]!; const PR = piercing('ruler'); const PE = court === 2 ? null : piercing(foe); const w = watch()
    for (const seed of [3, 11]) {
      const r = new Reign(new Bus(), { ...FRESH, court }, seed); const d = dice(seed * 13); const memo = new Map<number, boolean>(); r.open(); const a = armed('ruler'); const e = armed(foe); const ra = new RulerAct(a); const ea = new ChampionAct(e, court)
      for (let i = 0; i < 60 * 40 && r.phase !== 'P3_VERDICT'; i++) { playStep(r, { skill: seed === 3 ? 0.75 : 0.3, decree: 0, mercy: false, relics: ['spurs', 'flask'] }, d, memo); const c = r.clash; if (r.phase !== 'P2_CLASH' || !c) continue; ra.clash(c, 1 / 60, () => undefined); ea.clash(c, 1 / 60, () => undefined); step(a, 1 / 60, w); step(e, 1 / 60, w); if (i % 2) continue; w.see(PR, a, `ruler ${c.ruler.state}`); if (PE) w.see(PE, e, `${foe} ${c.champion.state}`) }
    }
    console.log(court, 'pictures', w.n, 'ms each', (w.spent / w.n / 2).toFixed(3), 'worst', w.most.toFixed(1)); expect(w.by.size, say(w.by)).toBe(0)
  }, 90_000)
  it('no heavy blow and no sword dance, against any of the three', () => {
    const PR = piercing('ruler'); const w = watch()
    for (const court of [1, 2, 3] as const) {
      const foe = ['', 'vance', 'gorgoroth', 'regent'][court]!; const PE = court === 2 ? null : piercing(foe); const c = new Clash(new Bus(), court, { tyranny: 0 }, [], 100, 100, () => 0.5); (c as unknown as { next: number }).next = 99; c.ruler.z = 0.8
      const a = armed('ruler'); const e = armed(foe); const ra = new RulerAct(a); const ea = new ChampionAct(e, court)
      for (let i = 0; i < 60 * 9; i++) {
        const t = i / 60; if (i === 300) c.ruler.glow = 5; const walk = t > 0.8 && t < 1.6 ? 1 : 0
        c.step({ x: walk, z: 0, hold: t < 2.2 || (t > 3.4 && t < 4.3), cleave: i === 0 || i === 205, dance: i === 300 }); ra.clash(c, 1 / 60, () => undefined); ea.clash(c, 1 / 60, () => undefined); step(a, 1 / 60, w); step(e, 1 / 60, w)
        if (i % 2 === 0) { w.see(PR, a, `${court} ruler ${c.ruler.state} ${a.clip}`); if (PE) w.see(PE, e, `${court} ${foe} ${c.champion.state} ${e.clip}`) }
      }
    }
    expect(w.by.size, say(w.by)).toBe(0)
  }, 90_000)
})
