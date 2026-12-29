import { Quaternion, Vector3 } from 'three'
import court from './court.json'

/**
 * A horse that walks, trots, canters and gallops, and goes from one to the next as a horse does.
 *
 * What is known about gaits is written down here (order and length of the footfalls, how often a leg swings, when the trunk rises and
 * rocks, what the neck does against it); the picture follows from it. A hoof on the ground is nailed to the ground and the leg is bent to
 * fit, so no hoof ever slides, whatever the speed does meanwhile. Checked against Muybridge's plates (tools/motion/gait.mjs draws the same sheets).
 *
 * Lengths are the riders' own metres (a horse is drawn at its rider's scale); it faces +z, its left is +x.
 */
export const HORSE = court.horse.bones; export const HORSE_COUNT = HORSE.length
const index = Object.fromEntries(HORSE.map((b, i) => [b, i])) as Record<string, number>
const PIVOT = HORSE.map(b => new Vector3(...((court.horse.pivots as unknown as Record<string, [number, number, number]>)[b]!)))
const at = (b: string): Vector3 => PIVOT[index[b]!]!
const PARENT = HORSE.map(b => (court.horse.parents as Record<string, string>)[b]).map(p => (p ? index[p]! : -1))

/** Stand, walk, trot, canter (on the right lead), gallop. */
const SPEED = [0, 0.95, 2.3, 3.7, 5.7]
/** Strides a second at those speeds, and at a flat-out 7.5. */
const RATE: [number, number][] = [[0, 0.62], [0.95, 0.96], [2.3, 1.42], [3.7, 1.74], [5.7, 2.06], [7.6, 2.3]]
interface Gait { /** when each hoof lands, in strides: hind left, fore left, hind right, fore right */ off: number[]; /** share of the stride it stays on the ground */ stand: [number, number]; /** how high it swings */ high: [number, number]; knee: number; /** twice a stride: the trunk over the legs */ two: number; /** once a stride: it rocks */ one: [number, number]; tuck: number; neck: number; nod2: number; nod1: number; low: number; roll: number }
const GAITS: Gait[] = [
  { off: [0, 0.25, 0.5, 0.75], stand: [0.7, 0.7], high: [0.045, 0.04], knee: 0.6, two: 0, one: [0, 0], tuck: 0, neck: 0, nod2: 0, nod1: 0, low: 0, roll: 0 },
  { off: [0, 0.25, 0.5, 0.75], stand: [0.62, 0.62], high: [0.075, 0.06], knee: 1.05, two: 0.011, one: [0, 0], tuck: 0, neck: 0.05, nod2: 0.05, nod1: 0, low: 0.012, roll: 0.022 },
  { off: [-0.125, 0.375, 0.375, 0.875], stand: [0.42, 0.42], high: [0.12, 0.095], knee: 1.35, two: -0.024, one: [0, 0], tuck: 0, neck: 0.02, nod2: 0.012, nod1: 0, low: 0.016, roll: 0.012 },
  { off: [0.115, 0.415, 0.385, 0.635], stand: [0.35, 0.36], high: [0.13, 0.11], knee: 1.4, two: 0, one: [0.036, 0.032], tuck: 0.1, neck: 0.1, nod2: 0, nod1: 0.085, low: 0.022, roll: 0.012 },
  { off: [0.145, 0.505, 0.255, 0.645], stand: [0.235, 0.245], high: [0.16, 0.145], knee: 1.6, two: 0, one: [0.034, 0.036], tuck: 0.17, neck: 0.3, nod2: 0, nod1: 0.1, low: 0.04, roll: 0.008 },
]
const mixed = (a: number, b: number, t: number): number => a + (b - a) * t
const ease = (t: number): number => t * t * (3 - 2 * t)
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))
const line = (t: [number, number][], x: number): number => { for (let i = 1; i < t.length; i++) if (x <= t[i]![0]) { const [a, b] = [t[i - 1]!, t[i]!]; return mixed(a[1], b[1], (x - a[0]) / (b[0] - a[0])) } return t.at(-1)![1] }
/** A soft curve through (place, value) points. */
const curve = (k: readonly [number, number][], x: number): number => { let i = 1; while (i < k.length - 1 && x > k[i]![0]) i++; const [a, b] = [k[i - 1]!, k[i]!]; const h = b[0] - a[0]; const t = clamp((x - a[0]) / h, 0, 1); const m = (j: number): number => (j <= 0 || j >= k.length - 1 ? 0 : (k[j + 1]![1] - k[j - 1]![1]) / (k[j + 1]![0] - k[j - 1]![0])); const [u, v] = [m(i - 1) * h, m(i) * h]; const [t2, t3] = [t * t, t * t * t]; return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * u + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * v }
/** How far a hoof is tipped on its toe while it swings: off the ground, folded, stretched ahead with the toe a little up, flat. */
const FOLD: readonly [number, number][] = [[0, 0.72], [0.28, 1.45], [0.55, 1.05], [0.84, -0.1], [1, 0]]
/** How the knee (of a foreleg) folds while the leg swings. */
const KNEE: readonly [number, number][] = [[0, 0.16], [0.36, 1], [0.66, 0.5], [0.88, 0.03], [1, 0]]

