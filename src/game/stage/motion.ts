import { Quaternion, Vector3 } from 'three'
import type { Blade } from './blade'
import court from './court.json'
import data from './motion.json'

/** Recorded human movement (see README), carried over to our skeleton by tools/motion. This file plays it: blends, gaze, turned hips, fists and the cape. */
export type ClipName = keyof typeof data.clips
interface Clip { at: number; n: number; fps: number; loop: boolean; wide: number; fist: number[]; travel?: number; marks?: Record<string, number>; blade?: boolean }
const CLIPS = data.clips as unknown as Record<ClipName, Clip>
let bin = new Int16Array(0)
export const setMotion = (b: ArrayBuffer): void => { bin = new Int16Array(b) }
export const loadMotion = async (): Promise<void> => { const r = await fetch('./models/motion.bin'); if (!r.ok) throw new Error(`motion: ${r.status}`); setMotion(await r.arrayBuffer()) }
export const clipOf = (n: ClipName): Clip => CLIPS[n]
export const long = (n: ClipName): number => { const c = CLIPS[n]; return (c.loop ? c.n : c.n - 1) / c.fps }
export const mark = (n: ClipName, m: string): number => CLIPS[n].marks?.[m] ?? 0

export const BONES = court.rig.bones; export const COUNT = BONES.length
const index = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<string, number>
const PARENT = BONES.map(b => (court.rig.parents as Record<string, string>)[b]).map(p => (p ? index[p]! : -1))
const PIVOT = BONES.map(b => (court.rig.pivots as unknown as Record<string, number[]>)[b]!)
const OFFSET = BONES.map((_, i) => { const p = PARENT[i]!; return p < 0 ? [0, 0, 0] : PIVOT[i]!.map((v, a) => v - PIVOT[p]![a]!) })
const MOVED = data.moved.map(b => index[b]!); const STRIDE = 3 + MOVED.length * 3; const N = MOVED.length
const slot = Object.fromEntries(data.moved.map((b, i) => [b, i])) as Record<string, number>
const LEGS = ['legL', 'shinL', 'footL', 'toeL', 'legR', 'shinR', 'footR', 'toeR'].map(b => slot[b]!)
const [HIPS, SPINE, CHEST, NECK, HEAD] = ['hips', 'spine', 'chest', 'neck', 'head'].map(b => index[b]!) as [number, number, number, number, number]
const CAPE = index.cape!

/** A pose: the hips' place and the turn of every moved bone against its parent. */
interface Pose { h: Float32Array; q: Float32Array }
const pose = (): Pose => ({ h: new Float32Array(3), q: new Float32Array(N * 4) })
const slerpInto = (out: Float32Array, o: number, ax: number, ay: number, az: number, aw: number, bx: number, by: number, bz: number, bw: number, t: number): void => {
  // Neighbours are close together: the straight way, made whole again, is the same picture.
  const s = ax * bx + ay * by + az * bz + aw * bw < 0 ? -t : t; const r = 1 - t; const x = ax * r + bx * s; const y = ay * r + by * s; const z = az * r + bz * s; const w = aw * r + bw * s; const l = 1 / Math.hypot(x, y, z, w); out[o] = x * l; out[o + 1] = y * l; out[o + 2] = z * l; out[o + 3] = w * l
}
const w4 = (x: number, y: number, z: number): number => Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z))
export const sample = (name: ClipName, time: number, out: Pose): void => {
  const c = CLIPS[name]; let u = time * c.fps; if (c.loop) { u %= c.n; if (u < 0) u += c.n } else u = Math.max(0, Math.min(c.n - 1, u))
  const i = Math.min(c.n - 1, Math.floor(u)); const j = c.loop ? (i + 1) % c.n : Math.min(c.n - 1, i + 1); const t = u - i; const a = c.at + i * STRIDE; const b = c.at + j * STRIDE
  for (let k = 0; k < 3; k++) out.h[k] = (bin[a + k]! * (1 - t) + bin[b + k]! * t) / 12000
  for (let k = 0; k < N; k++) { const p = a + 3 + k * 3; const q = b + 3 + k * 3; const ax = bin[p]! / 32767; const ay = bin[p + 1]! / 32767; const az = bin[p + 2]! / 32767; const bx = bin[q]! / 32767; const by = bin[q + 1]! / 32767; const bz = bin[q + 2]! / 32767; slerpInto(out.q, k * 4, ax, ay, az, w4(ax, ay, az), bx, by, bz, w4(bx, by, bz), t) }
}
const angle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a))
const [qd, qa, qb, qc] = [new Quaternion(), new Quaternion(), new Quaternion(), new Quaternion()]; const [va, vb] = [new Vector3(), new Vector3()]; const Y = new Vector3(0, 1, 0)
const legPose = pose()
/** Closing hands: the turn of the finger bones and of the thumb at full fist. */
const curl = (name: string, k: number, out: Quaternion): Quaternion => { const m = name.endsWith('L') ? 1 : -1; return name.startsWith('thumb') ? out.setFromAxisAngle(va.set(0.766 * m, -0.643, 0), m * k * 0.95) : out.setFromAxisAngle(va.set(0, 0, -m), k * (name.startsWith('fing') ? 1.45 : 1.7)) }

