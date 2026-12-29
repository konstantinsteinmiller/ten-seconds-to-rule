/**
 * The sculpting kit (art-style.md): forms are lofts of a few leaning, six to eight sided rings, never balls or straight tubes.
 * Then the painter: gradient from above, creases traced against the whole figure, light on convex edges, all into the vertices.
 */
import { BufferAttribute, BufferGeometry, Color, Matrix4, Ray, ShapeUtils, Vector2, Vector3, DoubleSide, Euler } from 'three'
import { MeshBVH } from 'three-mesh-bvh'

export type V = [number, number, number]
export interface Part { p: V[]; f: number[][]; color: string; shade: number; bone: string; glow?: boolean; soft?: boolean; open?: boolean }
export interface Ring { y: number; w: number; d: number; x?: number; z?: number; c?: number }
type Look = Partial<Pick<Part, 'shade' | 'bone' | 'glow' | 'soft'>>

const part = (p: V[], f: number[][], color: string, look: Look = {}): Part => ({ p, f, color, shade: 1, bone: 'root', ...look })

/** Join rings of n points, bottom to top, closed at both ends. */
const loft = (rings: V[][], color: string, look?: Look): Part => {
  const n = rings[0]!.length; const p = rings.flat(); const f: number[][] = []
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i; const b = r * n + (i + 1) % n; f.push([a, b, b + n, a + n]) }
  f.push(Array.from({ length: n }, (_, i) => n - 1 - i)); f.push(Array.from({ length: n }, (_, i) => (rings.length - 1) * n + i))
  return part(p, f, color, look)
}
/** A block with cut corners from horizontal rings. `c` 0 (square) … 0.6 (round). */
export const block = (color: string, rings: Ring[], look?: Look): Part => loft(rings.map(({ y, w, d, x = 0, z = 0, c = 0.42 }) => {
  const a = w * (1 - c); const b = d * (1 - c)
  return ([[a, d], [w, b], [w, -b], [a, -d], [-a, -d], [-w, -b], [-w, b], [-a, d]] as const).map(([u, v]): V => [x + u, y, z + v])
}), color, look)