type P2 = [number, number] // height, ahead
const turn = (v: P2, a: number): P2 => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)]
const flat = (a: Vector3, b: Vector3): P2 => [b.y - a.y, b.z - a.z]
interface Bones { top: number; mid: number; low: number; past: number; hoof: number }
class Leg {
  readonly i: Bones; readonly fore: boolean; readonly A: P2; readonly B: P2; readonly C: P2; readonly P: P2; /** toe seen from the hoof's joint */ readonly T: P2; readonly x: number; readonly home: Vector3
  /** hind legs: stifle and hock bend together; from the length of the leg to that bend */
  private readonly bend: number[] = []; private readonly from = -0.62; private readonly step = 0.04
  /** The heel comes up before its time when the leg gets too short for the place it stands on. */ early = 0; on = true; /** where the toe is nailed down */ readonly toe = new Vector3(); readonly lift = new Vector3(); /** phase at which it left the ground */ left = 0; phase = 0; swing = 0; load = 0; tip = 0; /** how far the leg was too short for its place, for the tests */ short = 0
  constructor(names: [string, string, string, string, string], readonly n: number) {
    const [top, mid, low, past, hoof] = names; this.fore = top.startsWith('arm'); this.i = { top: index[top]!, mid: index[mid]!, low: index[low]!, past: index[past]!, hoof: index[hoof]! }; this.x = at(top).x
    this.A = flat(at(top), at(mid)); this.B = flat(at(mid), at(low)); this.C = flat(at(low), at(past)); this.P = flat(at(past), at(hoof)); this.T = [-at(hoof).y, 0.052]; this.home = new Vector3(at(hoof).x, 0, at(hoof).z + 0.052)
    for (let k = 0; k < 70; k++) this.bend.push(this.reach(this.from + k * this.step))
  }
  private reach(b: number): number { const q = this.chain(b); return Math.hypot(...q[2]) }
  /** Hind leg bent by b: stifle, hock and fetlock seen from the hip, in the leg's own plane. */
  private chain(b: number): [P2, P2, P2] { const s = this.A; const h = turn(this.B, b); const f = turn(this.C, b * 0.06); return [s, [s[0] + h[0], s[1] + h[1]], [s[0] + h[0] + f[0], s[1] + h[1] + f[1]]] }
  /** Turns of the three long bones so that the fetlock is at `to` (from the hip or shoulder joint). `fold`: how far the knee would like to bend. */
  solve(to: P2, fold: number): [number, number, number] {
    const d = Math.hypot(...to); const want = Math.atan2(to[1], -to[0]); this.short = 0
    if (!this.fore) {
      const t = this.bend; const D = Math.min(d, t[0]!); this.short = d - D; let k = 0; while (k < t.length - 2 && t[k + 1]! > D) k++; const b = this.from + (k + clamp((t[k]! - D) / (t[k]! - t[k + 1]!), 0, 1)) * this.step
      const f = this.chain(b)[2]; const a = want - Math.atan2(f[1], -f[0]); return [-a, -a + b, -a + b * 0.06]
    }
    const [a, b, c] = [Math.hypot(...this.A), Math.hypot(...this.B), Math.hypot(...this.C)]
    // Never so folded that the hoof is out of reach; the elbow keeps a bend.
    const need = clamp(d - a * 0.93, Math.abs(b - c), b + c); const most = Math.acos(clamp((need * need - b * b - c * c) / (2 * b * c), -1, 1)); const k = most - Math.log(1 + Math.exp((most - fold) * 14)) / 14; const knee = Math.max(0, k)
    const e = Math.sqrt(b * b + c * c + 2 * b * c * Math.cos(knee)); const D = Math.min(d, (a + e) * 0.9985); this.short = d - D
    // the upper arm points back, the elbow behind the line from the shoulder to the fetlock
    const up = Math.acos(clamp((a * a + D * D - e * e) / (2 * a * D), -1, 1)); const armAt = want - up; const ex: P2 = [-Math.cos(armAt) * a, Math.sin(armAt) * a]; const fx: P2 = [-Math.cos(want) * D, Math.sin(want) * D]; const ef = Math.atan2(fx[1] - ex[1], -(fx[0] - ex[0]))
    // of the bend, so much turns the forearm ahead, the rest the cannon back
    const ahead = Math.asin(clamp((c * Math.sin(knee)) / e, -1, 1)); const foreAt = ef + ahead; const canAt = foreAt - knee
    return [-(armAt - Math.atan2(this.A[1], -this.A[0])), -(foreAt - Math.atan2(this.B[1], -this.B[0])), -(canAt - Math.atan2(this.C[1], -this.C[0]))]
  }
}
const [qa, qb] = [new Quaternion(), new Quaternion()]; const [va, vb] = [new Vector3(), new Vector3()]; const X = new Vector3(1, 0, 0); const Y = new Vector3(0, 1, 0); const Z = new Vector3(0, 0, 1)
const TAU = Math.PI * 2; const BOW = { down: 0.34, side: 0.27 }

