/** Does a weapon go through its own bearer? Not guessed with round limbs: the posed triangles of the figure against lines all over the weapon. For the tests and scripts/swords.mjs. */
import court from '../../src/game/stage/court.json' with { type: 'json' }

const BONES = court.rig.bones; const H = (court.rig.pivots as unknown as Record<string, number[]>).handR!; const G = [H[0]! - 0.0228, H[1]! - 0.0661, H[2]!]
/** From (y along the guard, z along the blade) of a weapon to the model as sculpted. */
const at = (y: number, z: number, x = 0): number[] => [G[0]! + 0.766 * y + 0.6428 * x, G[1]! + 0.6428 * y - 0.766 * x, G[2]! + z]
type Line = [number[], number[]]
const sword = (long: number, wide: number): Line[] => [[at(0, -0.215), at(0, -0.09)], [at(-0.17, 0.15), at(0.17, 0.15)], [at(0, 0.1), at(0, long)], [at(wide, 0.21), at(wide, long - 0.1)], [at(-wide, 0.21), at(-wide, long - 0.1)], [at(wide, long - 0.1), at(0, long)], [at(-wide, long - 0.1), at(0, long)], [at(-wide, 0.45), at(wide, 0.45)], [at(-wide, 0.7), at(wide, 0.7)]]
const sickle: Line[] = [[at(0, -0.66), at(0, -0.09)], [at(0, 0.09), at(0, 0.98)], [at(-0.3, 0.6), at(0.3, 0.6)], [at(-0.29, 0.7), at(0.29, 0.7)], [at(-0.25, 0.8), at(0.25, 0.8)], [at(-0.155, 0.9), at(0.155, 0.9)], [at(-0.3, 0.57), at(-0.155, 0.9)], [at(0.3, 0.57), at(0.155, 0.9)]]
export const WEAPONS: Record<string, Line[]> = { ruler: sword(1.005, 0.06), vance: sword(1.09, 0.071), regent: sickle }

export interface Shape { pos: ArrayLike<number>; idx: ArrayLike<number>; skin: ArrayLike<number>; weight: ArrayLike<number> /* any scale */ }
const HOLDS = new Set(['handR', 'fingR', 'tipR', 'thumbR'].map(b => BONES.indexOf(b))); const CAPE = new Set(['cape', 'cape2', 'cape3'].map(b => BONES.indexOf(b)))
export interface Hit { /** metres of weapon inside */ deep: number; what: string }

export class Pierce {
  private readonly tris: Uint32Array; private readonly own: Uint8Array; private readonly q: Float32Array; private readonly n: number
  constructor(private readonly s: Shape, private readonly lines: Line[]) {
    const n = this.n = s.pos.length / 3; this.q = new Float32Array(n * 3); const main = new Uint8Array(n)
    for (let i = 0; i < n; i++) { let best = -1; for (let k = 0; k < 4; k++) if (s.weight[i * 4 + k]! > best) { best = s.weight[i * 4 + k]!; main[i] = s.skin[i * 4 + k]! } }
    const t: number[] = []; const o: number[] = []
    for (let i = 0; i < s.idx.length; i += 3) { const [a, b, c] = [s.idx[i]!, s.idx[i + 1]!, s.idx[i + 2]!]; const m = [main[a]!, main[b]!, main[c]!]; if (m.some(v => v === 0) || m.some(v => HOLDS.has(v))) continue; t.push(a, b, c); o.push(m[0]!) }
    this.tris = new Uint32Array(t); this.own = new Uint8Array(o)
  }
  /** `m`: Body.m (three rows of four a bone). */
  look(m: Float32Array, pos: ArrayLike<number> = this.s.pos): Hit[] {
    const { q, n, s } = this
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3]!; const y = pos[i * 3 + 1]!; const z = pos[i * 3 + 2]!; let a = 0; let b = 0; let c = 0; let w = 0
      for (let k = 0; k < 4; k++) { const g = s.weight[i * 4 + k]!; if (!g) continue; const o = s.skin[i * 4 + k]! * 12; w += g; a += g * (m[o]! * x + m[o + 1]! * y + m[o + 2]! * z + m[o + 3]!); b += g * (m[o + 4]! * x + m[o + 5]! * y + m[o + 6]! * z + m[o + 7]!); c += g * (m[o + 8]! * x + m[o + 9]! * y + m[o + 10]! * z + m[o + 11]!) }
      q[i * 3] = a / w; q[i * 3 + 1] = b / w; q[i * 3 + 2] = c / w
    }
    const to = (p: number[]): [number, number, number] => [0, 1, 2].map(r => m[r * 4]! * p[0]! + m[r * 4 + 1]! * p[1]! + m[r * 4 + 2]! * p[2]! + m[r * 4 + 3]!) as [number, number, number]
    const out = new Map<string, number>()
    for (const [A, B] of this.lines) {
      const a = to(A); const b = to(B); const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const; const len = Math.hypot(...d); const lo = [0, 1, 2].map(k => Math.min(a[k]!, b[k]!)); const hi = [0, 1, 2].map(k => Math.max(a[k]!, b[k]!)); const cuts = new Map<string, number[]>()
      for (let t = 0; t < this.tris.length; t += 3) {
        const i = this.tris[t]! * 3; const j = this.tris[t + 1]! * 3; const k = this.tris[t + 2]! * 3; let skip = false
        for (let e = 0; e < 3 && !skip; e++) { const u = q[i + e]!; const v = q[j + e]!; const w = q[k + e]!; if ((u < lo[e]! && v < lo[e]! && w < lo[e]!) || (u > hi[e]! && v > hi[e]! && w > hi[e]!)) skip = true }
        if (skip) continue
        const e1x = q[j]! - q[i]!; const e1y = q[j + 1]! - q[i + 1]!; const e1z = q[j + 2]! - q[i + 2]!; const e2x = q[k]! - q[i]!; const e2y = q[k + 1]! - q[i + 1]!; const e2z = q[k + 2]! - q[i + 2]!
        const px = d[1] * e2z - d[2] * e2y; const py = d[2] * e2x - d[0] * e2z; const pz = d[0] * e2y - d[1] * e2x; const det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue
        const sx = a[0] - q[i]!; const sy = a[1] - q[i + 1]!; const sz = a[2] - q[i + 2]!; const u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue
        const qx = sy * e1z - sz * e1y; const qy = sz * e1x - sx * e1z; const qz = sx * e1y - sy * e1x; const v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < 0 || u + v > 1) continue
        const r = (e2x * qx + e2y * qy + e2z * qz) / det; if (r < 0 || r > 1) continue
        const bone = this.own[t / 3]!; const name = CAPE.has(bone) ? 'cape' : BONES[bone]!; let c = cuts.get(name === 'cape' ? name : 'body'); if (!c) cuts.set(name === 'cape' ? name : 'body', c = []); c.push(r * len); const key = name; out.set(key, Math.max(out.get(key) ?? 0, 0.001))
      }
      // between the first way in and the last way out
      const c = cuts.get('body'); if (c) { const deep = c.length > 1 ? Math.max(...c) - Math.min(...c) : Math.min(c[0]!, len - c[0]!); for (const k of out.keys()) if (k !== 'cape') out.set(k, Math.max(out.get(k)!, deep)) }
      const k = cuts.get('cape'); if (k) out.set('cape', Math.max(out.get('cape')!, 0.01))
    }
    return [...out].map(([what, deep]) => ({ what, deep }))
  }
}