/** Along a path: horns, locks, fingers, hafts. `r`: radius (or [side, up]) at each point; 0 ends in a point. */
export const tube = (color: string, path: V[], r: (number | [number, number])[], n = 6, look?: Look): Part => {
  const pts = path.map(q => new Vector3(...q)); const rings: V[][] = []
  let side = new Vector3(1, 0, 0)
  pts.forEach((q, i) => {
    const t = new Vector3().subVectors(pts[Math.min(i + 1, pts.length - 1)]!, pts[Math.max(i - 1, 0)]!).normalize()
    if (Math.abs(t.dot(side)) > 0.9) side = new Vector3(0, 0, 1)
    side = side.clone().addScaledVector(t, -t.dot(side)).normalize()
    const up = new Vector3().crossVectors(t, side)
    const [a, b] = typeof r[i] === 'number' ? [r[i] as number, r[i] as number] : (r[i] as [number, number])
    rings.push(Array.from({ length: n }, (_, k) => { const g = ((k + 0.5) / n) * Math.PI * 2; const v = q.clone().addScaledVector(side, Math.cos(g) * Math.max(a, 1e-4)).addScaledVector(up, Math.sin(g) * Math.max(b, 1e-4)); return [v.x, v.y, v.z] as V }))
  })
  return loft(rings, color, look)
}
/** A flat shape (x, y) with thickness along z and a bevelled face: blades, crests, plates. */
export const plate = (color: string, outline: [number, number][], thick: number, bevel = 0, look?: Look): Part => {
  const cx = outline.reduce((s, q) => s + q[0], 0) / outline.length; const cy = outline.reduce((s, q) => s + q[1], 0) / outline.length
  const inset = (k: number, z: number): V[] => outline.map(([x, y]) => { const l = Math.hypot(x - cx, y - cy) || 1; const m = Math.max(0, 1 - k / l); return [cx + (x - cx) * m, cy + (y - cy) * m, z] })
  const q = bevel ? loft([inset(bevel, -thick), inset(0, -thick * 0.3), inset(0, thick * 0.3), inset(bevel, thick)], color, look) : loft([inset(0, -thick), inset(0, thick)], color, look)
  // The two faces may be hollow shapes (a crescent): cut into triangles, not fanned.
  const n = outline.length; const top = q.p.length - n; const cut = ShapeUtils.triangulateShape(outline.map(([x, y]) => new Vector2(x, y)), [])
  q.f.splice(-2, 2, ...cut.map(t => [...t].reverse()), ...cut.map(t => t.map(i => top + i)))
  return q
}
/** A cloth: a net of nu × nv points, given a back. */
export const cloth = (color: string, nu: number, nv: number, at: (u: number, v: number) => V, thick: number, look?: Look): Part => {
  const p: V[] = []; const f: number[][] = []
  for (const s of [0, 1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = at(i / nu, j / nv); p.push([q[0], q[1], q[2] - s * thick]) }
  const id = (s: number, i: number, j: number): number => s * (nu + 1) * (nv + 1) + j * (nu + 1) + i
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { f.push([id(0, i, j), id(0, i, j + 1), id(0, i + 1, j + 1), id(0, i + 1, j)]); f.push([id(1, i, j), id(1, i + 1, j), id(1, i + 1, j + 1), id(1, i, j + 1)]) }
  for (let j = 0; j < nv; j++) { f.push([id(0, 0, j), id(1, 0, j), id(1, 0, j + 1), id(0, 0, j + 1)]); f.push([id(0, nu, j), id(0, nu, j + 1), id(1, nu, j + 1), id(1, nu, j)]) }
  for (let i = 0; i < nu; i++) { f.push([id(0, i, nv), id(1, i, nv), id(1, i + 1, nv), id(0, i + 1, nv)]); f.push([id(0, i, 0), id(0, i + 1, 0), id(1, i + 1, 0), id(1, i, 0)]) }
  return part(p, f, color, look)
}
export const box = (color: string, w: number, h: number, d: number, bevel = 0.01, look?: Look): Part =>
  block(color, [{ y: 0, w: w - bevel, d: d - bevel, c: 0.06 }, { y: bevel, w, d, c: 0.06 }, { y: h - bevel, w, d, c: 0.06 }, { y: h, w: w - bevel, d: d - bevel, c: 0.06 }], look)

export interface Move { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number; sx?: number; sy?: number; sz?: number }
export const at = (q: Part, m: Move): Part => {
  const s = m.s ?? 1
  const mat = new Matrix4().makeRotationFromEuler(new Euler(m.rx ?? 0, m.ry ?? 0, m.rz ?? 0, 'YXZ')).scale(new Vector3((m.sx ?? 1) * s, (m.sy ?? 1) * s, (m.sz ?? 1) * s)).setPosition(m.x ?? 0, m.y ?? 0, m.z ?? 0)
  return { ...q, p: q.p.map(v => { const t = new Vector3(...v).applyMatrix4(mat); return [t.x, t.y, t.z] }) }
}
export const mirror = (q: Part): Part => ({ ...q, p: q.p.map(([x, y, z]): V => [-x, y, z]), f: q.f.map(g => [...g].reverse()), bone: q.bone.replace(/R$/, '#').replace(/L$/, 'R').replace('#', 'L') })
export const both = (q: Part): Part[] => [q, mirror(q)]
export const on = (bone: string, ...parts: Part[]): Part[] => parts.map(q => ({ ...q, bone }))
export const move = (parts: Part[], m: Move): Part[] => parts.map(q => at(q, m))

// ── painting ──

export interface Baked { pos: number[]; nor: number[]; ink: number[]; col: number[]; bone: number[]; idx: number[] }
export interface Paint { grad?: [number, number]; sky?: number; crease?: number; edge?: number; facet?: number; reach?: number; tall?: number; hard?: number }
const DIRS = Array.from({ length: 32 }, (_, i) => { const z = 1 - (i + 0.5) / 32; const a = i * 2.399963; const r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z] as const })
const key = (p: V): string => p.map(v => Math.round(v * 20000)).join()

const bvhOf = (parts: Part[]): MeshBVH => {
  const pos: number[] = []; const idx: number[] = []
  for (const q of parts) { const b = pos.length / 3; for (const v of q.p) pos.push(...v); for (const f of q.f) for (let i = 1; i < f.length - 1; i++) idx.push(b + f[0]!, b + f[i]!, b + f[i + 1]!) }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx)
  return new MeshBVH(g)
}

const tint = (hex: string, s: number, soft = false): V => {
  const c = new Color(hex); const h = { h: 0, s: 0, l: 0 }; c.getHSL(h, 'srgb')
  // Shadows get darker and more saturated, lights lean warm.
  if (s < 1) c.setHSL(h.h, Math.min(1, h.s * (1 + (1 - s) * (soft ? 0.12 : 0.45))), h.l * (soft ? 0.34 + 0.66 * s : 0.1 + 0.9 * s), 'srgb')
  else { c.setHSL(h.h, h.s, Math.min(0.96, h.l * (1 + (s - 1) * 0.85)), 'srgb'); c.lerp(new Color('#ffe9bd'), Math.min(0.3, (s - 1) * 0.42)) }
  const o = c.convertLinearToSRGB(); return [o.r, o.g, o.b]
}

/** Every closed form right side out, however it was built. */
export const outward = (q: Part): Part => {
  if (q.open) return q
  let v = 0; const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()]; const o = new Vector3(...q.p[0]!)
  for (const f of q.f) for (let i = 1; i < f.length - 1; i++) v += a.set(...q.p[f[0]!]!).sub(o).dot(b.set(...q.p[f[i]!]!).sub(o).cross(c.set(...q.p[f[i + 1]!]!).sub(o)))
  return v < 0 ? { ...q, f: q.f.map(f => [...f].reverse()) } : q
}

