import type { BufferGeometry } from 'three'
import { Quaternion, Vector3 } from 'three'

/**
 * A weapon never goes through its own bearer. Recordings, blends, turned hips and gazes know nothing of the blade; this does.
 * The figure's surface is boiled down to a few hundred small balls that ride on its bones (shoulder plates, skirt, horns and mantle included).
 * Every picture the blade looks for the free direction nearest to the one the recording wants, and it only ever gets there round the body, on a way that is free.
 */
export interface Profile { /** [from, to, half width] along the blade, seen from the middle of the grip (figure metres): what the way is planned with, whichever way the edge is turned */ core: readonly (readonly [number, number, number])[]; /** [from, to, half width across, half thickness]: parts that stick out to the sides */ wings: readonly (readonly [number, number, number, number])[]; /** how far the blade may lean back towards the elbow (cosine) before the guard meets the forearm */ back: number; /** how thick the forearm is, sleeve and all */ sleeve: number }
const sword = (long: number, wide: number): Profile => ({ core: [[-0.222, -0.07, 0.032], [0.07, 0.2, 0.035], [0.2, long, wide]], wings: [[0.105, 0.185, 0.178, 0.03]], back: 0.24, sleeve: 0.075 })
export const WEAPONS: Readonly<Record<string, Profile>> = {
  ruler: sword(1.01, 0.062), vance: sword(1.094, 0.072),
  regent: { core: [[-0.668, -0.07, 0.032], [0.07, 0.56, 0.03], [0.56, 0.985, 0.1]], back: 0.55, sleeve: 0.092, wings: [[0.55, 0.76, 0.31, 0.034], [0.76, 0.87, 0.26, 0.034], [0.87, 0.93, 0.16, 0.034]] },
}
/** Everything keeps this far away (figure metres). */
const AIR = 0.012
/** Radians a second at which the blade may hurry round the body. */
/** Places tried for the fist in one picture, at the most: a tight pose must not cost a picture. */
const LOOKS = 28
const HURRY = 26; const STROLL = 7
/** A wrist with a weapon in it: the blade never points back along the forearm, nor the pommel into it (cosines against the way to the elbow), and the hand does not bend sideways further than this. */
const [FORTH, BEND] = [-0.86, 0.8]
/** Places a fist without room may go to: from where it is, near ones first (figure metres; x is the figure's left, z ahead). */
const SPOTS = [0.07, 0.15, 0.24, 0.34].flatMap(k => [[-0.62, 0.62, 0.48], [-0.5, 0, 0.87], [-0.95, 0.1, 0.3], [-0.6, -0.5, 0.62], [0, 0.3, 0.95], [-0.7, 0.7, -0.1], [0, -0.45, 0.9]].map(v => new Vector3(...(v as [number, number, number])).normalize().multiplyScalar(k)))
/** Space round the fist (figure metres). */
const ROOM = 0.085
/** Size of the cubes the skin is cut into. */
const CELL = 0.076

// ── directions: the corners of a finely cut ball, and who is whose neighbour ──
const DIRS: Vector3[] = []; const NEXT: number[][] = []
{
  const t = (1 + Math.sqrt(5)) / 2; for (const v of [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]] as const) DIRS.push(new Vector3(...v).normalize())
  let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
  for (let n = 0; n < 3; n++) { const mid = new Map<string, number>(); const half = (a: number, b: number): number => { const k = a < b ? `${a},${b}` : `${b},${a}`; let i = mid.get(k); if (i === undefined) { i = DIRS.length; DIRS.push(DIRS[a]!.clone().add(DIRS[b]!).normalize()); mid.set(k, i) } return i }; F = F.flatMap(([a, b, c]) => { const [x, y, z] = [half(a!, b!), half(b!, c!), half(c!, a!)]; return [[a!, x, z], [b!, y, x], [c!, z, y], [x, y, z]] }) }
  const near = DIRS.map(() => new Set<number>()); for (const [a, b, c] of F) { near[a!]!.add(b!).add(c!); near[b!]!.add(a!).add(c!); near[c!]!.add(a!).add(b!) } for (const s of near) NEXT.push([...s])
}
const N = DIRS.length
/** All directions in an order that looks everywhere at once: a sixth of them says whether there is room at all. */
const SCATTER = (() => { let k = Math.floor(N * 0.618); const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a); while (gcd(k, N) !== 1) k++; return Array.from({ length: N }, (_, i) => (i * k) % N) })()
/** Which direction lies nearest: a coarse table over the ball, then downhill. */
const TABLE = new Int16Array(24 * 24 * 24).fill(-1)
const nearest = (x: number, y: number, z: number): number => {
  const l = 11.49 / Math.max(1e-6, Math.max(Math.abs(x), Math.abs(y), Math.abs(z))); const k = (Math.floor(x * l + 12) * 24 + Math.floor(y * l + 12)) * 24 + Math.floor(z * l + 12); let best = TABLE[k]!
  if (best < 0) { let c = -9; for (let i = 0; i < N; i++) { const d = DIRS[i]!; const v = d.x * x + d.y * y + d.z * z; if (v > c) { c = v; best = i } } TABLE[k] = best; return best }
  for (;;) { let c = DIRS[best]!.x * x + DIRS[best]!.y * y + DIRS[best]!.z * z; let next = -1; for (const j of NEXT[best]!) { const d = DIRS[j]!; const v = d.x * x + d.y * y + d.z * z; if (v > c) { c = v; next = j } } if (next < 0) return best; best = next }
}