/** The body as round limbs, in figure metres (the same as tools/motion/body.ts, which the test measures with): from a point on one bone to a point on another. */
const limb = (on: string, a: number[], to: string, b: number[], r: number): { on: number; a: number[]; to: number; b: number[]; r: number } => ({ on: index[on]!, a, to: index[to]!, b, r })
const TRUNK = [...[-1, 1].flatMap(s => [limb('hips', [s * 0.05, -0.06, 0.018], 'spine', [s * 0.045, 0.05, 0.022], 0.162), limb('spine', [s * 0.045, 0.05, 0.022], 'chest', [s * 0.06, 0.07, 0.028], 0.162)]), limb('head', [0, 0.09, 0.03], 'head', [0, 0.26, 0], 0.185), ...['L', 'R'].flatMap(S => [limb(`leg${S}`, [0, 0, 0], `shin${S}`, [0, 0, 0], 0.085), limb(`shin${S}`, [0, 0, 0], `foot${S}`, [0, 0, 0], 0.085)])]
const ends = TRUNK.map(() => ({ a: new Vector3(), b: new Vector3() }))
const ARMS = (['L', 'R'] as const).map(S => ({ arm: index[`arm${S}`]!, fore: index[`fore${S}`]!, hand: index[`hand${S}`]!, dir: new Vector3(S === 'L' ? 0.766 : -0.766, -0.6428, 0), all: ['arm', 'fore', 'hand', 'fing', 'tip', 'thumb'].map(n => index[n + S]!) }))
const HAND_R = index.handR!; const FINGERS_R = ['fingR', 'tipR', 'thumbR'].map(n => index[n]!); const REACH = [0.35, 0.7, 1, 0.05, 0.1]
const OFFSET3 = OFFSET.map(o => new Vector3(...(o as [number, number, number]))); const KNEES = (['L', 'R'] as const).map(s => ({ leg: index[`leg${s}`]!, shin: index[`shin${s}`]!, foot: index[`foot${s}`]!, toe: index[`toe${s}`]! }))
/** The middle of the fist, seen from the hand's bone. */
const GRIP = new Vector3(-0.0228, -0.0661, 0)
/** How far from the shoulder the fist can hold something (figure metres), however the hand is turned. */
const REACH_R = Math.hypot(...OFFSET[index.foreR!]!) + Math.hypot(...OFFSET[index.handR!]!) - 0.072
/** The weapon as modelled: the middle of its grip, along the blade (z), along the guard (y), out of its flat (x). */
const HELD = { at: PIVOT[index.handR!]!.map((v, k) => v + GRIP.getComponent(k)), z: [0, 0, 1], y: [0.766, 0.6428, 0], x: [0.6428, -0.766, 0] }
/** How a weapon is carried while nobody strikes: the wrist from the shoulder, the way the blade points (both in the figure's own axes: x its left, y up, z ahead). Chosen so that nothing is in the blade's way; then nothing has to be turned out of it. */
interface Carry { wrist: Vector3; way: Vector3 }
const carry = (wrist: [number, number, number], way: [number, number, number]): Carry => ({ wrist: new Vector3(...wrist), way: new Vector3(...way).normalize() })
const LOW = carry([-0.23, -0.35, 0.1], [-0.36, -0.4, 0.84]); const GUARD = carry([-0.08, -0.24, 0.28], [0.1, 0.72, 0.68])
const SWORDS: Partial<Record<ClipName, Carry>> = { stand: LOW, spent: LOW, gloat: carry([-0.3, -0.29, 0.1], [-0.5, -0.3, 0.8]), swagger: LOW, ready: GUARD, kneel: carry([-0.1, -0.2, 0.27], [0.02, 0.88, 0.47]), hail: carry([-0.19, 0.34, 0.1], [0.24, 0.9, 0.36]) }
/** The Regent's sickle stands beside him like a staff. */
const STAFF = carry([-0.27, 0.03, 0.35], [-0.11, 0.76, 0.65]); const SICKLE: Partial<Record<ClipName, Carry>> = { stand: STAFF, spent: STAFF, gloat: STAFF, swagger: STAFF, ready: STAFF, kneel: STAFF, bow: STAFF }
const FRONT = new Vector3(-0.45, 0.05, 0.9).normalize()
const [at, out, gone, line] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
/** Distance from a point to a limb's middle line; `gone` is the way out. */
const away = (q: Vector3, a: Vector3, b: Vector3): number => { line.copy(b).sub(a); gone.copy(q).sub(a); const t = Math.max(0, Math.min(1, gone.dot(line) / Math.max(1e-9, line.lengthSq()))); gone.addScaledVector(line, -t); const l = gone.length(); if (l > 1e-6) gone.divideScalar(l); else gone.set(0, 0, 1); return l }

/** In the saddle: everything in the world's own metres and turns. */
export interface Mount {
  hips: Vector3; /** turn of the hips, of the belly and of the chest */ seat: Quaternion; waist: Quaternion; breast: Quaternion
  ankles: readonly [Vector3, Vector3]; /** the horse's own turn: feet and knees go with it */ horse: Quaternion
  /** where the left fist is (reins, or behind the shield) */ rein: Vector3
  /** from the right shoulder to the wrist, and the way the lance points */ wrist: Vector3; way: Vector3
}
export class Body {
  x = 0; y = 0; z = 0; yaw = 0
  /** Where the eyes go (in the hall), how strongly. */
  readonly look = new Vector3(); gaze = 0
  clip: ClipName = 'stand'; time = 0; speed = 1
  /** Bone matrices in the hall, three rows of four a bone: what the shader reads. */
  readonly m = new Float32Array(COUNT * 12)
  readonly g: Quaternion[] = BONES.map(() => new Quaternion()); readonly p: Vector3[] = BONES.map(() => new Vector3())
  private readonly now = pose(); private readonly shown = pose(); private readonly off = pose(); private fade = 0; private fadeLong = 1; private fresh = true
  private gazed = 0; private yawNow = 0; private pitchNow = 0; private hipYaw = 0; private legK = 0
  /** Legs of another clip under this body: which one, where in it, which way they walk against the body's front. */
  stride: { clip: ClipName; time: number; yaw: number; k: number } | null = null
  readonly fist: [number, number] = [0.4, 0.4]
  /** What the right hand holds, and how it keeps clear of the body. Null: nothing. */
  blade: Blade | null = null
  /** Put down: where the grip is in the hall and which way the blade points. Null: in the hand. */
  laid: { at: Vector3; way: Vector3 } | null = null
  /** Seated: where the hips are and where the ankles stand (hall). The legs bend to fit. */
  chair: { hips: Vector3; ankles: readonly [Vector3, Vector3] } | null = null
  /** Riding: the recording gives way to the horse. */
  mount: Mount | null = null; private rode = false
  /** Where the wrists rest when somebody sits (hall), and how much each arm does so. */
  readonly rest = [new Vector3(), new Vector3()] as const; readonly rests: [number, number] = [0, 0]; private readonly resting: [number, number] = [0, 0]
  private readonly cape = new Float32Array(12); private readonly was = new Vector3(); private wind = Math.random() * 9
  constructor(readonly scale: number, readonly caped = false) {}

