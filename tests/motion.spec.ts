import { armed, ready } from './arms'
import { readFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { BESIDE, ChampionAct, Court16, HOME, type Member, ROWS, RulerAct } from '@/game/stage/acting'
import { BONES, Body, type ClipName, clipOf, long, setMotion } from '@/game/stage/motion'
import data from '@/game/stage/motion.json'
import { playStep } from '@/game/sim/bot'
import { Bus, dice } from '@/game/sim/bus'
import { FRESH, Reign } from '@/game/sim/reign'
import { clip as inside } from '../tools/motion/body.ts'
import type { Frame } from '../tools/motion/retarget.ts'

vi.mock('@/plates', () => ({ has: () => false, ui: () => '' }))

/** No arm, hand or blade goes through its own body: in any recording, in any change from one to another, and in whole fights as the game plays them. */
const CROWD: ClipName[] = ['watch1', 'watch2', 'watch3', 'watch4', 'watch5', 'chat1', 'chat2', 'tense', 'cheer1', 'cheer2', 'cheer3', 'cheer4', 'cheer5', 'clap1', 'clap2', 'jeer1', 'jeer2', 'jeer3', 'laugh1', 'laugh2', 'duck', 'throw'] as ClipName[]
const SWORD = 0.98
const frame = (b: Body): Frame => { const up = b.g[0]!.clone().invert(); const g = Object.fromEntries(BONES.map((n, i) => [n, up.clone().multiply(b.g[i]!)])); return { hips: b.p[BONES.indexOf('hips')]!.clone().sub(new Vector3(b.x, b.y, b.z)).applyQuaternion(up).divideScalar(b.scale), g } as Frame }
beforeAll(() => { ready(); const f = readFileSync('public/models/motion.bin'); setMotion(f.buffer.slice(f.byteOffset, f.byteOffset + f.length) as ArrayBuffer) })
const worst = (list: { deep: number; what: string }[]): string => { const by = new Map<string, number>(); for (const q of list) by.set(q.what, Math.max(by.get(q.what) ?? 0, q.deep)); return [...by].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${(v * 100).toFixed(1)}cm`).join(' | ') }

describe('movement', () => {
  it('no recording clips', () => {
    const bad: { deep: number; what: string }[] = []
    for (const n of Object.keys(data.clips) as ClipName[]) { const b = new Body(1); b.play(n); for (let t = 0; t < long(n); t += 1 / 30) { b.update(1 / 30); const c = inside(frame(b), clipOf(n).blade ? SWORD : 0); if (c.deep > 0.02) bad.push({ deep: c.deep, what: `${n} ${c.what}` }) } }
    expect(bad.length, worst(bad)).toBe(0)
  })
  it('no change between two recordings of the court clips', () => {
    const bad: { deep: number; what: string }[] = []
    for (const from of CROWD) for (const to of CROWD) { if (from === to) continue; const b = new Body(1); b.play(from, { at: 0.6 }); b.update(1 / 30); b.play(to, { at: ((from.length * 7 + to.length * 3) % 10) / 5, fade: 0.45 }); for (let i = 0; i < 16; i++) { b.update(1 / 30); const c = inside(frame(b)); if (c.deep > 0.045) bad.push({ deep: c.deep, what: `${from}>${to} ${c.what}` }) } }
    expect(bad.length, worst(bad)).toBe(0)
  })
  it('no fight clips', () => {
    const bad: { deep: number; what: string }[] = []; let seen = 0
    for (const court of [1, 2, 3] as const) for (const seed of [3, 11, 29]) {
      const r = new Reign(new Bus(), { ...FRESH, court }, seed); const d = dice(seed * 13); const memo = new Map<number, boolean>(); r.open(); const a = armed('ruler'); const e = armed((['', 'vance', 'gorgoroth', 'regent'] as const)[court]!); const ra = new RulerAct(a); const ea = new ChampionAct(e, court)
      for (let i = 0; i < 60 * 40 && r.phase !== 'P3_VERDICT'; i++) {
        playStep(r, { skill: 0.75, decree: 0, mercy: false, relics: ['spurs', 'flask'] }, d, memo); const c = r.clash; if (r.phase !== 'P2_CLASH' || !c) continue
        ra.clash(c, 1 / 60, () => undefined); ea.clash(c, 1 / 60, () => undefined); a.update(1 / 60); e.update(1 / 60); seen++
        const q = inside(frame(a), SWORD); if (q.deep > 0.05) bad.push({ deep: q.deep, what: `ruler ${c.ruler.state} ${a.clip} ${q.what}` }); const s = inside(frame(e), court === 2 ? 0 : SWORD); if (s.deep > 0.05) bad.push({ deep: s.deep, what: `champion${court} ${c.champion.state} ${c.champion.kind ?? ''} ${e.clip} ${s.what}` })
      }
    }
    expect(seen).toBeGreaterThan(1000); expect(bad.length, worst(bad)).toBe(0)
  }, 60000)
  it('nobody of the court reaches into a neighbour, wherever they stand and whatever happens', () => {
    const both = (l: [number, number][]): [number, number][] => [...l.map(([x, z]): [number, number] => [-x, z]), ...l]; const bad: { deep: number; what: string }[] = []; const at = new Vector3()
    for (const [name, places] of [['home', both(HOME)], ['beside', both(BESIDE)], ['rows', ROWS]] as const) {
      const court = new Court16(); places.forEach(([x, z], i) => { const side = i < 7 ? -1 : 1; const b = new Body(side < 0 ? 1.45 : 1.53); b.x = x; b.z = z; court.add({ body: b, side, home: Math.atan2(-x, -0.6 - z), at: [x, z], left: 0, seed: ((i * 37) % 17) / 17, row: i, temper: ((i * 53) % 31) / 31, burst: 0, threw: true } as Member) }); court.cut()
      for (let t = 0; t < 50; t += 1 / 20) {
        court.set((['wait', 'tense', 'hush', 'joy', 'scorn'] as const)[Math.floor(t / 10)]!); if (Math.random() < 0.02) court.burst((['cheer', 'groan', 'clap'] as const)[Math.floor(Math.random() * 3)]!, 0, 0.6); court.update(1 / 20)
        for (const m of court.folk) for (const o of court.folk) { if (m === o || Math.hypot(m.body.x - o.body.x, m.body.z - o.body.z) > 3) continue; const spine = o.body.p[BONES.indexOf('chest')]!; for (const k of ['handL', 'handR', 'foreL', 'foreR']) { at.copy(m.body.p[BONES.indexOf(k)]!); const d = Math.hypot(at.x - spine.x, at.z - spine.z) - 0.3 * o.body.scale; if (d < 0) bad.push({ deep: -d, what: `${name} ${m.body.clip} ${k} in ${o.body.clip}` }) } }
      }
    }
    expect(bad.length, worst(bad)).toBe(0)
  })
})
