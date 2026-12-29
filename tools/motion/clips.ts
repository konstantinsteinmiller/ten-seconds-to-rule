/** Which seconds of which recording play what. Times are seconds in the recording. */
import { Matrix4, Quaternion, Vector3 } from 'three'
import { armDir, clear, clearAll, clip as inside, grip, hold, palm } from './body.ts'
import { centre, take, places, reach, rig, V, type Cut, type Frame, type Take } from './retarget.ts'

export interface Clip extends Cut {
  /** Finds its own seam: at least this many seconds long. */
  loop?: number
  /** Length in the game (seconds the clip lasts at speed 1); marks: moments in the recording that the game waits for. */
  marks?: Record<string, number>
  yaw?: number; still?: boolean; /** both feet stay where they stand, only the weight shifts */ plant?: boolean; sword?: number
  /** Both hands on the haft. */
  two?: boolean
  /** Arms and trunk of another recording over these legs. */
  upper?: Cut; clap?: number; travel?: boolean
  /** 0 open … 1 fist, left and right. */
  fist?: [number, number]; after?: (f: Frame, k: number, i: number) => void
  /** Forwards, then back the same way. */
  bounce?: boolean; slow?: number; reverse?: boolean
  /** Points the blade: where to, and how much of it. */
  aim?: (k: number) => [Vector3, number]
  /** Leaves the ground: the feet are not pressed onto it. */
  fly?: boolean
}
const SWORD = 0.98
const RUNNER = { from: '35_17' }
const up = (from: string, a: number, more: Partial<Cut> = {}): Cut => ({ from, a, ...more })
export const CLIPS: Record<string, Clip> = {
  // ── the ruler ──
  ready: { from: '13_17', a: 6.6, b: 8.2, upper: up('02_08', 10.9), loop: 0.9, still: true, plant: true, sword: SWORD, fist: [0.6, 1] },
  cut1: { from: '13_18', a: 0.82, b: 1.9, upper: up('02_07', 3.15), marks: { hit: 1.17 }, sword: SWORD, fist: [0.6, 1] },
  cut2: { from: '14_01', a: 6.5, b: 7.5, upper: up('02_08', 4.25), marks: { hit: 6.85 }, sword: SWORD, fist: [0.6, 1] },
  cut3: { from: '13_18', a: 2.12, b: 3.2, upper: up('80_71', 6.5), marks: { hit: 2.5 }, sword: SWORD, fist: [0.7, 1] },
  parry: { from: '13_17', a: 8.4, b: 9.4, upper: up('02_07', 10.6), marks: { hit: 8.6 }, sword: SWORD, fist: [0.8, 1] },
  dash: { from: '49_04', a: 1.28, b: 1.9, still: true, sword: SWORD, fist: [0.6, 1], marks: { hit: 1.5 } },
  run: { ...RUNNER, loop: 0.5, still: true, travel: true, sword: SWORD, fist: [0.7, 1] },
  back: { from: '141_31', a: 1, b: 4.5, loop: 0.8, still: true, travel: true, sword: SWORD, fist: [0.6, 1] },
  hurt: { from: '90_18', a: 0.62, b: 0.88, bounce: true, sword: SWORD, fist: [0.4, 1], still: true },
  fall: { from: '90_18', a: 0.6, b: 2.0, fist: [0.3, 0.8] },
  rise: { from: '140_08', a: 0.9, b: 5.4, fist: [0.4, 1] },
  stand: { from: '113_21', a: 0.5, b: 8, loop: 3, still: true, sword: SWORD, fist: [0.4, 1] },
  spent: { from: '14_17', a: 11.55, b: 12.35, bounce: true, slow: 2.2, still: true, sword: SWORD, fist: [0.4, 1] },
  sit: { from: '13_04', a: 32.8, b: 38.4, loop: 3, still: true, fist: [0.5, 1] },
  sitMuse: { from: '13_05', a: 5.2, b: 9.4, loop: 2.2, still: true, fist: [0.5, 1] },
  sitPoint: { from: '13_04', a: 34, b: 35.3, upper: up('14_24', 0.75), marks: { hit: 34.5 }, still: true, fist: [0.75, 1] },
  sitGrim: { from: '14_30', a: 14.95, b: 17.2, bounce: true, slow: 1.2, still: true, fist: [0.4, 1] },
  hail: { from: '13_10', a: 4.3, b: 5.25, bounce: true, slow: 1.3, still: true, sword: SWORD, aim: () => [new Vector3(-0.12, 1, 0.22), 1], fist: [0.7, 1] },
  // ── the challengers ──
  prowl: { from: '77_16', a: 8.0, b: 10.9, loop: 1.2, still: true, fist: [0.7, 0.8] },
  creep: { from: '77_14', a: 2, b: 9, loop: 0.8, still: true, travel: true, fist: [0.7, 0.8] },
  swagger: { from: '105_33', a: 3.5, b: 9, loop: 0.8, still: true, travel: true, sword: SWORD, fist: [0.6, 1] },
  sweep: { from: '124_07', a: 7.6, b: 9.3, marks: { up: 8.05, hit: 8.52 }, sword: SWORD, fist: [1, 1] },
  sweepBack: { from: '14_01', a: 6.05, b: 7.6, upper: up('02_09', 3.45), marks: { up: 6.25, hit: 6.75 }, sword: SWORD, aim: k => [new Vector3(0.75, 0.55, 0.35), k < 0.28 ? 0.85 : Math.max(0, 0.85 - (k - 0.28) * 5)], fist: [0.7, 1] },
  claw: { from: '13_17', a: 10.05, b: 11.7, marks: { up: 10.55, hit: 10.95 }, fist: [0.8, 0.5] },
  clawBack: { from: '13_17', a: 10.05, b: 11.7, mirror: true, marks: { up: 10.55, hit: 10.95 }, fist: [0.5, 0.8] },
  crouch: { from: '118_01', a: 2.0, b: 3.12, upper: up('13_10', 0), marks: { hit: 3.1 }, still: true, fist: [1, 1] },
  leap: { from: '118_01', a: 3.12, b: 3.9, upper: up('13_10', 0.95), still: true, fist: [1, 1], fly: true },
  slam: { from: '49_02', a: 5.5, b: 6.14, upper: up('80_71', 8.42), marks: { hit: 5.62 }, still: true, fist: [1, 1] },
  paw: { from: '81_05', a: 3, b: 6, loop: 0.8, still: true, fist: [0.9, 0.9] },
  ram: { from: '81_05', a: 4, b: 10, loop: 0.8, still: true, travel: true, fist: [0.9, 0.9] },
  reel: { from: '90_18', a: 0.62, b: 1.02, bounce: true, fist: [0.3, 0.9], still: true, sword: SWORD },
  kneel: { from: '23_03', a: 2.0, b: 3.1, upper: up('143_18', 1.8), bounce: true, slow: 1.3, still: true, sword: SWORD, fist: [0.4, 1] },
  kneelDown: { from: '23_03', a: 0, b: 1.9, still: true, sword: SWORD, fist: [0.4, 1] },
  getUp: { from: '77_16', a: 5.6, b: 7.7, still: true, sword: SWORD, fist: [0.4, 1] },
  roar: { from: '54_09', a: 4.3, b: 6.2, still: true, fist: [0.2, 0.2] },
  gloat: { from: '14_17', a: 4.0, b: 9.4, still: true, loop: 3, fist: [0.2, 0.9] },
  bow: { from: '111_02', a: 0.5, b: 3.4, still: true, sword: SWORD, fist: [0.3, 1] },
  collapse: { from: '140_01', a: 0.4, b: 3.4, speed: 2.4, reverse: true, fist: [0.2, 0.8] },
  // ── the court ──
  watch1: { from: '111_28', a: 0, b: 3.4, loop: 2, still: true },
  watch2: { from: '77_02', a: 1, b: 15, loop: 5, still: true },
  watch3: { from: '140_06', a: 3, b: 16, loop: 5, still: true },
  watch4: { from: '111_28', a: 4.1, b: 5.5, bounce: true, slow: 2, still: true, fist: [0.6, 0.6] },
  watch5: { from: '113_21', a: 0, b: 11, loop: 4, still: true },
  tense: { from: '56_02', a: 3.85, b: 5.7, bounce: true, slow: 1.2, still: true, fist: [0.9, 0.9] },
  chat1: { from: '18_08', a: 9.6, b: 17, loop: 3, still: true },
  chat2: { from: '19_08', a: 2, b: 13, loop: 4, still: true },
  duck: { from: '77_09', a: 3.05, b: 8.2, speed: 1.5, still: true, marks: { hit: 3.9 } },
  cheer1: { from: '13_10', a: 0.9, b: 9, loop: 3, still: true, fist: [0.7, 0.7] },
  cheer2: { from: '14_07', a: 0.9, b: 9, loop: 3, still: true, fist: [0.2, 0.8] },
  cheer3: { from: '143_25', a: 3.1, b: 4.75, loop: 0.9, still: true, fist: [0, 0] },
  cheer4: { from: '49_02', a: 1.2, b: 3.7, upper: up('14_07', 6.2), loop: 0.8, still: true, fist: [0.9, 0.9], fly: true },
  cheer5: { from: '79_69', a: 5.4, b: 10.6, loop: 2, still: true, fist: [0.2, 0.2] },
  clap1: { from: '80_43', a: 2, b: 8, loop: 3, still: true, clap: 2.7, fist: [0, 0] },
  clap2: { from: '77_02', a: 1.5, b: 9, loop: 3, still: true, clap: 2.2, fist: [0, 0] },
  laugh1: { from: '79_70', a: 2, b: 10.5, loop: 4, still: true },
  laugh2: { from: '80_44', a: 2, b: 12, loop: 4, still: true },
  jeer1: { from: '18_10', a: 1.2, b: 6.2, loop: 1.6, still: true, fist: [0.2, 0.2] },
  jeer2: { from: '19_10', a: 0.4, b: 6.5, loop: 2, still: true, fist: [0.8, 0.8] },
  jeer3: { from: '14_24', a: 5.2, b: 9, loop: 1.5, still: true, fist: [0.8, 0.8] },
  throw: { from: '143_20', a: 2.75, b: 4.35, marks: { hit: 3.5 }, still: true, fist: [0.2, 0.8] },
  bow2: { from: '113_02', a: 0.4, b: 4.2, still: true },
  homage: { from: '23_03', a: 2.0, b: 3.1, upper: up('143_18', 1.8), bounce: true, slow: 1.6, still: true, fist: [0.6, 0.6] },
}
const near = (a: Frame, b: Frame): number => { let s = 0; for (const k of ['hips', 'spine', 'chest', 'head', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR']) s += 1 - Math.abs(a.g[k]!.dot(b.g[k]!)); return s + Math.abs(a.hips.y - b.hips.y) * 2 }
/** Cuts a take where its end fits its beginning best, and melts the last quarter second into the lead-in. */
export const loopOf = (t: Take, least: number): Take => {
  const n = t.frames.length; const min = Math.round(least * t.fps); let best = 1e9; let I = 0; let J = n - 1; const m = Math.max(2, Math.min(8, Math.round(min / 4)))
  for (let i = m; i < n - min; i++) for (let j = i + min; j < n; j++) { let c = near(t.frames[i]!, t.frames[j]!); if (i > 0 && j < n) c += 1.5 * near(t.frames[i - 1]!, t.frames[j - 1]!); c -= (j - i) * 0.00012; if (c < best) { best = c; I = i; J = j } }
  const out = t.frames.slice(I, J).map(f => ({ hips: f.hips.clone(), g: Object.fromEntries(Object.entries(f.g).map(([k, q]) => [k, q.clone()])) })); const L = out.length; const w = Math.min(m, L - 1)
  const dx = t.frames[J]!.hips.clone().sub(t.frames[I]!.hips); dx.y = 0
  for (let k = 0; k < w; k++) { const u = (k + 1) / (w + 1); const e = u * u * (3 - 2 * u); const a = out[L - w + k]!; const b = t.frames[I - w + k]!; a.hips.lerp(b.hips.clone().add(dx), e); for (const q in a.g) a.g[q]!.slerp(b.g[q]!, e) }
  return { fps: t.fps, frames: out }
}
const LEGS = /^(root|hips|leg|shin|foot|toe)/
export interface Made { take: Take; loop: boolean; marks: Record<string, number>; travel: number; fist: [number, number]; sword: number }
/** Hands that meet: palm on palm before the chest, `rate` claps a second, whole claps in every loop. */
const clapping = (t: Take, rate: number): void => {
  const n = t.frames.length; const beats = Math.round((n / t.fps) * rate)
  t.frames.forEach((f, i) => { const u = ((i / n) * beats) % 1; const open = u < 0.16 ? 0.006 : 0.006 + 0.125 * Math.sin(Math.PI * Math.min(1, (u - 0.16) / 0.84)) ** 0.8; const p = places(f); const c = new Vector3(0, 0.045, 0.425).applyQuaternion(f.g.chest!).add(p.chest!); const side = new Vector3(1, 0, 0).applyQuaternion(f.g.chest!)
    // elbows out until the arms are clear of the body, the hands together all the same
    for (let round = 0; round < 24; round++) { for (const S of ['L', 'R'] as const) { const m = S === 'L' ? 1 : -1; const lean = open * 1.6; const d = new Vector3(m * (-0.28 + lean), 0.62, 0.72).normalize(); const inward = new Vector3(-m, 0, 0); const pal = inward.clone().addScaledVector(d, -inward.dot(d)).normalize(); const th = S === 'L' ? pal.clone().cross(d) : d.clone().cross(pal); const rest = new Matrix4().makeBasis(armDir(S), palm(S), new Vector3(0, 0, 1)); const to = new Matrix4().makeBasis(d, pal, th); const q = new Quaternion().setFromRotationMatrix(to.multiply(rest.invert())).premultiply(f.g.chest!); hold(f, S, c.clone().addScaledVector(side, m * (open + 0.004)), q, 1, round ? 0.12 : 0.35) } if (round === 23 || inside(f).deep < 0.008) break; clear(f) } })
}
/** Each foot on its middle place, flat on the floor; the hips keep half their sway, the knees follow. */
const planted = (t: Take): void => {
  const n = t.frames.length; const mid = t.frames.reduce((s, f) => s.add(f.hips), new Vector3()).divideScalar(n); for (const f of t.frames) { f.hips.x += (mid.x - f.hips.x) * 0.5; f.hips.z += (mid.z - f.hips.z) * 0.5 }
  for (const S of ['L', 'R']) {
    const rest = (a: string, b: string): Vector3 => V(rig.pivots[b]!).sub(V(rig.pivots[a]!)); const thigh = rest(`leg${S}`, `shin${S}`); const shin = rest(`shin${S}`, `foot${S}`)
    const at = t.frames.reduce((s, f) => s.add(places(f)[`foot${S}`]!), new Vector3()).divideScalar(n); at.y = rig.pivots[`foot${S}`]![1]!
    const way = t.frames.reduce((s, f) => { const z = new Vector3(0, 0, 1).applyQuaternion(f.g[`foot${S}`]!); z.y = 0; return s.add(z.normalize()) }, new Vector3()); const sole = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(way.x, way.z))
    for (const f of t.frames) {
      const p = places(f); const hip = p[`leg${S}`]!; const pole = p[`shin${S}`]!.clone().sub(hip.clone().lerp(p[`foot${S}`]!, 0.5)).normalize().multiplyScalar(0.5).add(new Vector3(0, 0, 1).applyQuaternion(sole)); const k = reach(hip, at, thigh.length(), shin.length(), pole)
      const aim = (b: string, was: Vector3, to: Vector3): void => { f.g[b]!.premultiply(new Quaternion().setFromUnitVectors(was.clone().applyQuaternion(f.g[b]!).normalize(), to.normalize())) }
      aim(`leg${S}`, thigh, k.mid.clone().sub(hip)); aim(`shin${S}`, shin, k.end.clone().sub(k.mid)); f.g[`foot${S}`]!.copy(sole); f.g[`toe${S}`]!.copy(sole)
    }
  }
}
export const make = (c: Clip): Made => {
  let t = take(c)
  if (c.reverse) t.frames.reverse()
  if (c.upper) { const u = take(c.upper); const yawOf = (f: Frame): number => { const z = new Vector3(0, 0, 1).applyQuaternion(f.g.hips!); return Math.atan2(z.x, z.z) }; const n = Math.min(t.frames.length, u.frames.length); t.frames.length = n; for (let i = 0; i < n; i++) { const a = t.frames[i]!; const b = u.frames[i]!; const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yawOf(a) - yawOf(b)); for (const k in b.g) if (!LEGS.test(k)) a.g[k] = b.g[k]!.premultiply(q) } }
  if (c.bounce) { const s = c.slow ?? 1; const n = t.frames.length; const N = Math.round((n - 1) * s); const at = (x: number): Frame => { const i = Math.min(n - 2, Math.floor(x)); const a = t.frames[i]!; const b = t.frames[i + 1]!; return { hips: a.hips.clone().lerp(b.hips, x - i), g: Object.fromEntries(Object.entries(a.g).map(([k, q]) => [k, q.clone().slerp(b.g[k]!, x - i)])) } }; const list: Frame[] = []; for (let i = 0; i < N * 2; i++) { const u = i / (N * 2); list.push(at((1 - Math.cos(u * Math.PI * 2)) / 2 * (n - 1.001))) } t = { fps: t.fps, frames: list } }
  if (c.loop) t = loopOf(t, c.loop)
  const n = t.frames.length; const first = t.frames[0]!.hips.clone(); const last = t.frames[n - 1]!.hips; const travel = c.travel ? Math.hypot(last.x - first.x, last.z - first.z) * (n / Math.max(1, n - 1)) : 0
  centre(t, { still: c.still, yaw: c.yaw })
  if (c.still && !c.travel && c.loop) { const m = t.frames.reduce((s, f) => s.add(f.hips), new Vector3()).divideScalar(n); for (const f of t.frames) { f.hips.x -= m.x; f.hips.z -= m.z } }
  if (c.plant) planted(t)
  if (c.clap) clapping(t, c.clap)
  if (c.after) t.frames.forEach((f, i) => c.after!(f, i / Math.max(1, n - 1), i))
  if (c.aim) t.frames.forEach((f, i) => { const [to, w] = c.aim!(i / Math.max(1, n - 1)); if (w <= 0) return; const z = new Vector3(0, 0, 1).applyQuaternion(f.g.handR!); const q = new Quaternion().slerp(new Quaternion().setFromUnitVectors(z, to.clone().normalize()), w); for (const b of ['handR', 'fingR', 'tipR', 'thumbR']) f.g[b]!.premultiply(q) })
  if (c.two) t.frames.forEach(f => { const p = places(f); const g = grip('R').applyQuaternion(f.g.handR!).add(p.handR!); const z = new Vector3(0, 0, 1).applyQuaternion(f.g.handR!); hold(f, 'L', g.addScaledVector(z, -0.115), f.g.handR!.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.35))) })
  if (!c.clap) clearAll(t, c.sword ?? 0, !!c.loop || !!c.bounce)
  if (c.two) t.frames.forEach(f => { const p = places(f); const g = grip('R').applyQuaternion(f.g.handR!).add(p.handR!); const z = new Vector3(0, 0, 1).applyQuaternion(f.g.handR!); hold(f, 'L', g.addScaledVector(z, -0.115)) })
  const marks: Record<string, number> = {}; for (const [k, v] of Object.entries(c.marks ?? {})) marks[k] = (v - (c.a ?? 0)) / (c.speed ?? 1)
  return { take: t, loop: !!c.loop || !!c.bounce, marks, travel, fist: c.fist ?? [0.35, 0.35], sword: c.sword ?? 0 }
}
