/** Recorded human movement (CMU) onto our squat skeleton: turns are carried over bone by bone, the feet are planted again by inverse kinematics, arms are kept out of the body. */
import { readFileSync } from 'node:fs'
import { Matrix4, Quaternion, Vector3 } from 'three'

export interface Rig { bones: string[]; parents: Record<string, string>; pivots: Record<string, [number, number, number]>; armDir: number[]; palm: number[] }
export const rig = JSON.parse(readFileSync(new URL('../sculpt/rig.json', import.meta.url), 'utf8')) as Rig
export const V = (a: readonly number[]): Vector3 => new Vector3(a[0], a[1], a[2])
/** One moment: where the hips are, and the turn of every bone in the world. */
export interface Frame { hips: Vector3; g: Record<string, Quaternion> }
export interface Take { fps: number; frames: Frame[] }

interface Node { name: string; translation?: number[]; children?: number[] }
const cache = new Map<string, { nodes: Node[]; parent: number[]; rot: (Float32Array | null)[]; pos: Float32Array; n: number }>()
const load = (file: string): NonNullable<ReturnType<typeof cache.get>> => {
  const had = cache.get(file); if (had) return had
  const b = readFileSync(file); const len = b.readUInt32LE(12); const j = JSON.parse(b.subarray(20, 20 + len).toString()) as { nodes: Node[]; animations: { channels: { sampler: number; target: { node: number; path: string } }[]; samplers: { output: number }[] }[]; accessors: { bufferView: number; byteOffset?: number; count: number }[]; bufferViews: { byteOffset?: number; byteLength: number }[] }
  const bin = b.subarray(28 + len); const read = (i: number, n: number): Float32Array<ArrayBuffer> => { const a = j.accessors[i]!; const at = (j.bufferViews[a.bufferView]!.byteOffset ?? 0) + (a.byteOffset ?? 0); return new Float32Array(new Uint8Array(bin.subarray(at, at + a.count * n * 4)).buffer) }
  const rot: (Float32Array | null)[] = j.nodes.map(() => null); let pos = new Float32Array(3)
  for (const c of j.animations[0]!.channels) { const out = j.animations[0]!.samplers[c.sampler]!.output; if (c.target.path === 'rotation') rot[c.target.node] = read(out, 4); else if (c.target.path === 'translation' && c.target.node === 0) pos = read(out, 3) }
  const parent = j.nodes.map(() => -1); j.nodes.forEach((n, i) => { for (const c of n.children ?? []) parent[c] = i })
  const o = { nodes: j.nodes, parent, rot, pos, n: pos.length / 3 }; cache.set(file, o); return o
}
/** World turns and joint places of the recorded body at frame i. */
const source = (s: ReturnType<typeof load>, i: number): { g: Record<string, Quaternion>; p: Record<string, Vector3> } => {
  const g: Quaternion[] = []; const p: Vector3[] = []; const G: Record<string, Quaternion> = {}; const P: Record<string, Vector3> = {}
  s.nodes.forEach((n, k) => {
    const r = s.rot[k]; const q = r ? new Quaternion(r[i * 4], r[i * 4 + 1], r[i * 4 + 2], r[i * 4 + 3]) : new Quaternion(); const up = s.parent[k]!; const t = k === 0 ? new Vector3(s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]) : V(n.translation ?? [0, 0, 0])
    if (up < 0) { g[k] = q; p[k] = t } else { g[k] = g[up]!.clone().multiply(q); p[k] = t.applyQuaternion(g[up]!).add(p[up]!) }
    G[n.name] = g[k]!; P[n.name] = p[k]!
  })
  return { g: G, p: P }
}
const mid = (a: Quaternion, b: Quaternion, k: number): Quaternion => a.clone().slerp(b, k)
const dirTo = (from: number[], to: number[]): Quaternion => new Quaternion().setFromUnitVectors(V(from).normalize(), V(to).normalize())
const sub = (a: readonly number[], b: readonly number[]): number[] => [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!]
const P = rig.pivots
export const LEG = { thigh: V(sub(P.shinL!, P.legL!)).length(), shin: V(sub(P.footL!, P.shinL!)).length() }
const SOLE = P.footL![1]
/** Our resting direction of a limb laid onto the recorded one, so that the same turn means the same place in the room. */
const lay: Record<string, Quaternion> = {}
for (const s of ['L', 'R'] as const) {
  const m = s === 'L' ? 1 : -1; const arm = [rig.armDir[0]! * m, rig.armDir[1]!, 0]
  for (const n of ['arm', 'fore', 'hand']) lay[n + s] = dirTo(arm, [m, 0, 0])
  lay[`leg${s}`] = dirTo(sub(P[`shin${s}`]!, P[`leg${s}`]!), [0.342 * m, -0.94, 0]); lay[`shin${s}`] = dirTo([sub(P[`foot${s}`]!, P[`shin${s}`]!)[0]!, -1, 0], [0.342 * m, -0.94, 0])
}
/** Two bones towards a point; the joint bends to the side of `pole`. */
export const reach = (from: Vector3, to: Vector3, a: number, b: number, pole: Vector3): { mid: Vector3; end: Vector3 } => {
  const d = to.clone().sub(from); const L = Math.min(Math.max(d.length(), Math.abs(a - b) + 1e-3), (a + b) * 0.9985); d.normalize(); const x = (a * a - b * b + L * L) / (2 * L); const h = Math.sqrt(Math.max(0, a * a - x * x)); const side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize()
  return { mid: from.clone().addScaledVector(d, x).addScaledVector(side, h), end: from.clone().addScaledVector(d, L) }
}
const turnOnto = (q: Quaternion, rest: Vector3, dir: Vector3): void => { const now = rest.clone().applyQuaternion(q).normalize(); q.premultiply(new Quaternion().setFromUnitVectors(now, dir.clone().normalize())) }

