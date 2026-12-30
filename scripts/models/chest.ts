/**
 * The satchel's chest. It stands an arm's length from the camera while the relics are packed, so it is built as a cabinet maker would:
 * boards with grooves between them, iron straps with rivets, gilded rims, a crowned lock, a lid lined with quilted velvet, a hoard of single coins.
 * While the camera is far (fight, scales, trials) the hall's own plain twin with the same outline stands in for it.
 */
import { at, block, outward, tube, type Part, type V } from './kit.ts'

const GOLD = '#e8a72f'; const DEEP = '#b9731d'; const IRON = '#59606f'; const DARK = '#2a1710'; const BOARDS = ['#a35c2e', '#8f4f28', '#ad6834', '#98552b', '#b46d38']; const VELVET = '#7d1524'; const RUBY = '#d8142c'
/** The body's half width and half depth at a height; the hinge of the lid (its origin) at the back edge; the lid's vault. */
export const HINGE = { y: 0.565, z: -0.49 }
const wide = (y: number): number => 0.645 + (y - 0.1) * 0.17; const deep = (y: number): number => 0.405 + (y - 0.1) * 0.17
const VAULT = { z: 0.49, y: 0.05, rz: 0.475, ry: 0.35, w: 0.715 }

type Look = { shade?: number; bone?: string }
const open = (color: string, p: V[], f: number[][], o: Look = {}): Part => ({ p, f, color, shade: o.shade ?? 1, bone: o.bone ?? 'root', open: true })
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
/** A board on any four corners (counter-clockwise from outside): a face that stands proud and a worn rim, no back. */
const board = (color: string, q: V[], out: number, rim: number, o: Look = {}): Part => {
  const n = unit(cross(sub(q[1]!, q[0]!), sub(q[3]!, q[0]!))); const top = q.map((c, i) => { const a = unit(sub(q[(i + 1) % 4]!, c)); const b = unit(sub(q[(i + 3) % 4]!, c)); return add(add(add(c, a, rim), b, rim), n, out) })
  return open(color, [...top, ...q], [[0, 1, 2, 3], ...[0, 1, 2, 3].map(i => [4 + i, 4 + (i + 1) % 4, (i + 1) % 4, i])], o)
}
/** A moulding round a box with cut corners. The profile (how far out, how high) runs up the outside, over the top and down the inside. */
const rail = (color: string, w: number, d: number, cz: number, profile: [number, number][], cut = 0.05, o: Look = {}): Part => {
  const p: V[] = profile.flatMap(([out, y]) => { const W = w + out; const D = d + out; const c = Math.max(0.004, cut + out * 0.4); return ([[W, D - c], [W, c - D], [W - c, -D], [c - W, -D], [-W, c - D], [-W, D - c], [c - W, D], [W - c, D]] as const).map(([x, z]): V => [x, y, cz + z]) })
  const f: number[][] = []; for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < 8; i++) { if (i === 2 && profile[j + 1]![1] > profile[j]![1]) continue; const k = (i + 1) % 8; f.push([j * 8 + i, j * 8 + k, j * 8 + 8 + k, j * 8 + 8 + i]) }
  return open(color, p, f, o)
}
/** Two directions across a normal. */
const across = (n: V): [V, V] => { const u = unit(cross(Math.abs(n[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0], n)); return [u, cross(n, u)] }
/** Something round on a surface: rings of (radius, height over it), closed on top. */
const round = (color: string, c: V, n: V, rings: [number, number][], sides: number, o: Look = {}, turn = 0): Part => {
  const [u, v] = across(n); const p = rings.flatMap(([r, h]) => Array.from({ length: sides }, (_, i): V => { const a = (i / sides) * Math.PI * 2 + turn; return add(add(add(c, u, Math.cos(a) * r), v, Math.sin(a) * r), n, h) })); const f: number[][] = []
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < sides; i++) { const k = (i + 1) % sides; f.push([j * sides + i, j * sides + k, j * sides + sides + k, j * sides + sides + i]) }
  f.push(Array.from({ length: sides }, (_, i) => (rings.length - 1) * sides + i)); return open(color, p, f, o)
}
const rivet = (c: V, n: V, r = 0.024, o: Look = {}): Part => round(GOLD, c, n, [[r, -0.004], [r * 0.6, r * 0.6]], 4, { shade: 1.0, ...o })
const coin = (c: V, n: V, r: number, tone: number, turn: number): Part[] => [round(['#efa726', '#ffbf37', '#dc8f1c'][tone % 3]!, c, n, [[r, -0.014], [r * 0.87, 0.014]], 7, { shade: 0.96 + (tone % 2) * 0.1 }, turn), ...(tone % 6 === 0 ? [round('#b96c14', c, n, [[r * 0.6, 0.0145], [r * 0.5, 0.022]], 6, { shade: 1 }, turn)] : [])]
const jewel = (color: string, c: V, n: V, r: number, turn = 0): Part => round(color, c, n, [[r, -r * 0.35], [r * 0.56, r * 0.5]], 5, { shade: 1.02 }, turn)
/** A flat shape standing proud of what it lies on: slanted edge and face, fanned from a point inside, no back. */
const relief = (color: string, line: [number, number][], hub: [number, number], t: number, edge: number, o: Look = {}): Part => {
  const n = line.length; const p: V[] = [...line.map(([x, y]): V => [x, y, 0]), ...line.map(([x, y]): V => { const l = Math.hypot(x - hub[0], y - hub[1]); const k = 1 - edge / l; return [hub[0] + (x - hub[0]) * k, hub[1] + (y - hub[1]) * k, t] }), [hub[0], hub[1], t]]
  return open(color, p, line.flatMap((_, i) => { const j = (i + 1) % n; return [[i, j, n + j, n + i], [2 * n, n + i, n + j]] }), o)
}
/** The crown of the realm, flat, for lock and lid. */
const crown = (s: number, t: number): Part => relief(GOLD, ([[-0.5, 0], [0.5, 0], [0.62, 0.62], [0.27, 0.33], [0, 0.82], [-0.27, 0.33], [-0.62, 0.62]] as [number, number][]).map(([x, y]) => [x * s, y * s]), [0, 0.18 * s], t, 0.008, { shade: 1.08 })