/** The figure's skin as balls: one for every small cube of space that holds some of it, big enough to cover it. */
export interface Skin { n: number; at: Float32Array; r: Float32Array; bone: Uint8Array; weight: Float32Array; /** the upper arm and shoulder that carry it */ /** the bone it hangs on most */ limb: Uint8Array; arm: Uint8Array }
export const skinOf = (g: BufferGeometry, bones: readonly string[]): Skin => {
  const pos = g.getAttribute('position'); const si = g.getAttribute('skinIndex'); const sw = g.getAttribute('skinWeight'); const idx = g.index!; const holds = new Set(['handR', 'fingR', 'tipR', 'thumbR'].map(b => bones.indexOf(b))); const fore = bones.indexOf('foreR'); const over = ['armR', 'clavR'].map(b => bones.indexOf(b))
  const main = new Uint8Array(pos.count); for (let i = 0; i < pos.count; i++) { let b = -1; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > b) { b = sw.getComponent(i, k); main[i] = si.getComponent(i, k) } }
  // Corners, edges' middles and faces' middles: nothing of a big face lies between the balls.
  const cells = new Map<string, { bone: number; pts: number[][]; w: Map<number, number>; n: number }>()
  const put = (x: number, y: number, z: number, i: number): void => {
    const b = main[i]!; if (b === 0 || b === fore || holds.has(b)) return
    const e = CELL; const k = `${b},${Math.floor(x / e)},${Math.floor(y / e)},${Math.floor(z / e)}`; let c = cells.get(k); if (!c) cells.set(k, c = { bone: b, pts: [], w: new Map(), n: 0 }); c.pts.push([x, y, z]); c.n++; for (let q = 0; q < 4; q++) { const w = sw.getComponent(i, q); if (w > 0) c.w.set(si.getComponent(i, q), (c.w.get(si.getComponent(i, q)) ?? 0) + w) }
  }
  for (let t = 0; t < idx.count; t += 3) {
    const v = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)]; const p = v.map(i => [pos.getX(i), pos.getY(i), pos.getZ(i)]); put(...(p[0] as [number, number, number]), v[0]!); put(...(p[1] as [number, number, number]), v[1]!); put(...(p[2] as [number, number, number]), v[2]!)
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) if (Math.hypot(p[a]![0]! - p[b]![0]!, p[a]![1]! - p[b]![1]!, p[a]![2]! - p[b]![2]!) > 0.045) put((p[a]![0]! + p[b]![0]!) / 2, (p[a]![1]! + p[b]![1]!) / 2, (p[a]![2]! + p[b]![2]!) / 2, v[a]!)
    put((p[0]![0]! + p[1]![0]! + p[2]![0]!) / 3, (p[0]![1]! + p[1]![1]! + p[2]![1]!) / 3, (p[0]![2]! + p[1]![2]! + p[2]![2]!) / 3, v[0]!)
  }
  const list = [...cells.values()]; const n = list.length; const s: Skin = { n, at: new Float32Array(n * 3), r: new Float32Array(n), bone: new Uint8Array(n * 4), weight: new Float32Array(n * 4), arm: new Uint8Array(n), limb: new Uint8Array(n) }
  // limb by limb, so that a whole limb can be passed over at once
  list.sort((a, b) => a.bone - b.bone); list.forEach((c, i) => {
    s.limb[i] = c.bone
    const lo = [9, 9, 9]; const hi = [-9, -9, -9]; for (const p of c.pts) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a]!, p[a]!); hi[a] = Math.max(hi[a]!, p[a]!) }
    let r = 0; for (let a = 0; a < 3; a++) s.at[i * 3 + a] = (lo[a]! + hi[a]!) / 2; for (const p of c.pts) r = Math.max(r, Math.hypot(p[0]! - s.at[i * 3]!, p[1]! - s.at[i * 3 + 1]!, p[2]! - s.at[i * 3 + 2]!)); s.r[i] = r; s.arm[i] = over.includes(c.bone) ? 1 : 0
    const w = [...c.w].sort((a, b) => b[1] - a[1]).slice(0, 4); const sum = w.reduce((a, b) => a + b[1], 0); w.forEach(([b, v], k) => { s.bone[i * 4 + k] = b; s.weight[i * 4 + k] = v / sum })
  })
  return s
}

