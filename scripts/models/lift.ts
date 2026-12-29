/** Two faces of a figure in one plane would flicker: the smaller one is lifted off the other (tests/coplanar.spec.ts checks the result). Returns how many were lifted. */
type P2 = [number, number]
const area = (p: P2[]): number => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]!; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2
const clip = (a: P2[], b: P2[]): P2[] => {
  const turn = Math.sign((b[1]![0] - b[0]![0]) * (b[2]![1] - b[0]![1]) - (b[1]![1] - b[0]![1]) * (b[2]![0] - b[0]![0])) || 1; let p = a
  for (let e = 0; e < 3 && p.length; e++) {
    const s = b[e]!; const t = b[(e + 1) % 3]!; const side = (q: P2): number => turn * ((t[0] - s[0]) * (q[1] - s[1]) - (t[1] - s[1]) * (q[0] - s[0])); const out: P2[] = []
    p.forEach((q, i) => { const r = p[(i + 1) % p.length]!; const x = side(q); const y = side(r); if (x >= 0) out.push(q); if (x * y < 0) { const k = x / (x - y); out.push([q[0] + (r[0] - q[0]) * k, q[1] + (r[1] - q[1]) * k]) } }); p = out
  }
  return p
}
export const lift = (m: { pos: number[]; idx: number[] }, gap = 0.0012, by = 0.0016): number => {
  const at = (v: number): number[] => m.pos.slice(v * 3, v * 3 + 3); const same = new Map<string, number[]>(); const key = (v: number): string => at(v).map(x => x.toFixed(5)).join()
  for (let v = 0; v < m.pos.length / 3; v++) { const k = key(v); const l = same.get(k); if (l) l.push(v); else same.set(k, [v]) }
  const twins = new Map<number, number[]>(); for (const l of same.values()) for (const v of l) twins.set(v, l)
  let lifted = 0
  for (let round = 0; round < 6; round++) {
    const cells = new Map<string, number[]>(); const planes: { n: number[]; d: number }[] = []; let found = 0
    for (let i = 0; i < m.idx.length / 3; i++) {
      const t = [0, 1, 2].map(k => at(m.idx[i * 3 + k]!)); const u = t[1]!.map((x, k) => x - t[0]![k]!); const v = t[2]!.map((x, k) => x - t[0]![k]!)
      const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!]; const l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) n[k]! /= l
      const d = n.reduce((s, x, k) => s + x * t[0]![k]!, 0); planes.push({ n, d }); if (l < 1e-7) continue
      const c = Math.floor(d / gap / 2); const mid = n.map(q => Math.round(q * 20)); let hit = false
      for (let g = 0; g < 81 && !hit; g++) {
        for (const j of cells.get(`${mid[0]! + (g % 3) - 1},${mid[1]! + (Math.floor(g / 3) % 3) - 1},${mid[2]! + (Math.floor(g / 9) % 3) - 1},${c + Math.floor(g / 27) - 1}`) ?? []) {
          const o = planes[j]!; if (Math.abs(o.d - d) > gap || o.n.reduce((s, x, k) => s + x * n[k]!, 0) < 0.9993) continue
          const drop = n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))); const flat = (q: number): P2[] => [0, 1, 2].map(k => { const p = at(m.idx[q * 3 + k]!); p.splice(drop, 1); return p as P2 })
          const a = flat(i); const b = flat(j); if (area(clip(a, b)) < Math.max(Math.min(area(a), area(b)) * 0.05, 1.5e-5)) continue
          const up = area(a) <= area(b) ? i : j; const w = planes[up]!.n; for (const s of new Set([0, 1, 2].flatMap(k => twins.get(m.idx[up * 3 + k]!)!))) for (let k = 0; k < 3; k++) m.pos[s * 3 + k]! += w[k]! * by
          found++; hit = true; break
        }
      }
      const k = `${mid.join()},${c}`; const b = cells.get(k); if (b) b.push(i); else cells.set(k, [i])
    }
    lifted += found; if (!found) break
  }
  return lifted
}
