import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { Cast } from '@/game/stage/cast'
import court from '@/game/stage/court.json'
import { Lists } from '@/game/stage/lists'
import { geometry, type ModelName } from '@/game/stage/models'
import { Body } from '@/game/stage/motion'
import { HORSE, Steed } from '@/game/stage/steed'
import { playStep } from '@/game/sim/bot'
import { Bus, dice } from '@/game/sim/bus'
import { LISTS, type Court } from '@/game/sim/data'
import { FRESH, Reign } from '@/game/sim/reign'
import { ready, SIZE } from './arms'

vi.mock('@/plates', () => ({ has: () => false, ui: () => '' }))
/** The real lists, played by the real rules, without a screen: horse, rider, lance and shield are posed as they are drawn and held against each other. */
beforeAll(ready)
const NAMES = ['', 'vance', 'gorgoroth', 'regent'] as const
type Pos = Float32Array
const posed = (name: string, m: Float32Array): Pos => {
  const g = geometry(name as ModelName); const p = g.getAttribute('position').array; const s = g.getAttribute('skinIndex').array; const w = g.getAttribute('skinWeight').array; const n = p.length / 3; const o = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { let t = 0; for (let k = 0; k < 4; k++) { const v = w[i * 4 + k]!; if (!v) continue; t += v; const b = s[i * 4 + k]! * 12; for (let r = 0; r < 3; r++) o[i * 3 + r]! += v * (m[b + r * 4]! * p[i * 3]! + m[b + r * 4 + 1]! * p[i * 3 + 1]! + m[b + r * 4 + 2]! * p[i * 3 + 2]! + m[b + r * 4 + 3]!) } for (let r = 0; r < 3; r++) o[i * 3 + r]! /= t }
  return o
}
const main = (name: string): Uint8Array => { const g = geometry(name as ModelName); const s = g.getAttribute('skinIndex').array; const w = g.getAttribute('skinWeight').array; const n = s.length / 4; const o = new Uint8Array(n); for (let i = 0; i < n; i++) { let best = -1; for (let k = 0; k < 4; k++) if (w[i * 4 + k]! > best) { best = w[i * 4 + k]!; o[i] = s[i * 4 + k]! } } return o }
/** Triangles of a figure that this line goes through (by the bone they hang on), leaving out some bones. */
const through = (a: Vector3, b: Vector3, q: Pos, idx: ArrayLike<number>, own: Uint8Array, out: ReadonlySet<number>): number[] => {
  const d = [b.x - a.x, b.y - a.y, b.z - a.z] as const; const A = [a.x, a.y, a.z]; const lo = A.map((v, k) => Math.min(v, v + d[k]!)); const hi = A.map((v, k) => Math.max(v, v + d[k]!)); const hit: number[] = []
  for (let t = 0; t < idx.length; t += 3) {
    const i = idx[t]! * 3; const j = idx[t + 1]! * 3; const k = idx[t + 2]! * 3; if (out.has(own[i / 3]!)) continue; let skip = false
    for (let e = 0; e < 3 && !skip; e++) if ((q[i + e]! < lo[e]! && q[j + e]! < lo[e]! && q[k + e]! < lo[e]!) || (q[i + e]! > hi[e]! && q[j + e]! > hi[e]! && q[k + e]! > hi[e]!)) skip = true
    if (skip) continue
    const [ax, ay, az] = [q[j]! - q[i]!, q[j + 1]! - q[i + 1]!, q[j + 2]! - q[i + 2]!]; const [bx, by, bz] = [q[k]! - q[i]!, q[k + 1]! - q[i + 1]!, q[k + 2]! - q[i + 2]!]
    const px = d[1] * bz - d[2] * by; const py = d[2] * bx - d[0] * bz; const pz = d[0] * by - d[1] * bx; const det = ax * px + ay * py + az * pz; if (Math.abs(det) < 1e-12) continue
    const [sx, sy, sz] = [a.x - q[i]!, a.y - q[i + 1]!, a.z - q[i + 2]!]; const u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue
    const [cx, cy, cz] = [sy * az - sz * ay, sz * ax - sx * az, sx * ay - sy * ax]; const v = (d[0] * cx + d[1] * cy + d[2] * cz) / det; if (v < 0 || u + v > 1) continue
    const r = (bx * cx + by * cy + bz * cz) / det; if (r >= 0 && r <= 1) hit.push(own[i / 3]!)
  }
  return hit
}
interface Side { rider: { steed: Steed; body: Body; lance: { elements: number[] }; guard: { elements: number[] }; long: number }; actor: { body: Body }; lance: { visible: boolean }; fall: unknown }
const stage = (at: Court): { lists: Lists; reign: Reign; step: (skill: number, d: () => number, memo: Map<number, boolean>) => void; sides: () => [string, Side][] } => {
  const scene = new Scene(); const cast = new Cast(scene, 24); const cam = new PerspectiveCamera(55, 450 / 800, 0.1, 130); const none = (): unknown => new Proxy(() => undefined, { get: (_, k) => (k === 'visible' ? false : none()), apply: () => undefined, set: () => true })
  const view = { camera: cam, width: 450, height: 800, tier: 'high', reach: () => undefined, look: { flash: { value: 0 }, red: { value: 0 }, grey: { value: 0 } } }
  const rig = { jolt: () => undefined, punch: () => undefined, ride: (c: PerspectiveCamera, _v: unknown, p: Vector3, a: Vector3) => { c.position.copy(p); c.lookAt(a); c.updateMatrixWorld(); c.updateProjectionMatrix() } }
  const lists = new Lists(scene, cast, view as never, rig as never, () => none() as never)
  const actor = (n: string): never => ({ body: new Body(SIZE[n]!, n === 'ruler' || n === 'regent'), row: cast.seat(), mesh: { visible: true }, name: n }) as never
  const sun = (): never => ({ position: new Vector3(), target: { position: new Vector3(), updateMatrixWorld: () => undefined }, color: { set: () => undefined }, intensity: 1 }) as never
  for (const _ of lists.build(actor('ruler'), new Map([1, 2, 3].map(k => [k, actor(NAMES[k]!)])) as never, false)) void _
  const reign = new Reign(new Bus(), { ...FRESH, court: at }, 5, { lances: (at - 1) % 2 }); lists.bind(reign.bus, () => reign.joust, () => undefined); reign.open()
  const hush = { color: { set: () => undefined }, intensity: 1 } as never
  return { lists, reign, sides: () => { const me = lists as unknown as { ruler: Side; foes: Map<Court, Side> }; return [['ruler', me.ruler], [NAMES[at]!, me.foes.get(at)!]] }, step: (skill, d, memo) => { playStep(reign, { skill, decree: 0, mercy: false }, d, memo); if (reign.phase === 'P2_CLASH' && reign.joust) { if (!lists.on) lists.open(true, at); lists.update(1 / 60, reign.joust, sun(), hush, sun(), false) } } }
}
const bones = (list: string[]): Set<number> => new Set(list.map(b => court.rig.bones.indexOf(b)))
// The lance lies under the right arm: hand, arm and that side of the coat touch it, and the cape hangs there.
const HOLD = bones(['handR', 'fingR', 'tipR', 'thumbR', 'foreR', 'armR', 'clavR', 'cape', 'cape2', 'cape3']); const BEAR = bones(['handL', 'fingL', 'tipL', 'thumbL', 'foreL', 'armL', 'clavL']); const NONE = new Set<number>()