const [z0, d0, d1, tmp, axis] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()]; const [qa, qb] = [new Quaternion(), new Quaternion()]
const ACROSS = new Vector3(0.766, 0.6428, 0); const FLAT = new Vector3(0.6428, -0.766, 0); /** from the wrist to the fingertips */ const REACH = new Vector3(-0.766, -0.6428, 0)
export class Blade {
  /** Balls near enough to matter, from the grip (figure metres), and how big. */
  private readonly near: Float32Array; private readonly hall: Float32Array; private count = 0
  private readonly held = new Quaternion(); private known = false; private readonly free = new Int8Array(N); private readonly last = new Int16Array(N).fill(-1); private readonly slot: Int16Array; private readonly id: Int16Array; private readonly done = new Uint8Array(N); private readonly rate = new Float32Array(N); private readonly from = new Int16Array(N); private readonly cost = new Float32Array(N); private readonly far: number; private readonly wide: number; private low = 0; private readonly arm = new Vector3(); private long = 1; /** how far the fist has gone out of the way, in the figure's own axes */ private readonly lift = new Vector3(); private readonly base = new Vector3(); /** the way from the fist to the elbow */ private readonly elbow = new Vector3(); /** the elbow as posed, from the grip */ private readonly joint = new Vector3(); /** and where it will be */ private readonly crook = new Vector3(); private tight = false
  /** For tests: how far the shown blade is from the recorded one, and whether nowhere was free. */
  off = 0; stuck = 0; private looks = 0
  /** Nobody strikes: the blade takes its time. */
  calm = false
  constructor(readonly profile: Profile, readonly skin: Skin) { this.near = new Float32Array(skin.n * 5); this.hall = new Float32Array(skin.n * 3); this.slot = new Int16Array(skin.n); this.id = new Int16Array(skin.n); this.side = new Float32Array(skin.n * 5 + 40); this.wide = Math.max(...profile.core.map(c => c[2])); this.far = Math.max(...profile.core.map(c => Math.abs(c[1])), ...profile.core.map(c => Math.abs(c[0]))) + 0.1 }
  forget(): void { this.known = false; this.lift.set(0, 0, 0) }