const front = (x: number, y: number): V => [x, y, deep(y)]; const side = (s: number, y: number, z: number): V => [s * wide(y), y, z]
export const body = (): Part[] => {
  const lean = unit([0, -0.17, 1]); const seams = [0.13, 0.275, 0.4, 0.5]; const parts: Part[] = []
  // the dark behind the boards shows in the grooves; what no camera sees (back, undersides) is left out
  const [w0, d0, w1, d1] = [wide(0.1) - 0.004, deep(0.1) - 0.004, wide(0.52) - 0.004, deep(0.52) - 0.004]; const low: V[] = [[-w0, 0.1, d0], [w0, 0.1, d0], [w0, 0.1, -d0], [-w0, 0.1, -d0]]; const high: V[] = [[-w1, 0.52, d1], [w1, 0.52, d1], [w1, 0.52, -d1], [-w1, 0.52, -d1]]
  parts.push(open(DARK, [...low, ...high], [0, 1].map(i => [i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i]), { shade: 0.6 }), open(BOARDS[1]!, [...low, ...high], [[2, 3, 7, 6], [3, 0, 4, 7]], { shade: 0.8 }))
  for (let r = 0; r < 3; r++) {
    const a = seams[r]! + 0.006; const b = seams[r + 1]! - 0.006; const joint = [0.13, -0.2, 0.22][r]!
    for (const [x0, x1, k] of [[-0.66, joint - 0.006, r], [joint + 0.006, 0.66, r + 2]] as const) parts.push(board(BOARDS[k % 5]!, [front(x0, a), front(x1, a), front(x1, b), front(x0, b)], 0.022, 0.012))
    parts.push(board(BOARDS[(r + 3) % 5]!, [side(1, a, 0.4), side(1, a, -0.4), side(1, b, -0.42), side(1, b, 0.42)], 0.022, 0.012))
  }
  // plinth, feet, the gilded lip that turns over into the chest
  parts.push(rail(IRON, wide(0.1), deep(0.1), 0, [[0.045, 0.045], [0.058, 0.115], [0.02, 0.145]]), rail(GOLD, wide(0.1), deep(0.1), 0, [[0.045, 0.066], [0.071, 0.076], [0.05, 0.104]], 0.05, { shade: 1.05 }))
  for (const x of [-1, 1]) parts.push(round(GOLD, [x * 0.62, 0, 0.385], [0, 1, 0], [[0.085, 0], [0.108, 0.035], [0.07, 0.085]], 7, { shade: 1.02 }, 0.4))
  parts.push(rail(GOLD, wide(0.5), deep(0.5), 0, [[0.005, 0.49], [0.052, 0.505], [0.052, 0.552], [0.036, 0.566], [-0.04, 0.566], [-0.058, 0.46]], 0.05, { shade: 1.08 }))
  // corners of iron, shod with gold
  for (const x of [-1, 1]) {
    const loop = (y: number): V[] => { const [X, Z] = [wide(y) + 0.034, deep(y) + 0.034]; return [[x * (X - 0.12), y, Z], [x * (X - 0.02), y, Z], [x * X, y, Z - 0.02], [x * X, y, Z - 0.12]] }
    parts.push(open(IRON, [...loop(0.12), ...loop(0.5)], [0, 1, 2].map(i => (x > 0 ? [i, i + 1, i + 5, i + 4] : [i + 1, i, i + 4, i + 5]))), ...[0.2, 0.42].map(y => rivet([x * (wide(y) - 0.03), y, deep(y) + 0.033], lean, 0.02)))
  }
  // straps over the front, a rivet on every board
  for (const x of [-0.4, 0.4]) { const w = 0.052; const q = (e: number, y: number): V => add(front(x + e, y), lean, 0.02); parts.push(board(IRON, [q(-w, 0.14), q(w, 0.14), q(w, 0.5), q(-w, 0.5)], 0.02, 0.014, { shade: 1.1 }), ...[0.2, 0.335, 0.45].map(y => rivet(add(front(x, y), lean, 0.04), lean))) }
  // the handle, and its boards, on the end the camera sees: the chest stands with its left end to the wall
  for (const s of [1]) {
    const n = unit([s, -0.17, 0]); const p = (y: number, z: number, out: number): V => add(side(s, y, z), n, out)
    parts.push(...[-0.13, 0.13].map(z => round(IRON, p(0.36, z, 0.018), n, [[0.05, 0], [0.042, 0.028]], 5, { shade: 1.1 })), outward(tube(GOLD, [p(0.36, -0.13, 0.04), p(0.31, -0.135, 0.075), p(0.245, -0.075, 0.085), p(0.245, 0.075, 0.085), p(0.31, 0.135, 0.075), p(0.36, 0.13, 0.04)], [0.018, 0.022, 0.026, 0.026, 0.022, 0.018], 4)))
  }
  // the lock: a shield, a darker field, the crown, a keyhole
  const lock = (q: Part, z: number, y = 0): Part => at(q, { y: 0.34 + y, z: deep(0.34) + z, rx: 0.168 }); const shield = (k: number): [number, number][] => ([[0, -0.165], [0.1, -0.095], [0.135, 0.02], [0.13, 0.13], [-0.13, 0.13], [-0.135, 0.02], [-0.1, -0.095]] as const).map(([x, y]) => [x * k, y * k])
  parts.push(lock(relief(GOLD, shield(1), [0, 0], 0.05, 0.02, { shade: 1.05 }), 0.018), lock(relief(DEEP, shield(0.72), [0, 0], 0.01, 0.008, { shade: 0.85 }), 0.069), lock(crown(0.1, 0.012), 0.0795, 0.012))
  parts.push(lock(open('#170b08', Array.from({ length: 7 }, (_, i): V => [Math.cos((i / 7) * 6.283) * 0.026, -0.032 + Math.sin((i / 7) * 6.283) * 0.026, 0.084]), [[0, 1, 2, 3, 4, 5, 6]], { shade: 0.7 }), 0), lock(open('#170b08', [[-0.012, -0.04, 0.0835], [0.012, -0.04, 0.0835], [0.018, -0.088, 0.0835], [-0.018, -0.088, 0.0835]], [[3, 2, 1, 0]], { shade: 0.7 }), 0))
  return [...parts, ...hoard()]
}
/** Gold to the brim: a heap, single coins on it, gems, a goblet, the hilt of a dagger; a few have fallen out. */
const hoard = (): Part[] => {
  let seed = 77; const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const top = (x: number, z: number): number => 0.485 + 0.185 * Math.max(0, 1 - (x / 0.72) ** 2) * Math.max(0, 1 - (z / 0.47) ** 2) + Math.sin(x * 9 + z * 5) * 0.012; const up = (x: number, z: number): V => unit([top(x - 0.05, z) - top(x + 0.05, z), 0.1, top(x, z - 0.05) - top(x, z + 0.05)])
  const nx = 6; const nz = 4; const p: V[] = []; const f: number[][] = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = -0.635 + (1.27 * i) / nx; const z = 0.395 - (0.79 * j) / nz; p.push([x, top(x, z) - 0.012, z]) } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; f.push([a, a + 1, a + nx + 2, a + nx + 1]) }
  const parts: Part[] = [open('#c27a18', p, f, { shade: 0.95 })]; const cols = 8; const rows = 4; let n = 0
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = -0.53 + (1.06 * (i + (j % 2) * 0.5 - 0.25 + (rnd() - 0.5) * 0.5)) / (cols - 1); const z = 0.29 - (0.58 * j) / (rows - 1) + (rnd() - 0.5) * 0.09; if (Math.hypot(x + 0.27, z - 0.02) < 0.12 || Math.hypot(x - 0.33, z + 0.05) < 0.1) continue
    const s = up(x, z); parts.push(...coin([x, top(x, z) + 0.014 + rnd() * 0.012, z], unit([s[0] + (rnd() - 0.5) * 0.75, s[1], s[2] + 0.12 + (rnd() - 0.5) * 0.6]), 0.088 + rnd() * 0.02, n++, rnd() * 6))
  }
  // standing on edge, half sunk
  for (const [x, z, a] of [[0.12, 0.2, 0.5], [-0.05, -0.12, -0.7], [0.5, 0.16, 1.2]] as const) parts.push(...coin([x, top(x, z) + 0.045, z], unit([Math.sin(a), 0.35, Math.cos(a)]), 0.088, 4, a))
  // the goblet, tilted, with its ruby
  const cup = (y: number, r: number): { y: number; w: number; d: number; c: number } => ({ y, w: r, d: r, c: 0.5 }); const tilt = { x: -0.27, y: top(-0.27, 0.02) - 0.02, z: 0.02, rz: 0.42, rx: 0.3 }
  parts.push(at(outward(block(GOLD, [cup(0.05, 0.03), cup(0.11, 0.026), cup(0.15, 0.09), cup(0.27, 0.112), cup(0.27, 0.092), cup(0.19, 0.075)], { shade: 1.02 })), tilt), at(jewel(RUBY, [0, 0.205, 0.103], [0, -0.1, 1], 0.036), tilt))
  // a dagger's hilt sticks out
  const hilt = { x: 0.33, y: top(0.33, -0.05) - 0.03, z: -0.05, rz: -0.5, rx: -0.12 }
  parts.push(...[block('#5b2a58', [{ y: 0.09, w: 0.024, d: 0.024, c: 0.5 }, { y: 0.24, w: 0.03, d: 0.03, c: 0.5 }]), block(GOLD, [{ y: 0.055, w: 0.15, d: 0.034, c: 0.3 }, { y: 0.1, w: 0.11, d: 0.038, c: 0.3 }], { shade: 1.02 })].map(q => at(outward(q), hilt)), at(jewel('#1f6fe0', [0, 0.255, 0], [0, 1, 0], 0.046), hilt))
  for (const [x, z, r, c, a] of [[0.02, 0.27, 0.062, RUBY, 0.2], [0.24, 0.26, 0.05, '#12a552', 1], [-0.47, 0.24, 0.055, '#1f6fe0', 0.4], [0.13, 0.0, 0.058, '#8426d6', 0.8], [0.53, -0.08, 0.05, RUBY, 0.5], [-0.12, 0.13, 0.045, '#12a552', 0]] as const) { const s = up(x, z); parts.push(jewel(c, [x, top(x, z) + 0.05, z], unit([s[0] + 0.15, s[1], s[2] + 0.25]), r, a)) }
  // and some that have fallen out
  parts.push(...coin([-0.3, 0.016, 0.62], [0, 1, 0], 0.09, 0, 0.2), ...coin([-0.45, 0.016, 0.74], [0, 1, 0], 0.085, 1, 0.9), ...coin([0.16, 0.055, 0.59], unit([0, 0.75, 0.62]), 0.09, 2, 0.4), jewel(RUBY, [0.36, 0.02, 0.68], [0, 1, 0], 0.05))
  return parts
}