export class Steed {
  x = 0; y = 0; z = 0; yaw = 0
  /** Metres a second in the hall (or the lists). */
  speed = 0
  /** Where in its stride it is. */
  phase = 0; gait = 0
  /** Thrown off its stride by a blow (0..1, dies away), reined back. */
  shock = 0
  /** Neck down and a little to the right, out of the way of a couched lance (0..1). */
  bow = 0
  readonly g = HORSE.map(() => new Quaternion()); readonly p = HORSE.map(() => new Vector3()); readonly m = new Float32Array(HORSE_COUNT * 12)
  readonly legs = [new Leg(['thighL', 'gaskL', 'hockL', 'ankleL', 'heelL'], 0), new Leg(['armL', 'foreL', 'cannonL', 'pastL', 'hoofL'], 1), new Leg(['thighR', 'gaskR', 'hockR', 'ankleR', 'heelR'], 2), new Leg(['armR', 'foreR', 'cannonR', 'pastR', 'hoofR'], 3)]
  /** A hoof lands: which one, how hard. */
  onStep: (leg: number, v: number) => void = () => {}
  private t = Math.random() * 9; private fresh = true; private readonly tail = { a: 0.1, v: 0, b: 0.05, w: 0, s: 0, u: 0 }; private readonly was = new Vector3()
  constructor(readonly scale: number) {}
  /** The next picture stands where it is put, all four hooves under it. */
  snap(phase = 0.12): void { this.fresh = true; this.phase = phase }

  private blend(v: number): { a: Gait; b: Gait; k: number } { let i = 0; while (i < 3 && v > SPEED[i + 1]!) i++; const u = clamp((v - SPEED[i]!) / (SPEED[i + 1]! - SPEED[i]!), 0, 1); this.gait = i + u; return { a: GAITS[i]!, b: GAITS[i + 1]!, k: ease(u) } }

