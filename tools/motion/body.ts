/** What an arm, a hand or a blade must keep out of: the body as round limbs, in figure metres. Used when the clips are made and again by the test. */
import { Quaternion, Vector3 } from 'three'
import { places, reach, rig, V, type Frame, type Take } from './retarget.ts'

const P = rig.pivots
export const FORE = V(P.handL!).sub(V(P.foreL!)).length(); export const UPPER = V(P.foreL!).sub(V(P.armL!)).length()
const dirL = V(rig.armDir); const dirR = new Vector3(-dirL.x, dirL.y, 0); const palmL = V(rig.palm); const palmR = new Vector3(-palmL.x, palmL.y, 0)
export const armDir = (S: string): Vector3 => (S === 'L' ? dirL : dirR); export const palm = (S: string): Vector3 => (S === 'L' ? palmL : palmR)
/** Where a fist holds a haft, seen from the hand bone. */
export const grip = (S: string): Vector3 => armDir(S).clone().multiplyScalar(0.06).addScaledVector(palm(S), 0.036)
interface Round { a: Vector3; b: Vector3; r: number; name: string }
/** The body at a frame. The trunk is flat: it is made of a pair of round limbs side by side. */
export const trunk = (f: Frame, p = places(f)): Round[] => {
  const on = (bone: string, at: string, x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).applyQuaternion(f.g[bone]!).add(p[at]!); const o: Round[] = []
  for (const s of [-1, 1]) { o.push({ a: on('hips', 'hips', s * 0.05, -0.06, 0.018), b: on('spine', 'spine', s * 0.045, 0.05, 0.022), r: 0.162, name: 'belly' }, { a: on('spine', 'spine', s * 0.045, 0.05, 0.022), b: on('chest', 'chest', s * 0.06, 0.07, 0.028), r: 0.162, name: 'chest' }) }
  o.push({ a: on('head', 'head', 0, 0.09, 0.03), b: on('head', 'head', 0, 0.26, 0), r: 0.185, name: 'head' })
  for (const S of ['L', 'R']) { o.push({ a: p[`leg${S}`]!, b: p[`shin${S}`]!, r: 0.085, name: `thigh${S}` }, { a: p[`shin${S}`]!, b: p[`foot${S}`]!, r: 0.085, name: `shin${S}` }) }
  return o
}
const near = (q: Vector3, c: Round): { d: number; out: Vector3 } => { const ab = c.b.clone().sub(c.a); const t = Math.max(0, Math.min(1, q.clone().sub(c.a).dot(ab) / ab.lengthSq())); const o = q.clone().sub(c.a.clone().addScaledVector(ab, t)); const l = o.length(); return { d: l - c.r, out: l > 1e-6 ? o.divideScalar(l) : new Vector3(1, 0, 0) } }
export interface Probe { at: Vector3; r: number; hand: boolean }
export const armProbes = (f: Frame, S: string, p = places(f)): Probe[] => {
  const e = p[`fore${S}`]!; const w = p[`hand${S}`]!; const h = new Vector3().copy(armDir(S)).applyQuaternion(f.g[`hand${S}`]!)
  return [0.35, 0.7, 1].map(k => ({ at: e.clone().lerp(w, k), r: 0.076 + 0.006 * k, hand: false })).concat([0.05, 0.1].map(k => ({ at: w.clone().addScaledVector(h, k), r: 0.056, hand: true })))
}
export const blade = (f: Frame, long: number, p = places(f)): Vector3[] => { const g = grip('R').applyQuaternion(f.g.handR!).add(p.handR!); const z = new Vector3(0, 0, 1).applyQuaternion(f.g.handR!); return [0.22, 0.38, 0.55, 0.75, 1].map(k => g.clone().addScaledVector(z, k * long)) }
/** How deep the worst place is inside the body (figure metres, > 0: clipping). */
export const clip = (f: Frame, sword = 0): { deep: number; what: string } => {
  const p = places(f); const T = trunk(f, p); let deep = -1; let what = ''
  const see = (d: number, w: string): void => { if (-d > deep) { deep = -d; what = w } }
  for (const S of ['L', 'R']) for (const q of armProbes(f, S, p)) for (const c of T) see(near(q.at, c).d - q.r, `${q.hand ? 'hand' : 'arm'}${S}-${c.name}`)
  if (sword) for (const q of blade(f, sword, p)) { for (const c of T) see(near(q, c).d - 0.02, `blade-${c.name}`); see(q.y - 0.01, 'blade-floor') }
  return { deep, what }
}
const turnTo = (f: Frame, bones: string[], pivot: Vector3, from: Vector3, to: Vector3, k = 1): void => { const a = from.clone().sub(pivot).normalize(); const b = to.clone().sub(pivot).normalize(); const q = new Quaternion().slerp(new Quaternion().setFromUnitVectors(a, b), k); for (const n of bones) f.g[n]!.premultiply(q) }
const HAND = (S: string): string[] => ['hand', 'fing', 'tip', 'thumb'].map(n => n + S)
/** Swings the arms (and the blade) out of the body, a little per round. */
export const clear = (f: Frame, sword = 0, rounds = 14): void => {
  for (let i = 0; i < rounds; i++) {
    let moved = false
    for (const S of ['L', 'R']) {
      const p = places(f); const T = trunk(f, p); let worst = 0.0005; let hit: { q: Probe; out: Vector3 } | null = null
      for (const q of armProbes(f, S, p)) for (const c of T) { const n = near(q.at, c); const d = q.r - n.d; if (d > worst) { worst = d; hit = { q, out: n.out } } }
      if (hit) { moved = true; const out = hit.out.clone(); if (hit.q.at.y > p[`arm${S}`]!.y) out.y *= 0.3; turnTo(f, [`arm${S}`, `fore${S}`, ...HAND(S)], p[`arm${S}`]!, hit.q.at, hit.q.at.clone().addScaledVector(out.normalize(), worst * 1.05), 1) }
    }
    if (sword) { const p = places(f); const T = trunk(f, p); let worst = 0.0005; let hit: { at: Vector3; out: Vector3 } | null = null; for (const q of blade(f, sword, p)) { for (const c of T) { const n = near(q, c); const d = 0.022 - n.d; if (d > worst) { worst = d; hit = { at: q, out: n.out } } } const d = 0.014 - q.y; if (d > worst) { worst = d; hit = { at: q, out: new Vector3(0, 1, 0) } } } if (hit) { moved = true; turnTo(f, HAND('R'), p.handR!, hit.at, hit.at.clone().addScaledVector(hit.out, worst * 1.05)) } }
    if (!moved) return
  }
}
/** Clears a whole take, then spreads each correction over its neighbours so that nothing jerks. */
export const clearAll = (t: Take, sword = 0, loop = false): void => {
  const names = ['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR']; const n = t.frames.length
  for (let pass = 0; pass < 3; pass++) {
    const fix = t.frames.map(f => { const was: Record<string, Quaternion> = {}; for (const k of names) was[k] = f.g[k]!.clone(); clear(f, sword); const d: Record<string, Quaternion> = {}; for (const k of names) { d[k] = f.g[k]!.clone().multiply(was[k]!.clone().invert()); if (d[k]!.w < 0) d[k]!.set(-d[k]!.x, -d[k]!.y, -d[k]!.z, -d[k]!.w) } return { d, was } })
    const R = pass === 2 ? 1 : 4
    t.frames.forEach((f, i) => { for (const k of names) { const s = new Quaternion(0, 0, 0, 0); let W = 0; for (let j = -R; j <= R; j++) { const m = loop ? (i + j + n) % n : Math.max(0, Math.min(n - 1, i + j)); const q = fix[m]!.d[k]!; const big = 1 + 60 * (1 - q.w); const w = (R + 1 - Math.abs(j)) * big; s.set(s.x + q.x * w, s.y + q.y * w, s.z + q.z * w, s.w + q.w * w); W += w } void W; s.normalize(); f.g[k]!.copy(fix[i]!.was[k]!).premultiply(s) } for (const S of ['L', 'R']) for (const b of ['fing', 'tip', 'thumb']) f.g[b + S]!.copy(f.g[`hand${S}`]!) })
  }
  for (const f of t.frames) clear(f, sword, 6)
}
/** The arm bent so that its hand's grip comes to a place, the hand turned as asked. */
export const hold = (f: Frame, S: 'L' | 'R', goal: Vector3, turn?: Quaternion, k = 1, lower = 0.35): void => {
  const p = places(f); if (turn) f.g[`hand${S}`]!.slerp(turn, k); const wrist = goal.clone().sub(grip(S).applyQuaternion(f.g[`hand${S}`]!)); const to = p[`hand${S}`]!.clone().lerp(wrist, k); const s = p[`arm${S}`]!
  const pole = p[`fore${S}`]!.clone().sub(s.clone().lerp(p[`hand${S}`]!, 0.5)).normalize().add(new Vector3(S === 'L' ? 0.25 : -0.25, -lower, 0).applyQuaternion(f.g.chest!)); const r = reach(s, to, UPPER, FORE, pole)
  const aim = (n: string, dir: Vector3): void => { const now = armDir(S).clone().applyQuaternion(f.g[n]!); f.g[n]!.premultiply(new Quaternion().setFromUnitVectors(now, dir.normalize())) }
  aim(`arm${S}`, r.mid.clone().sub(s)); aim(`fore${S}`, r.end.clone().sub(r.mid)); for (const b of ['fing', 'tip', 'thumb']) f.g[b + S]!.copy(f.g[`hand${S}`]!)
}