  /** The skin's balls in the hall: all of them once a frame, afterwards only those of the arm that carries the weapon. */
  private skinned(m: Float32Array, all: boolean): void {
    const { skin: s, hall: o } = this
    for (let i = 0; i < s.n; i++) {
      if (!all && !s.arm[i]) continue
      const x = s.at[i * 3]!; const y = s.at[i * 3 + 1]!; const z = s.at[i * 3 + 2]!; let a = 0; let b = 0; let e = 0
      for (let k = i * 4; k < i * 4 + 4; k++) { const w = s.weight[k]!; if (!w) break; const q = s.bone[k]! * 12; a += w * (m[q]! * x + m[q + 1]! * y + m[q + 2]! * z + m[q + 3]!); b += w * (m[q + 4]! * x + m[q + 5]! * y + m[q + 6]! * z + m[q + 7]!); e += w * (m[q + 8]! * x + m[q + 9]! * y + m[q + 10]! * z + m[q + 11]!) }
      o[i * 3] = a; o[i * 3 + 1] = b; o[i * 3 + 2] = e
    }
  }
  /** Limbs as one ball each: from the grip, how big, and which balls are theirs. */
  private readonly limbs = new Float32Array(64 * 6); private limb = 0
  private shift(x: number, y: number, z: number): void {
    const { near: o, count, limbs: l } = this; for (let i = 0; i < count; i += 5) { o[i] = o[i]! + x; o[i + 1] = o[i + 1]! + y; o[i + 2] = o[i + 2]! + z } for (let i = 0; i < this.limb; i += 6) { l[i] = l[i]! + x; l[i + 1] = l[i + 1]! + y; l[i + 2] = l[i + 2]! + z } this.free.fill(-1)
  }
  private bound(from: number, to: number): void {
    const o = this.near; const l = this.limbs; const k = this.limb; let x = 0; let y = 0; let z = 0; const n = (to - from) / 5; if (!n) return
    for (let i = from; i < to; i += 5) { x += o[i]!; y += o[i + 1]!; z += o[i + 2]! } x /= n; y /= n; z /= n; let r = 0; for (let i = from; i < to; i += 5) r = Math.max(r, Math.hypot(o[i]! - x, o[i + 1]! - y, o[i + 2]! - z) + o[i + 3]!)
    l[k] = x; l[k + 1] = y; l[k + 2] = z; l[k + 3] = r + this.wide; l[k + 4] = from; l[k + 5] = to; this.limb += 6
  }
  private gather(grip: Vector3, S: number): void {
    const { skin: s, near: o, far, hall: h } = this; let c = 0; const f = far * far; const { x, y, z } = grip; const k = 1 / S; let from = 0; this.limb = 0
    for (let i = 0; i < s.n; i++) {
      if (i && s.limb[i] !== s.limb[i - 1]) { this.bound(from, c); from = c }
      const a = (h[i * 3]! - x) * k; const b = (h[i * 3 + 1]! - y) * k; const e = (h[i * 3 + 2]! - z) * k; if (a * a + b * b + e * e > f) { this.slot[i] = -1; continue } this.slot[i] = c; this.id[c / 5] = i
      o[c] = a; o[c + 1] = b; o[c + 2] = e; o[c + 3] = s.r[i]! + AIR; o[c + 4] = s.arm[i]!; c += 5
    }
    this.bound(from, c); this.count = c; this.free.fill(-1)
  }
  /** Where the elbow goes when the fist moves by `step`: two bones, bent the way they were. */
  private bend(step: Vector3): void {
    const s = this.arm; const e = this.joint; const a = e.distanceTo(s); const b = e.length(); const way = d0.copy(step).sub(s); const l = way.length(); const d = Math.min((a + b) * 0.998, Math.max(Math.abs(a - b) * 1.02, l)); way.divideScalar(l || 1)
    const pole = d1.copy(e).sub(s); pole.addScaledVector(way, -pole.dot(way)).normalize(); const c = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))); this.elbow.copy(s).addScaledVector(way, a * c).addScaledVector(pole, a * Math.sqrt(1 - c * c)).sub(step); this.crook.copy(this.elbow); this.elbow.normalize()
  }
  /** No further than the arm is long. */
  private within(step: Vector3): void { const d = step.distanceTo(this.arm); if (d > this.long) step.sub(this.arm).multiplyScalar(this.long / d).add(this.arm) }
  /** Moves the fist by `by` (the figure's own axes) and everything round it the other way. */
  private put(step: Vector3, by: Vector3, yaw: Quaternion, low: number): void { const { x, y, z } = step; step.add(tmp.copy(by).applyQuaternion(yaw)); this.within(step); this.shift(x - step.x, y - step.y, z - step.z); this.low = low + step.y; this.bend(step) }
  /** Is there anywhere to point, with a little to choose from? */
  private roomy(): boolean { let n = 0; for (let i = 0; i < N && n < 6; i++) { if (this.isFree(SCATTER[i]!)) n++; else if (n === 0 && i > N / 6) return false } return n > 5 }
  /** Room for the fist: how far (figure metres) it has to come off the body so that a weapon in it can point somewhere. */
  private room(out: Vector3): void {
    const { near: o, limbs: l0 } = this; out.set(0, 0, 0)
    for (let round = 0; round < 10; round++) {
      let worst = 0.001; let hit = -1; for (let g = 0; g < this.limb; g += 6) if ((l0[g]! - out.x) ** 2 + (l0[g + 1]! - out.y) ** 2 + (l0[g + 2]! - out.z) ** 2 < (l0[g + 3]! + ROOM) ** 2) for (let i = l0[g + 4]!; i < l0[g + 5]!; i += 5) { if (o[i + 4]) continue; const d = o[i + 3]! + ROOM - Math.hypot(o[i]! - out.x, o[i + 1]! - out.y, o[i + 2]! - out.z); if (d > worst) { worst = d; hit = i } }
      if (hit < 0) break
      tmp.set(out.x - o[hit]!, out.y - o[hit + 1]!, out.z - o[hit + 2]!); if (tmp.lengthSq() < 1e-8) tmp.set(0, 0, 1); out.addScaledVector(tmp.normalize(), worst + 0.002)
    }
    const l = out.length(); if (l > 0.22) out.multiplyScalar(0.22 / l); if (l > 0) this.within(out)
    this.shift(-out.x, -out.y, -out.z)
    this.bend(out)
  }
  private readonly side: Float32Array; private sides = 0
  /** Only the balls the guard could touch at all, whichever way it is turned. */
  private beside(d: Vector3): void {
    const { near: o, count, side: to } = this; let c = 0; const w = this.profile.wings; const lo = w[0]![0]; const hi = w.at(-1)![1]; const wide = Math.max(...w.map(k => k[2]))
    for (let i = 0; i < count; i += 5) { const r = o[i + 3]!; const t = o[i]! * d.x + o[i + 1]! * d.y + o[i + 2]! * d.z; if (t < lo - r || t > hi + r) continue; if (o[i]! ** 2 + o[i + 1]! ** 2 + o[i + 2]! ** 2 - t * t > (wide + r + 0.04) ** 2) continue; for (let k = 0; k < 4; k++) to[c + k] = o[i + k]!; c += 5 }
    this.sides = c
  }
  /** How deep a blade in this direction would be in the body or the floor; 0: free. */
  private deep(d: Vector3, stop = 0): number {
    const o = this.near; const core = this.profile.core; let worst = 0; const e = d.dot(this.elbow); if (e > this.profile.back) worst = (e - this.profile.back) * 0.2 + 1e-4; else if (e < FORTH) worst = (FORTH - e) * 0.2 + 1e-4
    for (const [a, b, w] of core) { const y = this.low + Math.min(d.y * a, d.y * b) - w * 0.4 * Math.sqrt(Math.max(0, 1 - d.y * d.y)); if (-y > worst) worst = -y }
    if (worst > stop) return worst
    const l = this.limbs; for (let g = 0; g < this.limb; g += 6) { const u = l[g]! * d.x + l[g + 1]! * d.y + l[g + 2]! * d.z; if (l[g]! ** 2 + l[g + 1]! ** 2 + l[g + 2]! ** 2 - u * u > l[g + 3]! ** 2) continue; for (let i = l[g + 4]!; i < l[g + 5]!; i += 5) {
      const x = o[i]!; const y = o[i + 1]!; const z = o[i + 2]!; const t = x * d.x + y * d.y + z * d.z; const side = x * x + y * y + z * z - t * t; const r = o[i + 3]!
      if (side > 0.03) continue
      for (let k = 0; k < core.length; k++) { const c = core[k]!; if (t < c[0] - r || t > c[1] + r) continue; const over = t < c[0] ? c[0] - t : t > c[1] ? t - c[1] : 0; const reach = over > 0 ? c[2] + Math.sqrt(Math.max(0, r * r - over * over)) : r + c[2]; if (side < reach * reach) { const s = Math.sqrt(Math.max(0, side)); if (reach - s > worst) { worst = reach - s; if (worst > stop) return worst } } }
    } }
    return worst
  }
  /** The same for what sticks out to the sides, with the whole turn of the hand. */
  private wings(q: Quaternion): number {
    const { side: o } = this; const count = this.sides; const w = this.profile.wings; const z = d0.set(0, 0, 1).applyQuaternion(q); const y = d1.copy(ACROSS).applyQuaternion(q); const x = tmp.copy(FLAT).applyQuaternion(q); let worst = 0
    for (const c of w) for (const t of [c[0], c[1]]) { const low = this.low + z.y * t - Math.abs(y.y) * c[2] - Math.abs(x.y) * c[3]; if (-low > worst) worst = -low }
    // the forearm as it hangs on a hand turned like this: against the guard, and against what sticks out below the fist
    const h = wr.copy(REACH).applyQuaternion(q).multiplyScalar(-0.072); const e = this.crook; const low = this.profile.core[0]![0]
    for (let i = 0; i < 6; i++) {
      const l = 0.1 + i * 0.16; const a = h.x + (e.x - h.x) * l; const b = h.y + (e.y - h.y) * l; const c = h.z + (e.z - h.z) * l; const t = a * z.x + b * z.y + c * z.z; const r = this.profile.sleeve - i * 0.002
      if (t < -0.085) { const past = Math.max(0, low - t); const d = Math.sqrt(Math.max(0, a * a + b * b + c * c - t * t) + past * past); if (d < r + 0.02) worst = Math.max(worst, r + 0.02 - d) }
      for (const k of w) { if (t < k[0] - r || t > k[1] + r) continue; const u = Math.abs(a * x.x + b * x.y + c * x.z) - k[3] - r; if (u >= 0) continue; const v = Math.abs(a * y.x + b * y.y + c * y.z) - k[2] - r; if (v < 0) worst = Math.max(worst, Math.min(-u, -v)) }
    }
    for (let i = 0; i < count; i += 5) {
      const a = o[i]!; const b = o[i + 1]!; const c = o[i + 2]!; const t = a * z.x + b * z.y + c * z.z; const r = o[i + 3]!
      for (const k of w) { if (t < k[0] - r || t > k[1] + r) continue; const u = Math.abs(a * x.x + b * x.y + c * x.z) - k[3] - r; if (u >= 0) continue; const v = Math.abs(a * y.x + b * y.y + c * y.z) - k[2] - r; if (v < 0) worst = Math.max(worst, Math.min(-u, -v)) }
    }
    return worst
  }
  /** From one direction towards another as far as the way is free; returns the share. */
  private along(a: Vector3, b: Vector3, out: Vector3): number {
    const w = a.angleTo(b); if (w < 1e-4) { out.copy(b); return this.deep(b) > 0 ? 0 : 1 }
    const n = Math.ceil(w / 0.09); let good = 0; axis.crossVectors(a, b); if (axis.lengthSq() < 1e-8) axis.set(a.y, -a.x, 0.001); axis.normalize()
    for (let i = 1; i <= n; i++) { out.copy(a).applyAxisAngle(axis, (w * i) / n); if (this.deep(out) > 0) break; good = i }
    if (good === n) { out.copy(b); return 1 }
    let lo = good / n; let hi = (good + 1) / n; for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2; out.copy(a).applyAxisAngle(axis, w * m); if (this.deep(out) > 0) hi = m; else lo = m }
    out.copy(a).applyAxisAngle(axis, w * lo); return lo
  }
  /** Is a direction free? Asked once a picture at most, and first of all the ball that stood in its way last time. */
  private isFree(i: number): boolean { const f = this.free[i]!; if (f >= 0) return f === 1; const k = this.ask(DIRS[i]!, this.last[i]!); this.last[i] = k; this.free[i] = k < 0 ? 1 : 0; return k < 0 }
  private meets(at: number, x: number, y: number, z: number): boolean {
    const o = this.near; const core = this.profile.core; const a = o[at]!; const b = o[at + 1]!; const c = o[at + 2]!; const t = a * x + b * y + c * z; const side = a * a + b * b + c * c - t * t; if (side > 0.04) return false; const r = o[at + 3]!
    for (let k = 0; k < core.length; k++) { const w = core[k]!; if (t < w[0] - r || t > w[1] + r) continue; const over = t < w[0] ? w[0] - t : t > w[1] ? t - w[1] : 0; const need = over > 0 ? w[2] + Math.sqrt(Math.max(0, r * r - over * over)) : r + w[2]; if (side < need * need) return true }
    return false
  }
  /** What stands in the way of a blade: a ball of the skin, 30000 for the wrist or the floor, -1 for nothing. */
  private ask(d: Vector3, first: number): number {
    const { limbs: l, slot } = this; const core = this.profile.core; const { x, y, z } = d; const e = x * this.elbow.x + y * this.elbow.y + z * this.elbow.z; if (e > this.profile.back || e < FORTH) return 30000
    const flat = 0.4 * Math.sqrt(Math.max(0, 1 - y * y)); for (const c of core) if (this.low + Math.min(y * c[0], y * c[1]) - c[2] * flat < 0) return 30000
    if (first >= 0 && first < 30000 && slot[first]! >= 0 && this.meets(slot[first]!, x, y, z)) return first
    for (let g = 0; g < this.limb; g += 6) { const a = l[g]!; const b = l[g + 1]!; const c = l[g + 2]!; const t = a * x + b * y + c * z; const r = l[g + 3]!; if (t < -r - 0.7 || a * a + b * b + c * c - t * t > r * r) continue; for (let i = l[g + 4]!; i < l[g + 5]!; i += 5) if (this.meets(i, x, y, z)) return this.id[i / 5]! }
    return -1
  }
  /** Is the way between two directions free, as far as the map knows? */
  private sees(a: Vector3, b: Vector3): boolean {
    const w = a.angleTo(b); const n = Math.ceil(w / 0.1); if (n < 2) return true; const s = Math.sin(w); if (s < 1e-3) return false
    for (let i = 1; i < n; i++) { const p = Math.sin(w * (1 - i / n)) / s; const q = Math.sin((w * i) / n) / s; if (!this.isFree(nearest(a.x * p + b.x * q, a.y * p + b.y * q, a.z * p + b.z * q))) return false }
    return true
  }
  /** The nearest free direction to `d`, if `d` itself is not. */
  private out(d: Vector3, to: Vector3): boolean {
    let best = -1; let k = -2; for (let i = 0; i < N; i++) { const c = DIRS[i]!.dot(d); if (c > k && this.isFree(i)) { k = c; best = i } }
    if (best < 0) return false
    // back towards it, to the very edge of what is free
    to.copy(DIRS[best]!); this.along(DIRS[best]!, d, to); return true
  }
  /** One step on the way round the body: over free neighbours to the free direction that lies nearest to the goal. */
  private round(a: Vector3, goal: Vector3, to: Vector3): void {
    const start = nearest(a.x, a.y, a.z); this.cost.fill(1e9); this.from.fill(-1); const open: number[] = [start]; this.cost[start] = 0; let best = start; let score = 9
    if (!this.isFree(start)) { let k = -1; for (const j of NEXT[start]!) if (this.isFree(j)) { k = j; break } if (k < 0) { to.copy(a); return } open[0] = k; this.cost[k] = 0; best = k }
    const seen = this.done; seen.fill(0); const off = (i: number): number => { const d = DIRS[i]!; return Math.acos(Math.max(-1, Math.min(1, d.x * goal.x + d.y * goal.y + d.z * goal.z))) }; const rate = this.rate
    while (open.length) {
      let at = 0; let low = 1e9; for (let i = 0; i < open.length; i++) { const f = rate[open[i]!]!; if (f < low) { low = f; at = i } }
      const i = open.splice(at, 1)[0]!; if (seen[i]) continue; seen[i] = 1; const o = off(i); const s = o + this.cost[i]! * 0.04; if (s < score) { score = s; best = i } if (o < 0.09) break
      for (const j of NEXT[i]!) { if (seen[j] || !this.isFree(j)) continue; const c = this.cost[i]! + 0.115; if (c < this.cost[j]!) { this.cost[j] = c; rate[j] = c * 0.6 + off(j); this.from[j] = i; open.push(j) } }
    }
    const way: number[] = []; for (let i = best; i >= 0; i = this.from[i]!) way.push(i)
    // From the last of them to the very edge of what is free; then the furthest place on the way that can be seen from here.
    if (way.length < 3 || this.sees(a, DIRS[best]!)) { this.along(DIRS[best]!, goal, to); return }
    for (const i of way) if (this.sees(a, DIRS[i]!)) { to.copy(DIRS[i]!); return }
    to.copy(DIRS[way.at(-2)!]!)
  }

  /** `want`: the hand as the recording turns it (hall). Gives it back turned so that the weapon is clear of its bearer and of the floor, and moves the grip where the fist has no room. */
  clear(want: Quaternion, yaw: Quaternion, m: Float32Array, grip: Vector3, S: number, floor: number, elbow: Vector3, shoulder: Vector3, reach: number, dt: number, first: boolean): boolean {
    const before = first ? 0 : this.off; const moved = this.clearOnce(want, yaw, m, grip, S, floor, elbow, shoulder, reach, dt, first); this.off = Math.max(before, this.off); return moved
  }
  private clearOnce(want: Quaternion, yaw: Quaternion, m: Float32Array, grip: Vector3, S: number, floor: number, elbow: Vector3, shoulder: Vector3, reach: number, dt: number, first: boolean): boolean {
    this.skinned(m, first); const ask = want.clone(); const at = grip.clone(); const held = this.held.clone(); const known = this.known; const { lift, base } = this
    // a fist that had to make room comes back slowly; the later rounds of a picture start from where it is
    if (first) { this.looks = LOOKS; const l = lift.length(); if (l > 0) lift.multiplyScalar(Math.max(0, 1 - (dt * 0.4) / l)); base.copy(lift) } else base.set(0, 0, 0)
    let moved = this.solve(want, yaw, grip, S, floor, elbow, shoulder, reach, dt); if (!this.tight) return moved
    // Nowhere to point (on the knees, close to the floor, by the head): the fist looks for the nearest place where there is.
    const start = base.clone(); const spots = SPOTS.map(p => p.clone().add(start)).filter(p => p.lengthSq() < 0.2).sort((p, q) => p.distanceToSquared(start) + p.lengthSq() * 0.3 - q.distanceToSquared(start) - q.lengthSq() * 0.3); let least = this.stuck; const best = start.clone(); const go = (p: Vector3): void => { base.copy(p); want.copy(ask); grip.copy(at); this.held.copy(known ? held : qa.copy(yaw).invert().multiply(ask)); this.known = true; moved = this.solve(want, yaw, grip, S, floor, elbow, shoulder, reach, dt) }
    let tries = 0; for (const p of spots) { if (this.looks <= 0) break; this.looks--; base.copy(p); if (!this.fits(yaw, at, S, floor, elbow, shoulder, reach)) continue; go(p); if (this.stuck < least) { least = this.stuck; best.copy(p) } if (!this.tight || ++tries > 7) break }
    if (this.tight) go(best)
    if (first) lift.copy(base); else lift.add(base); return moved
  }
  /** The body round a fist at `grip` moved by `base`. */
  private stand(yaw: Quaternion, grip: Vector3, S: number, floor: number, elbow: Vector3, shoulder: Vector3, reach: number): Vector3 {
    this.joint.copy(elbow).sub(grip).divideScalar(S); this.arm.copy(shoulder).sub(grip).divideScalar(S); this.long = reach; this.gather(grip, S); const step = new Vector3(); const low = (grip.y - floor) / S - 0.006; if (this.base.lengthSq() > 0) this.put(step, this.base, yaw, low); const push = new Vector3(); this.room(push); step.add(push); this.low = low + step.y; this.bend(step); this.free.fill(-1); return step
  }
  private fits(yaw: Quaternion, grip: Vector3, S: number, floor: number, elbow: Vector3, shoulder: Vector3, reach: number): boolean { this.stand(yaw, grip, S, floor, elbow, shoulder, reach); return this.roomy() }
  private solve(want: Quaternion, yaw: Quaternion, grip: Vector3, S: number, floor: number, elbow: Vector3, shoulder: Vector3, reach: number, dt: number): boolean {
const step = this.stand(yaw, grip, S, floor, elbow, shoulder, reach); const shoved = step.lengthSq() > 1e-8; grip.addScaledVector(step, S); this.stuck = 0
    const goal = z0.set(0, 0, 1).applyQuaternion(want).clone(); const now = new Vector3(); const to = new Vector3(); const hand = new Quaternion()
    if (!this.known) { if (this.deep(goal) > 0) { if (!this.out(goal, to)) { to.copy(goal); this.stuck = this.deep(goal, 9) } } else to.copy(goal); hand.copy(want); hand.premultiply(qa.setFromUnitVectors(goal, to)) } else {
      hand.copy(yaw).multiply(this.held); now.set(0, 0, 1).applyQuaternion(hand)
      // the body moved into the blade: it is pushed off
      if (this.deep(now) > 0) { if (this.out(now, to)) { hand.premultiply(qa.setFromUnitVectors(now, to)); now.copy(to) } else { this.stuck = this.deep(now, 9) } }
      let left = Math.max((this.calm ? STROLL : HURRY) * dt, 0.02); let hop = 0
      if (this.along(now, goal, to) === 1) { hand.premultiply(qa.setFromUnitVectors(now, to)); now.copy(to) }
      else while (left > 1e-3 && hop++ < 6) { this.round(now, goal, to); const w = now.angleTo(to); if (w < 1e-3) break; const k = Math.min(1, left / w); tmp.copy(now); axis.crossVectors(now, to); if (axis.lengthSq() < 1e-10) break; axis.normalize(); now.applyAxisAngle(axis, w * k).normalize(); hand.premultiply(qa.setFromUnitVectors(tmp, now)); left -= w * k; if (this.along(now, goal, tmp3) === 1) { const v = now.angleTo(goal); if (v <= left) { hand.premultiply(qa.setFromUnitVectors(now, goal)); now.copy(goal); break } } }
    }
    // The edge: as recorded, eased; the guard and the sickle's horns turned out of the body.
    now.set(0, 0, 1).applyQuaternion(hand); const like = qb.setFromUnitVectors(goal, now).multiply(want); const a = tmp2.copy(ACROSS).applyQuaternion(hand); const b = tmp3.copy(ACROSS).applyQuaternion(like); let turn = Math.atan2(axis.crossVectors(a, b).dot(now), a.dot(b)); if (this.known) turn = Math.max(-(this.calm ? STROLL : HURRY) * dt, Math.min((this.calm ? STROLL : HURRY) * dt, turn))
    // (and never so far that the wrist breaks)
    const fist = tmp2.copy(REACH).applyQuaternion(hand); const arm = tmp3.copy(this.elbow).negate().addScaledVector(now, this.elbow.dot(now)); if (arm.lengthSq() > 0.05) { arm.normalize(); const free = Math.atan2(axis.crossVectors(fist, arm).dot(now), fist.dot(arm)); const past = Math.atan2(Math.sin(turn - free), Math.cos(turn - free)); turn = free + Math.max(-BEND, Math.min(BEND, past)) }
    this.beside(now); const base = hand.clone(); let best = 9; let pick = turn; for (let i = 0; i < 25; i++) { const e = turn + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.13; hand.copy(base).premultiply(qa.setFromAxisAngle(now, e)); const w = this.wings(hand); if (w < best - 0.002) { best = w; pick = e } if (w === 0) break }
    // no further than needed: the turn of the wrist runs on without steps
    if (best === 0 && Math.abs(pick - turn) > 1e-6) { let far = pick; let near = turn + (Math.abs(pick - turn) - 0.13) * Math.sign(pick - turn); for (let k = 0; k < 5; k++) { const m = (far + near) / 2; hand.copy(base).premultiply(qa.setFromAxisAngle(now, m)); if (this.wings(hand) === 0) far = m; else near = m } pick = far }
    hand.copy(base).premultiply(qa.setFromAxisAngle(now, pick)).normalize(); this.off = hand.angleTo(want); this.stuck = Math.max(this.stuck, best > 8 ? 0 : best); const moved = dt > 0 ? shoved || this.off > 1e-3 : step.lengthSq() > 1e-6 || this.off > 0.012
    want.copy(hand); this.held.copy(yaw).invert().multiply(hand).normalize(); this.known = true; this.tight = this.stuck > 0.004; return moved
  }
}
const [wr, tmp2, tmp3] = [new Vector3(), new Vector3(), new Vector3()]