  /** Plays on by itself. Same clip again: nothing happens, unless `again`. */
  play(clip: ClipName, o: { at?: number; speed?: number; fade?: number; again?: boolean } = {}): void { this.speed = o.speed ?? 1; if (clip === this.clip && !o.again && !this.fresh) return; this.go(clip, o.at ?? 0, o.fade ?? 0.22) }
  /** Holds a clip at a moment that the rules decide. */
  hold(clip: ClipName, time: number, fade = 0.1): void { this.speed = 0; if (clip !== this.clip || this.fresh) this.go(clip, time, fade); else this.time = time }
  /** The next picture shows the new pose at once (a cut of the camera). */
  snap(): void { this.fresh = true }
  get done(): boolean { return !CLIPS[this.clip].loop && this.time >= long(this.clip) - 0.02 }
  private go(clip: ClipName, time: number, fade: number): void {
    this.clip = clip; this.time = time; if (this.fresh) { this.fade = 0; return }
    // What is on the screen now, against the new clip: that difference melts away.
    sample(clip, time, this.now); const o = this.off; const s = this.shown; const n = this.now
    for (let k = 0; k < 3; k++) o.h[k] = s.h[k]! - n.h[k]!
    for (let k = 0; k < N * 4; k += 4) { qa.set(n.q[k]!, n.q[k + 1]!, n.q[k + 2]!, n.q[k + 3]!).invert(); qb.set(s.q[k]!, s.q[k + 1]!, s.q[k + 2]!, s.q[k + 3]!); qa.multiply(qb); const f = qa.w < 0 ? -1 : 1; o.q[k] = qa.x * f; o.q[k + 1] = qa.y * f; o.q[k + 2] = qa.z * f; o.q[k + 3] = qa.w * f }
    this.fade = this.fadeLong = Math.max(0.03, fade)
  }

  update(dt: number): void {
    // Out of the saddle the hand lets go of the reins.
    if (this.rode && !this.mount) { this.rode = false; this.resting[0] = 0 }
    const c = CLIPS[this.clip]; this.time += dt * this.speed; const n = this.now; sample(this.clip, this.time, n)
    const s = this.stride; const goal = s ? s.k : 0; this.legK += (goal - this.legK) * (this.fresh ? 1 : 1 - Math.exp(-dt * 14))
    if (s && this.legK > 0.01) { sample(s.clip, s.time, legPose); const k = this.legK; for (const l of LEGS) { const o = l * 4; slerpInto(n.q, o, n.q[o]!, n.q[o + 1]!, n.q[o + 2]!, n.q[o + 3]!, legPose.q[o]!, legPose.q[o + 1]!, legPose.q[o + 2]!, legPose.q[o + 3]!, k) } this.rehip(n, legPose, k); for (let a = 0; a < 3; a++) n.h[a] = n.h[a]! * (1 - k) + legPose.h[a]! * k }
    // The hips turn towards the way walked, the chest stays on the opponent.
    this.hipYaw += (angle((s ? s.yaw * s.k : 0) - this.hipYaw)) * (this.fresh ? 1 : 1 - Math.exp(-dt * 12)); if (Math.abs(this.hipYaw) > 0.01) this.turnHips(n, this.hipYaw)
    if (this.fade > 0) { this.fade = Math.max(0, this.fade - dt); const u = this.fade / this.fadeLong; const k = u * u * (3 - 2 * u); const o = this.off; for (let a = 0; a < 3; a++) n.h[a]! += o.h[a]! * k; for (let q = 0; q < N * 4; q += 4) { slerpInto(o4, 0, 0, 0, 0, 1, o.q[q]!, o.q[q + 1]!, o.q[q + 2]!, o.q[q + 3]!, k); qa.set(n.q[q]!, n.q[q + 1]!, n.q[q + 2]!, n.q[q + 3]!).multiply(qb.set(o4[0]!, o4[1]!, o4[2]!, o4[3]!)); n.q[q] = qa.x; n.q[q + 1] = qa.y; n.q[q + 2] = qa.z; n.q[q + 3] = qa.w } }
    this.shown.h.set(n.h); this.shown.q.set(n.q); const e = this.fresh ? 1 : 1 - Math.exp(-dt * 16); for (const h of [0, 1] as const) { this.resting[h] += (this.rests[h] - this.resting[h]) * (this.fresh ? 1 : 1 - Math.exp(-dt * 6)); const goal = c.fist[h]! + ((h && this.laid ? 0.45 : 0.4) - c.fist[h]!) * this.resting[h]; this.fist[h] += (goal - this.fist[h]) * e }
    this.build(n, dt); this.fresh = false
  }
  private rehip(n: Pose, l: Pose, k: number): void { qa.fromArray(n.q, 0); qb.fromArray(n.q, 4); const w = qa.clone().multiply(qb); slerpInto(n.q, 0, qa.x, qa.y, qa.z, qa.w, l.q[0]!, l.q[1]!, l.q[2]!, l.q[3]!, k); qa.fromArray(n.q, 0).invert().multiply(w).toArray(n.q, 4) }
  private turnHips(n: Pose, yaw: number): void { qa.fromArray(n.q, 0); const w = qa.clone().multiply(qb.fromArray(n.q, 4)); qc.setFromAxisAngle(Y, yaw); qa.premultiply(qc).toArray(n.q, 0); qa.invert().multiply(w).toArray(n.q, 4) }