export const paint = (given: Part[], bones: string[], o: Paint = {}, more: Part[] = []): Baked => {
  const parts = given.map(outward); const occluders = [...parts, ...more]
  const { grad = [0.6, 1.14], sky = 0.26, crease = 0.85, edge = 0.26, facet = 0.02, reach = 0.2, tall = 0.16, hard = 26 } = o
  const tree = bvhOf(occluders); const out: Baked = { pos: [], nor: [], ink: [], col: [], bone: [], idx: [] }
  const lim = Math.cos((hard * Math.PI) / 180); const ray = new Ray(); const v3 = (p: V): Vector3 => new Vector3(...p)
  for (const q of parts) {
    const faces = q.f.map(f => f.filter((v, i) => key(q.p[v]!) !== key(q.p[f[(i + 1) % f.length]!]!))).filter(f => f.length > 2)
    const normal = faces.map(f => { const n = new Vector3(); const a = v3(q.p[f[0]!]!); for (let i = 1; i < f.length - 1; i++) n.add(v3(q.p[f[i]!]!).sub(a).cross(v3(q.p[f[i + 1]!]!).sub(a))); return n })
    const unit = normal.map(n => n.clone().normalize())
    const near = new Map<string, number[]>(); const nb = new Map<string, Set<string>>(); const spot = new Map<string, V>()
    faces.forEach((f, fi) => f.forEach((v, i) => { const k = key(q.p[v]!); spot.set(k, q.p[v]!); near.set(k, [...(near.get(k) ?? []), fi]); const w = key(q.p[f[(i + 1) % f.length]!]!); if (!nb.has(k)) nb.set(k, new Set()); if (!nb.has(w)) nb.set(w, new Set()); nb.get(k)!.add(w); nb.get(w)!.add(k) }))
    let lo = Infinity; let hi = -Infinity
    for (const p of spot.values()) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]) }
    const h = hi - lo; const seen = new Map<string, number>()
    faces.forEach((f, fi) => {
      const ids = f.map(v => {
        const p = q.p[v]!; const k = key(p); const N = new Vector3(); const mean = new Vector3()
        for (const g of near.get(k)!) { mean.add(normal[g]!); if (q.soft || unit[g]!.dot(unit[fi]!) >= lim) N.add(normal[g]!) }
        N.normalize(); mean.normalize()
        const id = `${k}|${N.x.toFixed(2)},${N.y.toFixed(2)},${N.z.toFixed(2)}`; const have = seen.get(id); if (have !== undefined) return have
        let g = q.shade
        if (!q.glow) {
          const t = h > 1e-6 ? Math.max(0, Math.min(1, (p[1] - lo) / h)) ** 0.8 : 0.5
          g *= 1 + (grad[0] + (grad[1] - grad[0]) * t - 1) * (0.45 + 0.55 * Math.min(1, h / tall))
          g *= 1 + sky * (0.85 * N.y + 0.25 * N.z)
          const tu = new Vector3(Math.abs(N.x) > 0.8 ? 0 : 1, 0, Math.abs(N.x) > 0.8 ? 1 : 0); tu.addScaledVector(N, -tu.dot(N)).normalize(); const tv = new Vector3().crossVectors(N, tu)
          let occ = 0; ray.origin.copy(v3(p)).addScaledVector(N, reach * 0.04)
          for (const [x, y, z] of DIRS) { ray.direction.set(0, 0, 0).addScaledVector(tu, x).addScaledVector(tv, y).addScaledVector(N, z).normalize(); const hit = tree.raycastFirst(ray, DoubleSide, 0, reach); if (hit) occ += 1 - hit.distance / reach }
          g *= Math.max(0.36, 1 - crease * Math.min(1, (occ / DIRS.length) * 1.7))
          if (!q.soft) {
            const around = [...nb.get(k)!].map(w => v3(p).sub(v3(spot.get(w)!)).normalize().dot(mean)); const c = around.reduce((a, b) => a + b, 0) / Math.max(1, around.length)
            if (c > 0.12) g *= 1 + edge * Math.min(1, (c - 0.12) * 2.2) * Math.max(0, 0.35 + 0.65 * N.y); else if (c < -0.05) g *= 1 + edge * 1.6 * Math.max(-1, c * 2)
            const cut = Math.abs(Math.round(N.x * 5) * 73 + Math.round(N.y * 5) * 179 + Math.round(N.z * 5) * 283) % 11
            g *= 1 - 5 * facet + facet * cut
          }
          g = Math.max(0.16, Math.min(1.6, g))
        }
        const n = out.pos.length / 3
        out.pos.push(...p); out.nor.push(N.x, N.y, N.z); out.ink.push(mean.x, mean.y, mean.z); out.col.push(...tint(q.color, g, q.soft)); out.bone.push(Math.max(0, bones.indexOf(q.bone)))
        seen.set(id, n); return n
      })
      for (let i = 1; i < ids.length - 1; i++) out.idx.push(ids[0]!, ids[i]!, ids[i + 1]!)
    })
  }
  return out
}