export interface Cut { from: string; a?: number; b?: number; fps?: number; mirror?: boolean; /** played at this speed */ speed?: number; dir?: string }
export const SCALE = (LEG.thigh + LEG.shin) / (0.429 + 0.411)

/** The raw carry-over of seconds a … b. */
export const take = (cut: Cut): Take => {
  const s = load(`${cut.dir ?? process.env.MOCAP}/${cut.from}.glb`); const fps = cut.fps ?? 30; const a = cut.a ?? 0; const b = Math.min(cut.b ?? 1e9, (s.n - 1) / 60); const step = (cut.speed ?? 1) / fps; const n = Math.max(1, Math.floor((b - a) / step + 1e-6) + 1); const frames: Frame[] = []; const want: { L: Vector3; R: Vector3 }[] = []
  for (let k = 0; k < n; k++) {
    const t = Math.min((s.n - 1), (a + k * step) * 60); const i = Math.floor(t); const { g, p } = source(s, i); const nx = source(s, Math.min(s.n - 1, i + 1)); const u = t - i
    for (const q in g) g[q]!.slerp(nx.g[q]!, u); for (const q in p) p[q]!.lerp(nx.p[q]!, u)
    const o: Record<string, Quaternion> = { root: new Quaternion(), hips: g.root!.clone(), spine: mid(g.lowerback!, g.upperback!, 0.6), chest: g.thorax!.clone(), neck: mid(g.lowerneck!, g.upperneck!, 0.5), head: g.head!.clone() }
    for (const [S, l] of [['L', 'l'], ['R', 'r']] as const) {
      o[`clav${S}`] = g[`${l}clavicle`]!.clone(); o[`arm${S}`] = g[`${l}humerus`]!.clone().multiply(lay[`arm${S}`]!); o[`fore${S}`] = mid(g[`${l}radius`]!, g[`${l}wrist`]!, 0.6).multiply(lay[`fore${S}`]!); o[`hand${S}`] = g[`${l}hand`]!.clone().multiply(lay[`hand${S}`]!)
      o[`leg${S}`] = g[`${l}femur`]!.clone().multiply(lay[`leg${S}`]!); o[`shin${S}`] = g[`${l}tibia`]!.clone().multiply(lay[`shin${S}`]!); o[`foot${S}`] = g[`${l}foot`]!.clone(); o[`toe${S}`] = g[`${l}toes`]!.clone()
      for (const f of ['fing', 'tip', 'thumb']) o[f + S] = o[`hand${S}`]!.clone()
    }
    frames.push({ hips: p.root!.clone().multiplyScalar(SCALE), g: o }); want.push({ L: p.lfoot!.clone().multiplyScalar(SCALE), R: p.rfoot!.clone().multiplyScalar(SCALE) })
  }
  // The recording's own ground, and its ankles' height on it, laid on ours.
  const low = Math.min(...want.flatMap(w => [w.L.y, w.R.y]).sort((x, y) => x - y).slice(0, Math.max(3, n >> 3)).slice(-1)); const shift = SOLE - low
  frames.forEach((f, k) => { f.hips.y += shift; for (const S of ['L', 'R'] as const) want[k]![S].y += shift })
  const out: Take = { fps, frames }; plant(out, want); return cut.mirror ? mirror(out) : out
}

/** World places of all joints of a frame. */
export const places = (f: Frame, only?: string[]): Record<string, Vector3> => { const o: Record<string, Vector3> = { root: new Vector3(), hips: f.hips }; for (const b of rig.bones) { const up = rig.parents[b]; if (!up || b === 'hips' || !f.g[up]) continue; if (only && !only.includes(b) && !['spine', 'chest'].includes(b)) continue; o[b] = V(sub(P[b]!, P[up]!)).applyQuaternion(f.g[up]!).add(o[up]!) } return o }