  /** From turns against the parent to matrices in the hall. */
  private build(n: Pose, dt: number): void {
    const { g, p } = this; const S = this.scale; g[0]!.setFromAxisAngle(Y, this.yaw); p[0]!.set(this.x, this.y, this.z)
    for (let i = 1; i < COUNT; i++) {
      const up = PARENT[i]!; const o = OFFSET[i]!; const k = SLOT[i]!
      if (this.mount && i <= CHEST) { const m = this.mount; if (i === HIPS) p[i]!.copy(m.hips); else p[i]!.set(o[0]!, o[1]!, o[2]!).multiplyScalar(S).applyQuaternion(g[up]!).add(p[up]!); g[i]!.copy(i === HIPS ? m.seat : i === SPINE ? m.waist : m.breast); continue }
      if (this.mount && (i === NECK || i === HEAD)) { p[i]!.set(o[0]!, o[1]!, o[2]!).multiplyScalar(S).applyQuaternion(g[up]!).add(p[up]!); g[i]!.copy(g[CHEST]!); if (i === NECK) this.eyes(dt); this.turnHead(g[i]!, i === NECK ? 0.35 : 0.65); continue }
      if (i === HIPS && this.chair) p[i]!.copy(this.chair.hips); else if (i === HIPS) p[i]!.set(n.h[0]!, n.h[1]!, n.h[2]!).multiplyScalar(S).applyQuaternion(g[0]!).add(p[0]!); else p[i]!.set(o[0]!, o[1]!, o[2]!).multiplyScalar(S).applyQuaternion(g[up]!).add(p[up]!)
      if (k >= 0) { qa.set(n.q[k * 4]!, n.q[k * 4 + 1]!, n.q[k * 4 + 2]!, n.q[k * 4 + 3]!); g[i]!.copy(g[up]!).multiply(qa); if (i === NECK) this.eyes(dt); if (i === NECK || i === HEAD) this.turnHead(g[i]!, i === NECK ? 0.35 : 0.65) } else if (i >= CAPE) { if (i === CAPE) this.hang(dt); const a = (i - CAPE) * 2; g[i]!.copy(g[up]!).multiply(qa.setFromAxisAngle(va.set(1, 0, 0), this.cape[a]!)).multiply(qb.setFromAxisAngle(va.set(0, 0, 1), this.cape[a + 1]!)) } else g[i]!.copy(g[up]!).multiply(curl(BONES[i]!, this.fist[BONES[i]!.endsWith('L') ? 0 : 1]!, qa))
    }
    if (this.mount) this.straddle(this.mount); else if (this.chair) this.sit(this.chair.ankles)
    this.settle(); if (!this.mount) this.bear(dt)
    // A recording as it is was cleared of the body when it was made.
    if (!this.mount && (this.fade > 0 || this.legK > 0.01 || Math.abs(this.hipYaw) > 0.01 || this.blade || this.resting[0] > 0.01)) this.apart()
    for (let i = 0; i < COUNT; i++) this.matrix(i)
    if (this.mount) this.remember(); else if (this.blade && !this.laid) this.wield(this.blade, dt); else this.blade?.forget()
    const m = this.m
    // The root carries the weapon; a rider has left the sword at the tent.
    if (this.mount) { m.fill(0, 0, 12); m[3] = this.x; m[7] = -60; m[11] = this.z; return }
    if (!this.laid) { m.copyWithin(0, HAND_R * 12, HAND_R * 12 + 12); return }
    const { at: to, way } = this.laid; const z = va.copy(way).normalize(); const y = vb.set(1, 0, 0).addScaledVector(z, -z.x).normalize(); const x = out.copy(y).cross(z)
    for (let r = 0; r < 3; r++) { const [X, Y1, Z] = [x.getComponent(r), y.getComponent(r), z.getComponent(r)]; let c = 0; for (let k = 0; k < 3; k++) { const v = (X * HELD.x[k]! + Y1 * HELD.y[k]! + Z * HELD.z[k]!) * S; m[r * 4 + k] = v; c += v * HELD.at[k]! } m[r * 4 + 3] = to.getComponent(r) - c }
  }
  /** The bone's turn and place as the shader wants them. */
  private matrix(i: number): void {
    const { g, p, m } = this; const S = this.scale
    const { x, y, z, w } = g[i]!; const P = PIVOT[i]!; const q = p[i]!; const a = 1 - 2 * (y * y + z * z); const b = 2 * (x * y - z * w); const c = 2 * (x * z + y * w); const d = 2 * (x * y + z * w); const e = 1 - 2 * (x * x + z * z); const f = 2 * (y * z - x * w); const h = 2 * (x * z - y * w); const k = 2 * (y * z + x * w); const l = 1 - 2 * (x * x + y * y); const o = i * 12
    m[o] = a * S; m[o + 1] = b * S; m[o + 2] = c * S; m[o + 3] = q.x - (a * P[0]! + b * P[1]! + c * P[2]!) * S; m[o + 4] = d * S; m[o + 5] = e * S; m[o + 6] = f * S; m[o + 7] = q.y - (d * P[0]! + e * P[1]! + f * P[2]!) * S; m[o + 8] = h * S; m[o + 9] = k * S; m[o + 10] = l * S; m[o + 11] = q.z - (h * P[0]! + k * P[1]! + l * P[2]!) * S
  }
  /** The weapon keeps clear of its bearer: the hand turns as far as it must, half of its twist is taken by the forearm. */
  private wield(blade: Blade, dt: number): void { if (this.fresh) blade.forget(); blade.calm = this.bearing > 0.6; if (this.turnHand(blade, dt, true)) for (let i = 0; i < 3 && this.turnHand(blade, 0, false); i++); }
  private turnHand(blade: Blade, dt: number, first: boolean): boolean {
    const { g, p } = this; const S = this.scale; const hand = g[HAND_R]!; const was = qc.copy(hand); vb.copy(GRIP).multiplyScalar(S).applyQuaternion(hand).add(p[HAND_R]!)
    const to = new Quaternion().copy(hand); if (!blade.clear(to, g[0]!, this.m, vb, S, p[0]!.y, p[ARMS[1]!.fore]!, p[ARMS[1]!.arm]!, REACH_R, dt, first)) return false
    const by = to.clone().multiply(was.clone().invert()); const loose = FINGERS_R.map(i => by.clone().multiply(g[i]!)); const w = p[HAND_R]!
    // The fist stays where it is; the wrist goes round it.
    void vb; const wrist = va.copy(GRIP).multiplyScalar(-S).applyQuaternion(to).add(vb); const shift = wrist.sub(w).clone(); hand.copy(to); w.add(shift)
    const arm = ARMS[1]!; const s = p[arm.arm]!; const el = p[arm.fore]!; const a = OFFSET3[arm.fore]!.length() * S; const b = OFFSET3[HAND_R]!.length() * S; const way = w.clone().sub(s); const d = Math.min((a + b) * 0.998, way.length()); way.normalize(); w.copy(s).addScaledVector(way, d); const pole = el.clone().sub(s); pole.addScaledVector(way, -pole.dot(way)).normalize(); const c = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))); const elbow = way.clone().multiplyScalar(a * c).addScaledVector(pole, a * Math.sqrt(1 - c * c))
    g[arm.arm]!.premultiply(qa.setFromUnitVectors(va.copy(el).sub(s).normalize(), out.copy(elbow).normalize())); el.copy(s).add(elbow); const dir = out.copy(w).sub(el).normalize(); g[arm.fore]!.premultiply(qa.setFromUnitVectors(va.copy(arm.dir).applyQuaternion(g[arm.fore]!).normalize(), dir))
    const rel = qa.copy(hand).multiply(qb.copy(g[arm.fore]!).invert()); let twist = 2 * Math.atan2(rel.x * dir.x + rel.y * dir.y + rel.z * dir.z, rel.w); twist = Math.atan2(Math.sin(twist), Math.cos(twist)); g[arm.fore]!.premultiply(qb.setFromAxisAngle(dir, twist * 0.5))
    FINGERS_R.forEach((i, k) => { g[i]!.copy(loose[k]!); const o = OFFSET3[i]!; const u = PARENT[i]!; p[i]!.copy(o).multiplyScalar(S).applyQuaternion(g[u]!).add(p[u]!) }); for (const i of arm.all) this.matrix(i)
    return true
  }
  /** What is on the screen, as a pose: whoever is thrown out of the saddle goes on from there. */
  private remember(): void { const s = this.shown; const inv = qa; qb.copy(this.g[0]!).invert(); va.copy(this.p[HIPS]!).sub(this.p[0]!).applyQuaternion(qb).divideScalar(this.scale); s.h[0] = va.x; s.h[1] = va.y; s.h[2] = va.z; for (let i = 1; i < COUNT; i++) { const k = SLOT[i]!; if (k < 0) continue; inv.copy(this.g[PARENT[i]!]!).invert().multiply(this.g[i]!); inv.toArray(s.q, k * 4) } }
  /** Legs round the horse: soles in the stirrups, knees out and ahead; the left fist at the reins, the right one at the lance. */
  private straddle(m: Mount): void {
    const { g, p } = this; const S = this.scale
    for (const [h, leg] of KNEES.entries()) {
      const s = p[leg.leg]!; const a = OFFSET3[leg.shin]!.length() * S; const b = OFFSET3[leg.foot]!.length() * S; const to = out.copy(m.ankles[h as 0 | 1]).sub(s); const d = Math.min((a + b) * 0.995, Math.max(Math.abs(a - b) * 1.05, to.length())); to.normalize()
      const c = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))); const pole = gone.set(h ? -1 : 1, 0.55, 0.75).applyQuaternion(m.horse); pole.addScaledVector(to, -pole.dot(to)).normalize()
      const knee = line.copy(to).multiplyScalar(a * c).addScaledVector(pole, a * Math.sqrt(1 - c * c)); const low = vb.copy(to).multiplyScalar(d).sub(knee).normalize(); knee.normalize()
      const open = qc.copy(m.horse).multiply(qd.setFromAxisAngle(Y, h ? -0.5 : 0.5))
      g[leg.leg]!.setFromUnitVectors(va.copy(OFFSET3[leg.shin]!).normalize().applyQuaternion(open), knee).multiply(open); g[leg.shin]!.setFromUnitVectors(va.copy(OFFSET3[leg.foot]!).normalize().applyQuaternion(g[leg.leg]!), low).multiply(g[leg.leg]!)
      g[leg.foot]!.copy(m.horse).multiply(qa.setFromAxisAngle(Y, h ? -0.24 : 0.24)).multiply(qb.setFromAxisAngle(va.set(1, 0, 0), -0.12)); g[leg.toe]!.copy(g[leg.foot]!)
      for (const i of [leg.shin, leg.foot, leg.toe]) { const w = PARENT[i]!; p[i]!.copy(OFFSET3[i]!).multiplyScalar(S).applyQuaternion(g[w]!).add(p[w]!) }
    }
    this.rest[0].copy(m.rein); this.rode = true; this.resting[0] = 1; this.fist[0] = this.fist[1] = 1
    gone.set(-0.85, -0.2, -0.45).applyQuaternion(m.breast); this.take(at.copy(m.wrist), vb.copy(m.way).normalize().clone(), gone, 1)
  }
  /** The right arm with something in its fist: the wrist this far from the shoulder, the thing pointing this way, the elbow towards the pole. */
  private take(way0: Vector3, blade: Vector3, pole: Vector3, k: number): void {
    const { g, p } = this; const S = this.scale; const arm = ARMS[1]!; const s = p[arm.arm]!; const a = OFFSET3[arm.fore]!.length() * S; const b = OFFSET3[HAND_R]!.length() * S
    const d = Math.max(Math.abs(a - b) * 1.05, Math.min((a + b) * 0.985, way0.length())); way0.normalize(); const c = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))); pole.addScaledVector(way0, -pole.dot(way0)).normalize()
    const el = line.copy(way0).multiplyScalar(a * c).addScaledVector(pole, a * Math.sqrt(1 - c * c)); const fore = vb.copy(way0).multiplyScalar(d).sub(el).normalize(); el.normalize()
    this.grip(el, fore, blade, k); void s
  }
  /** Legs over the edge of a seat: thighs along it, soles flat on the floor. */
  private sit(ankles: readonly [Vector3, Vector3]): void {
    const { g, p } = this; const S = this.scale
    for (const [h, leg] of KNEES.entries()) {
      const s = p[leg.leg]!; const a = OFFSET3[leg.shin]!.length() * S; const b = OFFSET3[leg.foot]!.length() * S; const to = out.copy(ankles[h as 0 | 1]).sub(s); const d = Math.min((a + b) * 0.995, Math.max(Math.abs(a - b) * 1.05, to.length())); to.normalize()
      const c = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))); const pole = gone.set(h ? -0.12 : 0.12, 0.7, 1).applyQuaternion(g[0]!); pole.addScaledVector(to, -pole.dot(to)).normalize()
      const knee = line.copy(to).multiplyScalar(a * c).addScaledVector(pole, a * Math.sqrt(1 - c * c)); const low = vb.copy(to).multiplyScalar(d).sub(knee).normalize(); knee.normalize()
      g[leg.leg]!.setFromUnitVectors(va.copy(OFFSET3[leg.shin]!).normalize().applyQuaternion(g[0]!), knee).multiply(g[0]!); g[leg.shin]!.setFromUnitVectors(va.copy(OFFSET3[leg.foot]!).normalize().applyQuaternion(g[leg.leg]!), low).multiply(g[leg.leg]!)
      g[leg.foot]!.copy(g[0]!).multiply(qa.setFromAxisAngle(Y, h ? -0.2 : 0.2)); g[leg.toe]!.copy(g[leg.foot]!)
      for (const i of [leg.shin, leg.foot, leg.toe]) { const w = PARENT[i]!; p[i]!.copy(OFFSET3[i]!).multiplyScalar(S).applyQuaternion(g[w]!).add(p[w]!) }
    }
  }
  /** Arms that rest: two bones reach for the place, elbows out and back, the palm on it. What the recording does goes on underneath. */
  private settle(): void {
    const { g, p } = this; const S = this.scale
    for (const [h, arm] of ARMS.entries()) {
      const k = this.resting[h as 0 | 1]; if (k < 0.01) continue
      const s = p[arm.arm]!; const a = at.copy(p[arm.fore]!).sub(s).length(); const b = at.copy(p[arm.hand]!).sub(p[arm.fore]!).length(); const side = h ? -1 : 1
      const to = out.copy(this.rest[h as 0 | 1]).sub(s); const d = Math.max(Math.abs(a - b) * 1.05, Math.min((a + b) * 0.985, to.length())); to.normalize()
      const c = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))); const pole = gone.set(side * 0.75, -0.2, -0.75).applyQuaternion(g[0]!); pole.addScaledVector(to, -pole.dot(to)).normalize()
      const el = line.copy(to).multiplyScalar(a * c).addScaledVector(pole, a * Math.sqrt(1 - c * c)); const fore = vb.copy(to).multiplyScalar(d).sub(el).normalize(); el.normalize()
      const up = g[PARENT[arm.arm]!]!; const loose = arm.all.slice(3).map(i => [i, g[arm.hand]!.clone().invert().multiply(g[i]!)] as const)
      const ga = new Quaternion().setFromUnitVectors(va.copy(arm.dir).applyQuaternion(up), el).multiply(up); const gf = new Quaternion().setFromUnitVectors(va.copy(arm.dir).applyQuaternion(ga), fore).multiply(ga)
      // the hand lies flat, fingers over the front edge
      const ahead = va.set(-side * 0.12, -0.12, 1).applyQuaternion(g[0]!).normalize(); const turn = qa.setFromUnitVectors(vb.copy(arm.dir), ahead); const palm = vb.set(-0.6428 * side, -0.766, 0).applyQuaternion(turn); const down = at.set(0, -1, 0).addScaledVector(ahead, ahead.y).normalize(); const gh = new Quaternion().setFromUnitVectors(palm, down).multiply(turn)
      g[arm.arm]!.slerp(ga, k); g[arm.fore]!.slerp(gf, k); g[arm.hand]!.slerp(gh, k); for (const [i, q] of loose) g[i]!.copy(g[arm.hand]!).multiply(q)
      for (const i of arm.all.slice(1)) { const o = OFFSET[i]!; const w = PARENT[i]!; p[i]!.set(o[0]!, o[1]!, o[2]!).multiplyScalar(S).applyQuaternion(g[w]!).add(p[w]!) }
    }
  }
  private readonly borne: Carry = { wrist: new Vector3(), way: new Vector3(0, 0, 1) }; private readonly drift = [new Vector3(), new Vector3(), 0, 0] as [Vector3, Vector3, number, number]; private arm = 0.3; private bearing = 0
  private chestYaw = 0
  /** The chest's turn with the kinks of the recording taken out. */
  private turned(to: number, dt: number): number { this.chestYaw = this.fresh ? to : this.chestYaw + (to - this.chestYaw) * (1 - Math.exp(-dt * 9)); return this.chestYaw }
  /** From one carry to the next without a jolt: springs that do not overshoot; an arm on its way up swings past the front, not through the armpit. */
  private reachFor(to: Carry, first: boolean, dt: number): void {
    const { wrist, way } = this.borne; const v = this.drift; const long = to.wrist.length(); if (first) { wrist.copy(to.wrist).divideScalar(long); way.copy(to.way); this.arm = long; v[0].set(0, 0, 0); v[1].set(0, 0, 0); v[2] = 0; return }
    const goal = va.copy(to.wrist).divideScalar(long); const c = wrist.dot(goal); if (c < 0.45) goal.addScaledVector(FRONT, (0.45 - c) * 1.5).normalize(); const w = 7.5; const n = Math.max(1, Math.ceil(dt * 90)); const h = dt / n
    for (let i = 0; i < n; i++) { v[0].addScaledVector(vb.copy(goal).sub(wrist), w * w * h).multiplyScalar(1 / (1 + 2 * w * h)); wrist.addScaledVector(v[0], h).normalize(); v[1].addScaledVector(vb.copy(to.way).sub(way), w * w * h).multiplyScalar(1 / (1 + 2 * w * h)); way.addScaledVector(v[1], h).normalize(); v[2] = (v[2] + (long - this.arm) * w * w * h) / (1 + 2 * w * h); this.arm += v[2] * h }
  }
  /** The weapon carried: the arm reaches for its place at the shoulder, the wrist straight behind the grip. Comes and goes gently, faster into a blow. */
  private bear(dt: number): void {
    const to = this.blade && !this.laid ? (this.blade.profile.back > 0.4 ? SICKLE : SWORDS)[this.clip] : undefined; const first = this.fresh || this.bearing < 0.01; const soft = 1 - Math.exp(-dt * (to ? 7 : 16)); this.bearing += ((to ? 1 : 0) - this.bearing) * (this.fresh ? 1 : soft); if (to) this.reachFor(to, first, dt)
    const e = this.bearing; if (e < 0.01) return; const k = e * e * (3 - 2 * e)
    const { g, p } = this; const S = this.scale; const arm = ARMS[1]!; va.set(0, 0, 1).applyQuaternion(g[CHEST]!); const own = qd.setFromAxisAngle(Y, this.turned(angle(Math.atan2(va.x, va.z) - this.yaw) * 0.5, dt) + this.yaw); /* the arm goes with the chest, half way */ const s = p[arm.arm]!; const a = OFFSET3[arm.fore]!.length() * S; const b = OFFSET3[HAND_R]!.length() * S
    const way0 = out.copy(this.borne.wrist).multiplyScalar(S * this.arm).applyQuaternion(own); const d = Math.max(Math.abs(a - b) * 1.05, Math.min((a + b) * 0.985, way0.length())); way0.normalize()
    const c = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))); const pole = gone.set(-0.8, -0.25, -0.55).applyQuaternion(own); pole.addScaledVector(way0, -pole.dot(way0)).normalize()
    const el = line.copy(way0).multiplyScalar(a * c).addScaledVector(pole, a * Math.sqrt(1 - c * c)); const fore = vb.copy(way0).multiplyScalar(d).sub(el).normalize(); el.normalize()
    // neither the tip nor the pommel in the floor
    const blade = at.copy(this.borne.way); const high = s.y + way0.y * d - p[0]!.y; const core = this.blade!.profile.core; const least = -(high / S - 0.11) / core.at(-1)![1]; const most = (high / S - 0.11) / -core[0]![0]; const y = Math.max(least, Math.min(most, blade.y)); if (y !== blade.y) { const l = Math.sqrt(Math.max(0.01, 1 - y * y)) / Math.max(1e-3, Math.hypot(blade.x, blade.z)); blade.set(blade.x * l, y, blade.z * l) } blade.applyQuaternion(own); this.grip(el, fore, blade, k)
  }
  private grip(el: Vector3, fore: Vector3, blade: Vector3, k: number): void {
    const { g, p } = this; const S = this.scale; const arm = ARMS[1]!
    const up = g[PARENT[arm.arm]!]!; const loose = FINGERS_R.map(i => g[HAND_R]!.clone().invert().multiply(g[i]!)); const ga = new Quaternion().setFromUnitVectors(va.copy(arm.dir).applyQuaternion(up), el).multiply(up); const gf = new Quaternion().setFromUnitVectors(va.copy(arm.dir).applyQuaternion(ga), fore).multiply(ga)
    const gh = new Quaternion().setFromUnitVectors(va.set(0, 0, 1).applyQuaternion(gf), blade).multiply(gf); const fist = va.copy(arm.dir).applyQuaternion(gh); const goal = fore.addScaledVector(blade, -fore.dot(blade)); if (goal.lengthSq() > 1e-3) { goal.normalize(); gh.premultiply(qa.setFromAxisAngle(blade, Math.atan2(gone.crossVectors(fist, goal).dot(blade), fist.dot(goal)))) }
    const dir = va.copy(arm.dir).applyQuaternion(gf); const rel = qa.copy(gh).multiply(qb.copy(gf).invert()); const twist = 2 * Math.atan2(rel.x * dir.x + rel.y * dir.y + rel.z * dir.z, rel.w); gf.premultiply(qb.setFromAxisAngle(dir, Math.atan2(Math.sin(twist), Math.cos(twist)) * 0.5))
    g[arm.arm]!.slerp(ga, k); g[arm.fore]!.slerp(gf, k); g[HAND_R]!.slerp(gh, k); FINGERS_R.forEach((i, n) => g[i]!.copy(g[HAND_R]!).multiply(loose[n]!))
    for (const i of arm.all.slice(1)) { const w = PARENT[i]!; p[i]!.copy(OFFSET3[i]!).multiplyScalar(S).applyQuaternion(g[w]!).add(p[w]!) }
  }
  /** Blends, turned hips and gazes can lead an arm (or the blade) through the body: here it is swung out again, as far as it is in. */
  private apart(): void {
    const { g, p } = this; const S = this.scale
    for (const [i, c] of TRUNK.entries()) { const e = ends[i]!; e.a.fromArray(c.a).multiplyScalar(S).applyQuaternion(g[c.on]!).add(p[c.on]!); if (c.to >= 0) e.b.fromArray(c.b).multiplyScalar(S).applyQuaternion(g[c.to]!).add(p[c.to]!) }
    for (const arm of ARMS) for (let round = 0; round < 7; round++) {
      const w = p[arm.hand]!; const el = p[arm.fore]!; let deep = 0.002 * S
      for (let k = 0; k < 5; k++) {
        const r = (k < 3 ? 0.076 + 0.006 * REACH[k]! : 0.056) * S; if (k < 3) va.copy(el).lerp(w, REACH[k]!); else va.copy(arm.dir).applyQuaternion(g[arm.hand]!).multiplyScalar(REACH[k]! * S).add(w)
        for (let i = 0; i < TRUNK.length; i++) { const d = r + TRUNK[i]!.r * S - away(va, ends[i]!.a, ends[i]!.b); if (d > deep) { deep = d; at.copy(va); out.copy(gone) } }
      }
      if (deep <= 0.002 * S) break
      const s = p[arm.arm]!; if (at.y > s.y) out.y *= 0.3; va.copy(at).sub(s).normalize(); vb.copy(at).addScaledVector(out.normalize(), deep * 1.05).sub(s).normalize(); qa.setFromUnitVectors(va, vb)
      for (const b of arm.all) { g[b]!.premultiply(qa); if (b !== arm.arm) p[b]!.sub(s).applyQuaternion(qa).add(s) }
    }
  }
  /** Eyes on the thing that matters, as far as a neck turns. */
  private eyes(dt: number): void {
    this.gazed += (this.gaze - this.gazed) * (this.fresh ? 1 : 1 - Math.exp(-dt * 5)); if (this.gazed < 0.02) { this.yawNow *= Math.exp(-dt * 5); this.pitchNow *= Math.exp(-dt * 5); return }
    const at = this.p[NECK]!; const face = va.set(0, 0, 1).applyQuaternion(this.g[CHEST]!); const to = vb.copy(this.look).sub(at); const flat = Math.hypot(to.x, to.z); const front = Math.atan2(face.x, face.z)
    // what the clip itself does with the head stays in it, a little
    const yaw = Math.max(-1.1, Math.min(1.1, angle(Math.atan2(to.x, to.z) - front))); const pitch = Math.max(-0.6, Math.min(0.6, Math.atan2(to.y - 0.3 * this.scale, flat)))
    const k = this.fresh ? 1 : 1 - Math.exp(-dt * 7); this.yawNow += (yaw - this.yawNow) * k; this.pitchNow += (pitch - this.pitchNow) * k
  }
  private turnHead(q: Quaternion, share: number): void {
    const w = this.gazed; if (w < 0.02) return
    const face = va.set(0, 0, 1).applyQuaternion(this.g[CHEST]!); const front = Math.atan2(face.x, face.z)
    qb.setFromAxisAngle(Y, front + this.yawNow * (share < 0.5 ? 0.45 : 1)); qc.setFromAxisAngle(vb.set(1, 0, 0), -this.pitchNow * (share < 0.5 ? 0.4 : 1)); qb.multiply(qc); q.slerp(qb, w * (share < 0.5 ? 0.5 : 0.82))
  }
  /** The cape: gravity, the way he moves, a little wind; never through his legs. Angles against the chest, a pair (back, side) a bone. */
  private hang(dt: number): void {
    const a = this.cape; const d = Math.min(dt, 0.033); const chest = this.g[CHEST]!; qa.copy(chest).invert(); const S = this.scale; const at = this.p[CHEST]!; const v = va.copy(at).sub(this.was); this.was.copy(at); if (this.fresh || v.length() > 1.2) v.set(0, 0, 0); else v.divideScalar(Math.max(1e-3, dt)); this.wind += dt
    const down = vb.set(0, -1, 0).addScaledVector(v, -0.11); down.y = Math.min(-0.25, down.y); down.applyQuaternion(qa); const back = Math.atan2(-down.z, -down.y); const side = Math.max(-0.5, Math.min(0.5, Math.atan2(down.x, Math.hypot(down.y, down.z))))
    // legs that reach behind him push it out
    let need = 0; const root = qc.copy(qa); for (const b of KEEP) { const q = va.copy(this.p[b]!).sub(at).applyQuaternion(root).divideScalar(S); const depth = 0.145 - q.y; if (depth > 0.12) need = Math.max(need, Math.atan2(-q.z - 0.15 + 0.115, depth)) }
    const goal = [Math.max(need, Math.min(1.9, back)) , Math.max(0, need * 0.35) + Math.sin(this.wind * 1.7) * 0.025, Math.sin(this.wind * 2.3 + 1) * 0.04]
    // In the saddle it lies over the croup and streams behind when the horse goes fast.
    if (this.mount) { const f = Math.min(1, back); const g0 = Math.max(0.42, Math.min(1.12, 0.3 + back)); goal[0] = g0; goal[1] = 0.3 * (1 - f) + 0.12 * f + Math.sin(this.wind * 7) * 0.06 * f; goal[2] = 0.3 * (1 - f) + 0.08 * f + Math.sin(this.wind * 7 - 1.1) * 0.09 * f }
    // Seated it hangs down behind the back and ends on the cushion (`seated` gathers it).
    if (this.chair) { goal[0] = Math.max(0, back) + 0.12; goal[1] = 0.04; goal[2] = 0.04 }
    for (let i = 0; i < 3; i++) { const o = i * 2; const lag = i === 0 ? 0 : -a[6 + (i - 1) * 2]! * 0.05; if (this.fresh) { a[o] = goal[i]!; a[o + 1] = i === 0 ? side : 0; a[6 + o] = a[7 + o] = 0; continue } const w = [95, 70, 60][i]!; const z = [9, 6.5, 5.5][i]!; a[6 + o]! += ((goal[i]! + lag - a[o]!) * w - a[6 + o]! * z) * d; a[o]! += a[6 + o]! * d; a[7 + o]! += (((i === 0 ? side : side * 0.3) - a[o + 1]!) * w - a[7 + o]! * z) * d; a[o + 1]! += a[7 + o]! * d; if (i === 0 && a[0]! < need) { a[0] = need; a[6] = Math.max(0, a[6]!) } if (i > 0 && a[o]! < -0.12) a[o] = -0.12 }
  }
  /** Where a bone's own point is in the hall. */
  point(bone: string, x: number, y: number, z: number, out: Vector3): Vector3 { const i = index[bone]!; return out.set(x, y, z).multiplyScalar(this.scale).applyQuaternion(this.g[i]!).add(this.p[i]!) }
}
const o4 = new Float32Array(4); const SLOT = BONES.map(b => slot[b] ?? -1); const KEEP = ['shinL', 'shinR', 'footL', 'footR'].map(b => index[b]!); void SPINE