  update(dt: number): void {
    const S = this.scale; const v = this.speed / S; this.t += dt; this.shock *= Math.exp(-dt * 3.2)
    const { a, b, k } = this.blend(v); const of = (f: (g: Gait) => number): number => mixed(f(a), f(b), k)
    const rate = line(RATE, v); if (v > 0.02) this.phase += dt * rate
    const fx = Math.sin(this.yaw); const fz = Math.cos(this.yaw); const place = (q: Vector3, out: Vector3): Vector3 => out.set(this.x + (q.x * fz + q.z * fx) * S, this.y + q.y * S, this.z + (-q.x * fx + q.z * fz) * S)
    // ── the hooves ──
    for (const l of this.legs) {
      const stand = of(g => g.stand[l.fore ? 0 : 1]!); const p = this.phase - of(g => g.off[l.n]!); const was = l.phase; l.phase = p - Math.floor(p); const far = v * (stand / rate) * (l.fore ? 0.5 : 0.51)
      if (this.fresh) { l.on = true; place(va.copy(l.home), l.toe) } else if (l.on && l.phase >= stand && v > 0.05) { l.on = false; l.left = l.phase; l.lift.copy(l.toe) } else if (!l.on && l.phase < was) { l.on = true; l.early = 0; l.toe.y = this.y; this.onStep(l.n, this.speed) }
      if (l.on) { l.swing = 0; const u = clamp(l.phase / stand, 0, 1); l.load += (Math.sin(Math.PI * Math.min(1, u * 1.08)) - l.load) * (this.fresh ? 1 : 1 - Math.exp(-dt * 40)); if (l.short > 0.002 && u > 0.35) l.early = Math.min(0.72, l.early + dt * (4 + l.short * 500)); l.tip = v > 0.05 ? Math.max(l.early, 0.72 * ease(clamp((u - 0.74) / 0.26, 0, 1)) * clamp(v / 0.6, 0, 1)) : 0; continue }
      const s = l.swing = clamp((l.phase - l.left) / Math.max(1e-3, 1 - l.left), 0, 1); l.load *= Math.exp(-dt * 40)
      // Where it will land: half its time on the ground ahead of its place under the trunk.
      const rest = (1 - l.phase) / rate; const long = (1 - l.left) / rate; const to = place(va.set(l.home.x * mixed(1, 0.72, clamp(v / 6, 0, 1)), 0, l.home.z + far + v * rest), vb); const m0 = v * S * long * 0.62; const m1 = v * S * long * 0.2; const [s2, s3] = [s * s, s * s * s]; const [h1, h2, h3, h4] = [2 * s3 - 3 * s2 + 1, s3 - 2 * s2 + s, -2 * s3 + 3 * s2, s3 - s2]
      l.toe.set(l.lift.x * h1 + to.x * h3 + fx * (m0 * h2 + m1 * h4), 0, l.lift.z * h1 + to.z * h3 + fz * (m0 * h2 + m1 * h4)); const bump = 6.75 * s * (1 - s) * (1 - s) * 0.55 + 4 * s * (1 - s) * 0.45; l.toe.y = this.y + of(g => g.high[l.fore ? 0 : 1]!) * bump * S; l.tip = curve(FOLD, s) * mixed(0.62, 1, clamp(v / 3, 0, 1)); if (s < 0.28) l.tip = Math.max(l.tip, 0.72 * clamp(v / 0.6, 0, 1))
    }
    // ── the trunk over them ──
    const stand = of(g => g.stand[0]); const c = (l: Leg, n: number): number => Math.cos(n * TAU * (l.phase - stand / 2)); const [HL, FL, HR, FR] = this.legs as [Leg, Leg, Leg, Leg]; const go = clamp(v / 0.5, 0, 1)
    const two = of(g => g.two) * go; const front = two * (c(FL, 2) + c(FR, 2)) / 2 - of(g => g.one[0]) * (c(FL, 1) + c(FR, 1)) / 2; const back = two * (c(HL, 2) + c(HR, 2)) / 2 - of(g => g.one[1]) * (c(HL, 1) + c(HR, 1)) / 2
    const breath = Math.sin(this.t * 1.5) * 0.0022; const rear = this.shock; const pitch = Math.asin(clamp((back - front) / 0.62, -0.3, 0.3)) - rear * 0.16; const roll = of(g => g.roll) * go * (c(HL, 1) + c(FL, 1) - c(HR, 1) - c(FR, 1)) / 4
    const { g, p } = this; const yaw = qa.setFromAxisAngle(Y, this.yaw); g[0]!.copy(yaw); p[0]!.set(this.x, this.y, this.z)
    const B = index.barrel!; g[B]!.copy(yaw).multiply(qb.setFromAxisAngle(X, pitch)).multiply(qb.setFromAxisAngle(Z, roll)); p[B]!.copy(at('barrel')).setY(at('barrel').y - of(g => g.low) + (front + back) / 2 + breath + rear * 0.03).multiplyScalar(S).applyQuaternion(yaw).add(p[0]!)
    const child = (n: string, x: number, z = 0, y = 0): void => { const i = index[n]!; const o = PARENT[i]!; g[i]!.copy(g[o]!).multiply(qb.setFromAxisAngle(Y, y)).multiply(qb.setFromAxisAngle(X, x)).multiply(qb.setFromAxisAngle(Z, z)); p[i]!.copy(PIVOT[i]!).sub(PIVOT[o]!).multiplyScalar(S).applyQuaternion(g[o]!).add(p[o]!) }
    const land = (Math.cos(TAU * HL.phase) + Math.cos(TAU * HR.phase)) / 2; const tuck = of(g => g.tuck) * land; child('pelvis', -tuck - rear * 0.12); child('chest', of(g => g.tuck) * 0.3 * land - pitch * 0.25)
    const down = (c(FL, 1) + c(FR, 1)) / 2; const twice = (c(FL, 2) + c(FR, 2)) / 2; const idle = (1 - go) * (Math.sin(this.t * 0.55) * 0.05 + Math.sin(this.t * 0.23 + 2) * 0.04)
    const neck = of(g => g.neck) + of(g => g.nod2) * twice * go + of(g => g.nod1) * down - pitch * 0.7 + idle - rear * 0.35 * (1 - this.bow) + this.bow * BOW.down; const off = -this.bow * BOW.side; child('neck', neck * 0.62, 0, off + (1 - go) * Math.sin(this.t * 0.31) * 0.1); child('neck2', neck * 0.38, 0, off * 0.8 + (1 - go) * Math.sin(this.t * 0.31 - 0.4) * 0.12)
    child('head', -neck * 0.72 - pitch * 0.2 - of(g => g.nod1) * down * 0.35 + idle * 0.5 + rear * 0.25 * (1 - this.bow) - 0.1 * clamp((v - 3) / 3, 0, 1))
    this.swish(dt, v, child); this.fresh = false
    // ── the legs, bent to fit ──
    for (const l of this.legs) {
      const i = l.i; const up = PARENT[i.top]!; p[i.top]!.copy(PIVOT[i.top]!).sub(PIVOT[up]!).multiplyScalar(S).applyQuaternion(g[up]!).add(p[up]!)
      // everything else in the horse's own frame: y up, z ahead, metres of its own
      const rel = va.copy(l.toe).sub(p[i.top]!).divideScalar(S); const z0 = rel.x * fx + rel.z * fz; const x0 = rel.x * fz - rel.z * fx
      const hoof = turn([-l.T[0], -l.T[1]], l.tip); const soft = l.load * mixed(0.1, 0.42, clamp(v / 5, 0, 1)); const past = l.tip * (l.on ? 0.62 : 0.86) - soft; const fet = turn([-l.P[0], -l.P[1]], past)
      // The shoulder blade carries the leg's upper joint along, forwards and back.
      const glide = l.fore ? clamp((z0 - (l.home.z - PIVOT[i.top]!.z)) * 0.3, -0.13, 0.13) : 0; if (glide) p[i.top]!.addScaledVector(vb.set(fx, 0, fz), glide * S).addScaledVector(Y, (Math.abs(glide) * 0.12) * S)
      const to: P2 = [rel.y + hoof[0] + fet[0] - Math.abs(glide) * 0.12, z0 + hoof[1] + fet[1] - glide]; const lat = Math.atan2(x0 - (l.home.x - PIVOT[i.top]!.x) * 0.5, -to[0]); const fold = l.fore ? of(q => q.knee) * curve(KNEE, l.on ? 0 : l.swing) * (l.on ? 0 : 1) : 0
      const [r1, r2, r3] = l.solve([to[0] / Math.cos(lat), to[1]], fold); const side = qb.setFromAxisAngle(Z, lat); const base = new Quaternion().copy(yaw).multiply(side)
      const put = (n: number, parent: number, a: number): void => { g[n]!.copy(base).multiply(qb.setFromAxisAngle(X, a)); if (n !== i.top) p[n]!.copy(PIVOT[n]!).sub(PIVOT[parent]!).multiplyScalar(S).applyQuaternion(g[parent]!).add(p[parent]!) }
      put(i.top, up, r1); put(i.mid, i.top, r2); put(i.low, i.mid, r3); put(i.past, i.low, past); put(i.hoof, i.past, l.tip); if (l.on) g[i.hoof]!.copy(yaw).multiply(qb.setFromAxisAngle(X, l.tip))
    }
    this.write()
  }
  /** The tail hangs, streams behind when it goes fast, and swings with the haunches. */
  private swish(dt: number, v: number, child: (n: string, x: number, z?: number) => void): void {
    const q = this.tail; const d = Math.min(dt, 0.033); const up = this.p[index.pelvis!]!; const rise = this.fresh ? 0 : clamp((up.y - this.was.y) / Math.max(dt, 1e-3), -1.5, 1.5); this.was.copy(up)
    const goal = 0.08 + clamp(v / 6, 0, 1.2) * 0.95 - rise * 0.22; const side = Math.sin(this.t * 1.3) * 0.12 * (1 - clamp(v / 4, 0, 1)) + Math.sin(this.phase * TAU) * 0.07
    if (this.fresh) { q.a = goal; q.b = goal * 0.2; q.v = q.w = q.u = 0; q.s = side } else { q.v += ((goal - q.a) * 70 - q.v * 9) * d; q.a += q.v * d; q.w += ((goal * 0.2 - q.v * 0.05 - q.b) * 60 - q.w * 7) * d; q.b += q.w * d; q.u += ((side - q.s) * 50 - q.u * 6) * d; q.s += q.u * d }
    child('tail', clamp(q.a, 0, 1.35), q.s); child('tail2', q.b - q.a * 0.1, q.s * 0.7); child('tail3', q.b * 1.2 - q.a * 0.15, q.s * 0.6)
  }
  private write(): void {
    const { g, p, m } = this; const S = this.scale
    for (let i = 0; i < HORSE_COUNT; i++) { const { x, y, z, w } = g[i]!; const P = PIVOT[i]!; const q = p[i]!; const a = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]; const o = i * 12; for (let r = 0; r < 3; r++) { const [A, B, C] = [a[r * 3]!, a[r * 3 + 1]!, a[r * 3 + 2]!]; m[o + r * 4] = A * S; m[o + r * 4 + 1] = B * S; m[o + r * 4 + 2] = C * S; m[o + r * 4 + 3] = q.getComponent(r) - (A * P.x + B * P.y + C * P.z) * S } }
  }
  /** Where a point of a bone (as modelled) is now. */
  point(bone: string, x: number, y: number, z: number, out: Vector3): Vector3 { const i = index[bone]!; return out.set(x, y, z).sub(PIVOT[i]!).multiplyScalar(this.scale).applyQuaternion(this.g[i]!).add(this.p[i]!) }
  turn(bone: string): Quaternion { return this.g[index[bone]!]! }
}