/** The lid, closed, its hinge in the origin. */
export const lid = (): Part[] => {
  const { z: cz, y: cy, rz, ry, w } = VAULT; const on = (x: number, a: number, k = 0): V => [x, cy + Math.sin(a) * (ry + k), cz + Math.cos(a) * (rz + k)]; const out = (a: number): V => unit([0, Math.sin(a) * rz, Math.cos(a) * ry]); const N = 6
  /** a band over the vault: its profile across (x, how proud) */
  const band = (color: string, line: [number, number][], n: number, o: Look = {}): Part => { const m = line.length; const p = Array.from({ length: n + 1 }, (_, i) => line.map(([x, k]) => on(x, (i / N) * Math.PI, k))).flat(); const f: number[][] = []; for (let i = 0; i < n; i++) for (let k = 0; k < m - 1; k++) f.push([i * m + k, i * m + k + 1, i * m + m + k + 1, i * m + m + k]); return open(color, p, f, o) }
  const parts: Part[] = [band(DARK, [[-w + 0.01, -0.004], [w - 0.01, -0.004]], N, { shade: 0.6 })]
  for (let i = 0; i < N - 1; i++) { const a = (i / N) * Math.PI + 0.016; const b = ((i + 1) / N) * Math.PI - 0.016; parts.push(board(BOARDS[(i * 2) % 5]!, [on(-w + 0.03, a), on(w - 0.03, a), on(w - 0.03, b), on(-w + 0.03, b)], 0.02, 0.012)) }
  for (const x of [-0.4, 0.4]) parts.push(band(IRON, [[x - 0.054, 0], [x - 0.04, 0.045], [x + 0.04, 0.045], [x + 0.054, 0]], N - 1, { shade: 1.1 }), ...[0.5, 1.5, 2.5].map(i => { const a = (i / N) * Math.PI; const m = on(x, a, 0.045); const c = Math.cos(Math.PI / N / 2); return rivet([m[0], cy + (m[1] - cy) * c, cz + (m[2] - cz) * c], out(a)) }))
  // gilded ends: a hoop over the edge, boards behind it, a rosette
  for (const s of [-1, 1]) {
    const line: [number, number][] = [[w - 0.05, 0.01], [w - 0.035, 0.05], [w + 0.04, 0.05], [w + 0.02, -0.062]]; parts.push(band(GOLD, s > 0 ? line : line.map(([x, k]): [number, number] => [-x, k]).reverse(), N, { shade: 1.06 }))
    const n = N; const p = Array.from({ length: n + 1 }, (_, i) => on(s * (w + 0.02), (i / n) * Math.PI, -0.058)); const face = Array.from({ length: n + 1 }, (_, i) => i); parts.push(open(BOARDS[3]!, p, [s > 0 ? face.reverse() : face], { shade: 0.95 }), ...(s > 0 ? [round(GOLD, [w + 0.02, cy + 0.12, cz], [1, 0, 0], [[0.085, 0], [0.07, 0.022]], 6, { shade: 1.02 }), jewel(RUBY, [w + 0.045, cy + 0.12, cz], [1, 0, 0], 0.042)] : []))
  }
  // the edge that meets the chest
  parts.push(rail(GOLD, wide(0.5) - 0.005, deep(0.5) + 0.003, cz, [[-0.075, 0.075], [-0.06, 0.008], [0.044, 0.008], [0.054, 0.024], [0.054, 0.076], [0.0, 0.094]], 0.05, { shade: 1.08 }))
  // velvet, quilted, a gold stud in every hollow
  const nx = 10; const na = 6; const pad = (i: number, j: number): number => -0.045 - ((i + j) % 2 ? 0.026 : 0) - (j === 0 || j === na || i === 0 || i === nx ? 0.012 : 0); const q: V[] = []; const f: number[][] = []
  for (let j = 0; j <= na; j++) for (let i = 0; i <= nx; i++) q.push(on(-0.65 + (1.3 * i) / nx, 0.09 + (j / na) * (Math.PI - 0.18), pad(i, j)))
  for (let j = 0; j < na; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; const [b, c, d] = [a + 1, a + nx + 2, a + nx + 1]; f.push(...((i + j) % 2 ? [[c, b, a], [d, c, a]] : [[d, b, a], [d, c, b]])) }
  parts.push({ ...open(VELVET, q, f, { shade: 1.05 }), soft: true })
  for (let j = 1; j < na; j++) for (let i = 1; i < nx; i++) if ((i + j) % 2 === 0 && j % 2 === 1) { const a = 0.09 + (j / na) * (Math.PI - 0.18); const n = out(a); parts.push(round(GOLD, on(-0.65 + (1.3 * i) / nx, a, -0.044), [-n[0], -n[1], -n[2]], [[0.022, 0], [0.002, 0.016]], 4, { shade: 1.05 })) }
  for (const s of [-1, 1]) { const p = Array.from({ length: N + 1 }, (_, i) => on(s * 0.652, (i / N) * Math.PI, -0.03)); const face = Array.from({ length: N + 1 }, (_, i) => i); parts.push(open(VELVET, p, [s > 0 ? face : face.reverse()], { shade: 0.95 })) }
  // the hasp that falls over the lock, a crown and a ruby on it
  const a0 = 0.02; const tongue = (x: number, k: number, y: number): V => [x, y, cz + rz + k]
  parts.push(board(GOLD, [tongue(-0.075, 0.055, -0.045), tongue(0.075, 0.055, -0.045), tongue(0.085, 0.055, 0.12), tongue(-0.085, 0.055, 0.12)], 0.03, 0.016, { shade: 1.08 }), jewel(RUBY, [0, 0.03, cz + rz + 0.09], [0, 0, 1], 0.042, 0.5), at(crown(0.19, 0.034), { y: 0.125, z: cz + rz + 0.05, rx: -0.3 - a0 }))
  return parts
}
/** The twin in the hall, for far cameras: the same outline and colours, a tenth of the faces. */
export const plain = (bone: string): Part[] => {
  const o = { bone }; const box = (color: string, x0: number, w: number, y0: number, y1: number, more: number, shade = 1): Part => { const [a, b, c, d] = [w + (x0 ? 0 : wide(y0)), deep(y0) + more, w + (x0 ? 0 : wide(y1)), deep(y1) + more]; const p: V[] = [[x0 - a, y0, b], [x0 + a, y0, b], [x0 + a, y0, -b], [x0 - a, y0, -b], [x0 - c, y1, d], [x0 + c, y1, d], [x0 + c, y1, -d], [x0 - c, y1, -d]]; return open(color, p, [0, 1, 2, 3].map(i => [i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i]).concat(color === GOLD ? [[4, 5, 6, 7]] : []), { ...o, shade }) }
  return [box(BOARDS[0]!, 0, 0.02, 0.1, 0.5, 0.02), box(IRON, 0, 0.055, 0, 0.13, 0.055), ...[-0.4, 0.4].map(x => box(IRON, x, 0.052, 0.12, 0.5, 0.042, 1.1)), box(GOLD, 0, 0.05, 0.495, 0.562, 0.05, 1.08), { ...at(board(GOLD, [[-0.12, -0.14, 0], [0.12, -0.14, 0], [0.13, 0.13, 0], [-0.13, 0.13, 0]], 0.05, 0.02, o), { y: 0.34, z: deep(0.34) + 0.022, rx: 0.168 }) }]
}
export const plainLid = (bone: string): Part[] => {
  const { z: cz, y: cy, rz, ry, w } = VAULT; const n = 5; const arc = (x0: number, x1: number, k: number, color: string, shade = 1): Part => { const p: V[] = []; const f: number[][] = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; for (const x of [x0, x1]) p.push([x, cy + Math.sin(a) * (ry + k), cz + Math.cos(a) * (rz + k)]) } for (let i = 0; i < n; i++) f.push([i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]); return open(color, p, f, { bone, shade }) }
  const end = (s: number): Part => { const p = Array.from({ length: n + 1 }, (_, i): V => { const a = (i / n) * Math.PI; return [s * (w + 0.035), cy + Math.sin(a) * (ry + 0.045), cz + Math.cos(a) * (rz + 0.045)] }); const f = p.map((_, i) => i); return open(GOLD, p, [s > 0 ? f.reverse() : f], { bone, shade: 0.9 }) }
  const W = wide(0.5) + 0.05; const D = deep(0.5) + 0.057; const rim = open(GOLD, [0.01, 0.09].flatMap(y => [[-W, y, cz + D], [W, y, cz + D], [W, y, cz - D], [-W, y, cz - D]] as V[]), [0, 1, 2, 3].map(i => [i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i]), { bone, shade: 1.08 })
  return [arc(-w, w, 0.018, BOARDS[0]!), ...[-0.4, 0.4].map(x => arc(x - 0.05, x + 0.05, 0.046, IRON, 1.1)), ...[-1, 1].flatMap(s => [arc(s * w - 0.035, s * w + 0.035, 0.05, GOLD, 1.06), end(s)]), rim]
}
