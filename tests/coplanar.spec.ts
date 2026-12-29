import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import court from '@/game/stage/court.json'

/** Two faces in one plane flicker. Looks for faces of one model that face the same way, lie within 3 mm and overlap. */
const file = readFileSync('public/models/court.bin'); const bin = file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer
interface Entry { at: number; verts: number; tris: number; min: number[]; size: number; skinned?: boolean }
const faces = (m: Entry): Float32Array => { const pad = (n: number): number => Math.ceil(n / 4) * 4; const raw = new Uint16Array(bin, m.at, m.verts * 4); const at = m.at + pad(m.verts * 8) + m.verts * (m.skinned ? 16 : 8); const idx = m.verts > 65535 ? new Uint32Array(bin, at, m.tris * 3) : new Uint16Array(bin, at, m.tris * 3); const o = new Float32Array(m.tris * 9); idx.forEach((v, i) => { for (let a = 0; a < 3; a++) o[i * 3 + a] = m.min[a]! + (raw[v * 4 + a]! / 65535) * m.size }); return o }
const tints = (m: Entry): number[][] => { const pad = (n: number): number => Math.ceil(n / 4) * 4; const at = m.at + pad(m.verts * 8) + m.verts * 4; const c = new Uint8Array(bin, at, m.verts * 4); const at2 = at + m.verts * (m.skinned ? 12 : 4); const idx = m.verts > 65535 ? new Uint32Array(bin, at2, m.tris * 3) : new Uint16Array(bin, at2, m.tris * 3); return Array.from({ length: m.tris }, (_, t) => [0, 1, 2].map(a => (c[idx[t * 3]! * 4 + a]! + c[idx[t * 3 + 1]! * 4 + a]! + c[idx[t * 3 + 2]! * 4 + a]!) / 3)) }
type P2 = [number, number]
const area = (p: P2[]): number => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]!; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2
/** the part of triangle a inside triangle b */
const clip = (a: P2[], b: P2[]): P2[] => { const turn = Math.sign((b[1]![0] - b[0]![0]) * (b[2]![1] - b[0]![1]) - (b[1]![1] - b[0]![1]) * (b[2]![0] - b[0]![0])) || 1; let p = a; for (let e = 0; e < 3 && p.length; e++) { const s = b[e]!; const t = b[(e + 1) % 3]!; const d = (q: P2): number => turn * ((t[0] - s[0]) * (q[1] - s[1]) - (t[1] - s[1]) * (q[0] - s[0])); p = p.flatMap((q, i): P2[] => { const n = p[(i + 1) % p.length]!; const dq = d(q); const dn = d(n); const cut: P2[] = dq * dn < 0 ? [[q[0] + ((n[0] - q[0]) * dq) / (dq - dn), q[1] + ((n[1] - q[1]) * dq) / (dq - dn)]] : []; return dq >= 0 ? [q, ...cut] : cut }) } return p }

describe('no two faces in one plane', () => {
  for (const [name, m] of Object.entries(court.models as Record<string, Entry>)) it(name, () => {
    const f = faces(m); const tint = tints(m); const gap = name === 'hall' ? 0.003 : 0.0008; const buckets = new Map<string, number[]>(); const planes: { n: number[]; d: number }[] = []; let bad = 0; const all: string[] = []
    for (let i = 0; i < m.tris; i++) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = f.subarray(i * 9, i * 9 + 9) as unknown as number[]
      const u = [bx! - ax!, by! - ay!, bz! - az!]; const v = [cx! - ax!, cy! - ay!, cz! - az!]; const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!]; const l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) n[k]! /= l
      const d = n[0]! * ax! + n[1]! * ay! + n[2]! * az!; planes.push({ n, d }); if (l < 1e-6 || n[1]! < -0.9) continue // undersides are never seen: the camera stays above
      const mine = `${n.map(q => Math.round(q * 40)).join()},`; const c = Math.floor(d / gap / 2)
      for (const k of [c - 1, c, c + 1]) for (const j of buckets.get(mine + k) ?? []) {
        const o = planes[j]!; if (Math.abs(o.d - d) > gap || o.n[0]! * n[0]! + o.n[1]! * n[1]! + o.n[2]! * n[2]! < 0.9995) continue
        // Two faces of one colour cannot be told apart.
        if (Math.max(...tint[i]!.map((q, a) => Math.abs(q - tint[j]![a]!))) < 26) continue
        const drop = n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))); const flat = (t: number): P2[] => [0, 1, 2].map(q => { const p = [f[t * 9 + q * 3]!, f[t * 9 + q * 3 + 1]!, f[t * 9 + q * 3 + 2]!]; p.splice(drop, 1); return p as P2 })
        const a = flat(i); const b = flat(j); const over = area(clip(a, b)); if (over > Math.min(area(a), area(b)) * 0.08 && over > gap * gap * 30) { bad++; all.push(`${ax!.toFixed(2)},${ay!.toFixed(2)},${az!.toFixed(2)} n ${n.map(q => q.toFixed(1)).join()} ${(over * 1e4).toFixed(1)}cm²`) }
      }
      const key = mine + c; const b = buckets.get(key); if (b) b.push(i); else buckets.set(key, [i])
    }
    expect(bad, `${bad} overlaps, ${all.slice(0, 7).join(' | ')}`).toBe(0)
  })
})