/** Feet: an ankle that rests in the recording stands dead still in ours, then the leg is bent to reach it. */
export const plant = (t: Take, want: { L: Vector3; R: Vector3 }[]): void => {
  const n = t.frames.length
  for (const S of ['L', 'R'] as const) {
    const at = want.map(w => w[S]); const still = at.map((p, i) => { const q = at[Math.min(n - 1, i + 1)]!; const o = at[Math.max(0, i - 1)]!; const v = q.distanceTo(o) * t.fps / Math.max(1, Math.min(n - 1, i + 1) - Math.max(0, i - 1)); return p.y < SOLE + 0.03 && v < 0.16 })
    const goal = at.map(p => p.clone()); const hold = still.map(() => 0)
    for (let i = 0; i < n;) { if (!still[i]) { i++; continue } let j = i; while (j < n && still[j]) j++; if (j - i >= 3) { const c = at.slice(i, j).reduce((s, p) => s.add(p), new Vector3()).divideScalar(j - i); c.y = SOLE; for (let k = i; k < j; k++) { goal[k]!.copy(c); hold[k] = 1 } } i = j }
    const soft = hold.map((_, i) => { let s = 0; let w = 0; for (let k = -3; k <= 3; k++) { const h = hold[Math.max(0, Math.min(n - 1, i + k))]!; s += h * (4 - Math.abs(k)); w += 4 - Math.abs(k) } return hold[i] ? 1 : s / w })
    // the held place spreads a little into its neighbours, so nothing snaps
    t.frames.forEach((f, i) => { let g = goal[i]!; if (!hold[i] && soft[i]! > 0) { let near = -1; for (let k = 1; k <= 3 && near < 0; k++) near = hold[i - k] ? i - k : hold[i + k] ? i + k : -1; if (near >= 0) g = at[i]!.clone().lerp(at[i]!.clone().add(goal[near]!).sub(at[near]!), soft[i]!) } g.y = Math.max(g.y, SOLE - 0.004); step(f, S, g, hold[i] ? 1 : soft[i]!) })
  }
}
export const step = (f: Frame, S: 'L' | 'R', goal: Vector3, flat = 0): void => {
  const hip = V(sub(P[`leg${S}`]!, P.hips!)).applyQuaternion(f.g.hips!).add(f.hips); const pole = new Vector3(0, 0, 1).applyQuaternion(f.g[`leg${S}`]!).add(new Vector3(0, 0, 0.6).applyQuaternion(f.g[`shin${S}`]!)); const r = reach(hip, goal, LEG.thigh, LEG.shin, pole)
  turnOnto(f.g[`leg${S}`]!, V(sub(P[`shin${S}`]!, P[`leg${S}`]!)), r.mid.clone().sub(hip)); turnOnto(f.g[`shin${S}`]!, V(sub(P[`foot${S}`]!, P[`shin${S}`]!)), r.end.clone().sub(r.mid))
  // a standing foot lies flat: only its heading stays; toes never point through the floor
  const q = f.g[`foot${S}`]!; const z = new Vector3(0, 0, 1).applyQuaternion(q); const head = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(z.x, z.z)); if (Math.hypot(z.x, z.z) > 0.3) { const heel = Math.max(0, 1 - Math.max(0, goal.y - SOLE) / 0.03); q.slerp(head, flat * heel * 0.9) }
  const toe = V(sub(P[`toe${S}`]!, P[`foot${S}`]!)).applyQuaternion(q).add(r.end); const least = 0.03; if (toe.y < least) { const flatDir = V(sub(P[`toe${S}`]!, P[`foot${S}`]!)).applyQuaternion(q); const d = flatDir.clone(); d.y += least - toe.y; q.premultiply(new Quaternion().setFromUnitVectors(flatDir.normalize(), d.normalize())) }
  const tq = f.g[`toe${S}`]!; tq.copy(q); const tz = new Vector3(0, 0, 1).applyQuaternion(q); if (tz.y < -0.08 && r.end.y < SOLE + 0.12) tq.slerp(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(tz.x, tz.z)), 0.85)
}
export const mirror = (t: Take): Take => ({ fps: t.fps, frames: t.frames.map(f => { const g: Record<string, Quaternion> = {}; for (const k in f.g) { const q = f.g[k]!; const o = /[LR]$/.test(k) ? k.slice(0, -1) + (k.endsWith('L') ? 'R' : 'L') : k; g[o] = new Quaternion(q.x, -q.y, -q.z, q.w) } return { hips: new Vector3(-f.hips.x, f.hips.y, f.hips.z), g } }) })
/** Facing +z at the start and standing over the origin; `still`: keeps it there all the time (the game moves the body). */
export const centre = (t: Take, o: { still?: boolean; yaw?: number; at?: number } = {}): Take => {
  const f0 = t.frames[Math.round((o.at ?? 0) * (t.frames.length - 1))]!; const z = new Vector3(0, 0, 1).applyQuaternion(f0.g.hips!).add(new Vector3(0, 0, 1).applyQuaternion(f0.g.chest!)); const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.atan2(z.x, z.z) + (o.yaw ?? 0)); const c = f0.hips.clone(); c.y = 0
  for (const f of t.frames) { f.hips.sub(c).applyQuaternion(q); for (const k in f.g) if (k !== 'root') f.g[k]!.premultiply(q) }
  if (o.still) { const n = t.frames.length; const v = t.frames.at(-1)!.hips.clone().sub(t.frames[0]!.hips).divideScalar(Math.max(1, n - 1)); t.frames.forEach((f, i) => { f.hips.x -= v.x * i; f.hips.z -= v.z * i }) }
  return t
}
export { Matrix4, Quaternion, Vector3 }