describe('on horseback', () => {
  for (const at of [1, 2, 3] as const) for (const skill of [0.2, 0.95]) it(`nothing goes through anything: court ${at}, skill ${skill}`, () => {
    const s = stage(at); const d = dice(at * 7); const memo = new Map<number, boolean>(); const bad = new Map<string, number>(); let pictures = 0; const own = new Map<string, Uint8Array>(); const mine = (n: string): Uint8Array => { let o = own.get(n); if (!o) own.set(n, o = main(n)); return o }
    for (let i = 0; i < 60 * 45 && s.reign.phase !== 'P3_VERDICT'; i++) {
      s.step(skill, d, memo); if (s.reign.phase !== 'P2_CLASH' || !s.reign.joust || i % 4) continue; pictures++
      for (const [name, q] of s.sides()) {
        if (q.fall) continue; const horse = `horse-${name}`; const H = posed(horse, q.rider.steed.m); const R = posed(name, q.actor.body.m); const hi = geometry(horse as ModelName).index!.array; const ri = geometry(name as ModelName).index!.array
        const note = (what: string, hit: number[], list: readonly string[]): void => { for (const b of new Set(hit)) { const k = `${name} ${what} ${list[b]} pass ${s.reign.joust!.pass}${process.env.SHOW ? ` until ${s.reign.joust!.until.toFixed(1)} couch ${(q.rider as unknown as { low: { c: number } }).low.c.toFixed(1)} ${s.reign.joust!.ruler.state} ${s.reign.joust!.champion.state} aim ${s.reign.joust!.aim.x.toFixed(1)},${s.reign.joust!.aim.y.toFixed(1)}` : ''}`; bad.set(k, (bad.get(k) ?? 0) + 1) } }
        const e = q.rider.lance.elements; const put = (m: number[], x: number, y: number, z: number): Vector3 => new Vector3(m[0]! * x + m[4]! * y + m[8]! * z + m[12]!, m[1]! * x + m[5]! * y + m[9]! * z + m[13]!, m[2]! * x + m[6]! * y + m[10]! * z + m[14]!)
        const g = geometry(`${q.lance.visible ? 'lance' : 'stump'}-${name}` as ModelName).getAttribute('position').array; let lo = 9; let hiZ = -9; for (let k = 2; k < g.length; k += 3) { lo = Math.min(lo, g[k]!); hiZ = Math.max(hiZ, g[k]!) }
        for (const [x, y] of [[0, 0], [0.02, 0], [-0.02, 0], [0, 0.02], [0, -0.02]] as const) { const a = put(e, x, y, lo * 0.98); const b = put(e, x, y, hiZ * 0.98); note('lance through its horse:', through(a, b, H, hi, mine(horse), NONE), HORSE); note('lance through the rider:', through(a, b, R, ri, mine(name), HOLD), court.rig.bones) }
        const f = q.rider.guard.elements; const G = geometry(`shield-${name}` as ModelName).getAttribute('position').array; let [x0, x1, y0, y1] = [9, -9, 9, -9]; for (let k = 0; k < G.length; k += 3) { x0 = Math.min(x0, G[k]!); x1 = Math.max(x1, G[k]!); y0 = Math.min(y0, G[k + 1]!); y1 = Math.max(y1, G[k + 1]!) }
        const top = y1 * 0.92; const edge = [[x0, top], [x1, top], [x1, 0], [0, y0], [x0, 0]] as const; edge.forEach(([x, y], k) => { const [u, v] = edge[(k + 1) % edge.length]!; const a = put(f, x, y, 0); const b = put(f, u, v, 0); note('shield through its horse:', through(a, b, H, hi, mine(horse), NONE), HORSE); note('shield through the rider:', through(a, b, R, ri, mine(name), BEAR), court.rig.bones) })
      }
    }
    expect(pictures).toBeGreaterThan(100); expect(bad.size, `${pictures} pictures\n${[...bad].map(([k, n]) => `${n}x ${k}`).join('\n')}`).toBe(0)
  }, 60_000)

  it('a hoof on the ground stays where it is, and none goes under it', () => {
    const v = new Vector3(); for (const scale of [1.5, 1.9]) {
      const h = new Steed(scale); h.speed = 1.5; h.snap(); const was = h.legs.map(() => new Vector3()); const on = h.legs.map(() => false); let most = 0; let low = 9; let short = 0
      for (let i = 0; i < 60 * 8; i++) { h.speed = 1.5 + 7.5 * Math.min(1, i / 240); h.z += h.speed / 60; h.update(1 / 60); h.legs.forEach((l, k) => { const bone = l.n % 2 ? (k < 2 ? 'hoofL' : 'hoofR') : k < 2 ? 'heelL' : 'heelR'; const at = (court.horse.pivots as unknown as Record<string, number[]>)[bone]!; h.point(bone, at[0]!, 0, at[2]! + 0.052, v); if (process.env.SHOW && i > 2 && l.on && on[k] && Math.hypot(v.x - was[k]!.x, v.z - was[k]!.z) > 0.006) console.log('slip', scale, h.speed.toFixed(1), k, l.phase.toFixed(2), 'tip', l.tip.toFixed(2), 'short', l.short.toFixed(3), Math.hypot(v.x - was[k]!.x, v.z - was[k]!.z).toFixed(3)); if (i > 2 && l.on && on[k]) most = Math.max(most, Math.hypot(v.x - was[k]!.x, v.z - was[k]!.z)); if (i > 2) { low = Math.min(low, v.y); short = Math.max(short, l.short) } was[k]!.copy(v); on[k] = l.on }) }
      expect(most, 'slip a picture').toBeLessThan(0.012 * scale); expect(low, 'under the ground').toBeGreaterThan(-0.03); expect(short, 'a leg too short').toBeLessThan(0.05)
    }
  })
  it('off the horse nobody holds the reins any more: the arms are those of somebody who never rode', () => {
    for (const at of [1, 2, 3] as const) {
      const s = stage(at); const d = dice(at); const memo = new Map<number, boolean>(); for (let i = 0; i < 60 * 45 && !(s.reign.phase === 'P2_CLASH' && s.reign.joust && s.reign.joust.into > 0.5); i++) s.step(0.5, d, memo)
      const names = s.sides(); expect(names.every(([, q]) => q.actor.body.mount)).toBe(true); s.lists.open(false, at)
      for (const [name, q] of names) for (const clip of ['spent', 'kneel', 'ready'] as const) {
        const b = q.actor.body; const fresh = new Body(SIZE[name]!, name === 'ruler' || name === 'regent'); for (const o of [b, fresh]) { o.x = o.y = o.z = o.yaw = 0; o.play(clip, { again: true }); for (let i = 0; i < 90; i++) o.update(1 / 60) }
        for (const bone of ['foreL', 'handL', 'handR']) { const k = court.rig.bones.indexOf(bone); expect(b.p[k]!.distanceTo(fresh.p[k]!), `${name} ${clip} ${bone}`).toBeLessThan(0.03) }
      }
    }
  }, 60_000)
  it('no joint of horse or rider jumps, from the walk to the gallop', () => {
    const s = stage(1); const d = dice(3); const memo = new Map<number, boolean>(); let before: Float32Array[] = []; let pass = -1; let worst = { v: 0, what: '' }
    for (let i = 0; i < 60 * 45 && s.reign.phase !== 'P3_VERDICT'; i++) {
      s.step(0.95, d, memo); const j = s.reign.joust; if (s.reign.phase !== 'P2_CLASH' || !j) continue; const now = s.sides().flatMap(([, q]) => [q.rider.steed.m, q.actor.body.m]).map(m => new Float32Array(m))
      if (before.length && pass === j.pass && j.into > 0.06 && !s.sides().some(([, q]) => q.fall)) now.forEach((m, k) => { const list = k % 2 ? court.rig.bones : HORSE; list.forEach((b, n) => { if (/cape|tail/.test(b)) return; let t = 0; for (const r of [0, 1, 2]) for (const c of [0, 1, 2]) t += m[n * 12 + r * 4 + c]! * before[k]![n * 12 + r * 4 + c]!; const S = Math.hypot(m[n * 12]!, m[n * 12 + 4]!, m[n * 12 + 8]!); const a = Math.acos(Math.min(1, Math.max(-1, (t / (S * S) - 1) / 2))); if (a - (/hoof|heel|past|ankle/.test(b) ? 0.25 : 0) > worst.v) worst = { v: a, what: `${k} ${b} pass ${j.pass} ${j.into.toFixed(2)}s until ${j.until.toFixed(2)}` } }) })
      before = now; pass = j.pass
    }
    expect(worst.v, `radians a picture: ${worst.what}`).toBeLessThan(0.55); expect(LISTS.lane).toBeGreaterThan(0.8)
  }, 60_000)
})
