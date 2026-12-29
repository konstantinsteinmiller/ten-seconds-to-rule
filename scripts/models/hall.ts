import { existsSync } from 'node:fs'
/**
 * The throne hall, in metres. The arena's middle is the origin, the throne stands at -z, the camera looks in from +z.
 *
 * Everything here ends up in ONE mesh and one draw. Stones are cut slabs: a face with a worn rim, no sides that a neighbour hides,
 * no undersides, no backs; between them lies one dark joint surface a hand deeper, so no two faces ever share a plane.
 * What moves (lid, clock hand, orbit, rubble) hangs on a bone; what sways or glows says so with its bone's name.
 */
import { at, block, outward, plate, tube, type Move, type Part, type V } from './kit.ts'

const GOLD = '#e2a232'; const STONE = ['#7a7068', '#71675f', '#837970', '#6a6059', '#776a5e']; const WALL = ['#5d544e', '#554b46', '#655b54', '#4e4540']; const RED = '#a52a2b'; const WOOD = '#7a4627'; const IRON = '#4c505c'; const JOINT = '#2a221e'
let seed = 5
const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const pick = (a: string[]): string => a[Math.floor(rnd() * a.length)]!
export const PLATFORM = 0.84
export const BRAZIERS: [number, number][] = [[-5.5, -4.7], [5.5, -4.7], [-6, 5.4], [6, 5.4]]
export const CHEST = { x: 2.45, y: PLATFORM, z: -7.75, ry: -0.35 }
export const DIAL = { x: 0, y: 5.45, z: -8.35 }
export const RUBBLE: [number, number][] = [[-7.0, 1.8], [7.4, -6.2], [7.1, 1.7], [-7.4, -6.2], [-7.7, -1.9], [7.7, -1.9]]

type Look = { shade?: number; bone?: string; glow?: boolean }
const open = (color: string, p: V[], f: number[][], o: Look = {}): Part => ({ p, f, color, shade: o.shade ?? 1, bone: o.bone ?? 'root', glow: o.glow, open: true })
/** A cut stone seen from above (or, turned by rx = 90°, from the front): face, worn rim, and only the sides asked for (f b l r). */
const slab = (color: string, w: number, h: number, d: number, rim: number, sides = '', o: Look = {}): Part => {
  const loop = (k: number, y: number): V[] => [[-w + k, y, d - k], [w - k, y, d - k], [w - k, y, -d + k], [-w + k, y, -d + k]]
  const p = [...loop(rim, h), ...loop(0, h - rim), ...loop(0, 0)]; const f = [[0, 1, 2, 3]]
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (rim) f.push([4 + i, 4 + j, j, i]); if (sides.includes('frbl'[i]!)) f.push([8 + i, 8 + j, 4 + j, 4 + i]) }
  return open(color, p, f, o)
}
/** Four corners, bottom to top, closed above. For what the camera sees at arm's length use kit's `block`. */
const post = (color: string, rings: { y: number; w: number; d: number; x?: number; z?: number }[], o: Look = {}): Part => {
  const p = rings.flatMap(({ y, w, d, x = 0, z = 0 }): V[] => [[x - w, y, z + d], [x + w, y, z + d], [x + w, y, z - d], [x - w, y, z - d]]); const f: number[][] = []
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < 4; i++) { const a = r * 4 + i; const b = r * 4 + (i + 1) % 4; f.push([a, b, b + 4, a + 4]) }
  f.push([0, 1, 2, 3].map(i => (rings.length - 1) * 4 + i)); return open(color, p, f, o)
}
/** A flat shape (counter-clockwise) that stands `t` proud of what it lies on: a face and a slanted edge, no back. */
const inlaid = (color: string, outline: [number, number][], t: number, edge = 0.02, o: Look = {}): Part => {
  const n = outline.length; const cx = outline.reduce((s, q) => s + q[0], 0) / n; const cy = outline.reduce((s, q) => s + q[1], 0) / n
  const top = outline.map(([x, y]): V => { const l = Math.hypot(x - cx, y - cy) || 1; const m = Math.max(0, 1 - edge / l); return [cx + (x - cx) * m, cy + (y - cy) * m, t] })
  const p: V[] = [...top, ...outline.map(([x, y]): V => [x, y, 0]), [cx, cy, t]]
  const f = [...outline.map((_, i) => [2 * n, i, (i + 1) % n]), ...outline.map((_, i) => [n + i, n + (i + 1) % n, (i + 1) % n, i])]
  return open(color, p, f, o)
}
/** The great sword of the crest, pointing down. */
const crest = (s: number, m: Move, t = 0.03, o: Look = {}): Part[] => [
  inlaid(GOLD, [[-0.075, 0.36], [-0.07, -0.72], [0, -0.95], [0.07, -0.72], [0.075, 0.36]], t, 0.03, o),
  inlaid(GOLD, [[-0.36, 0.35], [0.36, 0.35], [0.3, 0.46], [-0.3, 0.46]], t * 1.7, 0.025, o),
  inlaid('#7d4a24', [[-0.045, 0.45], [0.045, 0.45], [0.045, 0.72], [-0.045, 0.72]], t, 0.012, o),
  inlaid(GOLD, [[0, 0.68], [0.09, 0.78], [0, 0.88], [-0.09, 0.78]], t * 1.7, 0.02, o),
].map(q => at(q, { ...m, s }))
const pointed = (half: number, spring: number, peak: number, n: number): [number, number][] => {
  const left = Array.from({ length: n + 1 }, (_, i): [number, number] => { const t = i / n; return [-half * Math.cos((t * Math.PI) / 2) ** 0.86, spring + (peak - spring) * Math.sin((t * Math.PI) / 2) ** 1.12] })
  return [...left, ...left.slice(0, -1).reverse().map(([x, y]): [number, number] => [-x, y])]
}

/** A paving stone cut out of a ring. */
const wedge = (r0: number, r1: number, a0: number, a1: number, h: number, color: string, gap = 0.022, bone = 'root'): Part => {
  const steps = Math.max(1, Math.round((a1 - a0) / 0.36)); const p: V[] = []; const f: number[][] = []; const rim = 0.03
  for (const [y, k] of [[h, rim], [h - 0.05, 0]] as const) for (const r of [r0 + gap + k, r1 - gap - k]) for (let i = 0; i <= steps; i++) { const g = Math.min(0.4, (gap + k) / Math.max(r, 0.05)); const a = a0 + g + ((a1 - a0 - 2 * g) * i) / steps; p.push([Math.sin(a) * r, y, Math.cos(a) * r]) }
  const id = (l: number, outer: number, i: number): number => (l * 2 + outer) * (steps + 1) + i
  for (let i = 0; i < steps; i++) { f.push([id(0, 0, i), id(0, 1, i), id(0, 1, i + 1), id(0, 0, i + 1)]); f.push([id(1, 1, i), id(1, 1, i + 1), id(0, 1, i + 1), id(0, 1, i)]); f.push([id(1, 0, i + 1), id(1, 0, i), id(0, 0, i), id(0, 0, i + 1)]) }
  f.push([id(1, 0, 0), id(1, 1, 0), id(0, 1, 0), id(0, 0, 0)]); f.push([id(1, 1, steps), id(1, 0, steps), id(0, 0, steps), id(0, 1, steps)])
  return open(color, p, f, { shade: 0.94 + rnd() * 0.14, bone })
}

const floor = (): Part[] => {
  const out: Part[] = []
  // the joints: one dark ground under all the paving
  out.push(open(JOINT, [[-10.4, -0.06, 13.5], [10.4, -0.06, 13.5], [10.4, -0.06, -10.9], [-10.4, -0.06, -10.9]], [[0, 1, 2, 3]], { shade: 0.8 }))
  const n = 16; out.push(open('#695f58', [[0, 0, 0], ...Array.from({ length: n }, (_, i): V => [Math.sin((i / n) * 6.2832) * 0.93, 0, Math.cos((i / n) * 6.2832) * 0.93]), ...Array.from({ length: n }, (_, i): V => [Math.sin((i / n) * 6.2832) * 0.965, -0.05, Math.cos((i / n) * 6.2832) * 0.965])], Array.from({ length: n }, (_, i) => [[0, 1 + i, 1 + (i + 1) % n], [1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n, 1 + i]]).flat()))
  ;[[0.98, 1.9, 10], [1.9, 2.85, 16], [2.85, 3.75, 20], [3.75, 4.62, 24]].forEach(([a, b, m], k) => { const off = k * 0.17; for (let i = 0; i < m!; i++) out.push(wedge(a!, b!, off + (i / m!) * Math.PI * 2, off + ((i + 1) / m!) * Math.PI * 2, rnd() * 0.012, pick(STONE))) })
  out.push(...crest(0.92, { y: 0.0, z: -0.03, rx: -Math.PI / 2 }, 0.028))
  // ten inlaid bars round the arena, one for each second
  for (let i = 0; i < 10; i++) out.push(wedge(4.62, 4.86, (i / 10) * Math.PI * 2, ((i + 1) / 10) * Math.PI * 2, 0.03, GOLD, 0.03, `t${i}`))
  // flagstones round the ring; none where the ring, the stair or the carpet lies
  for (let gx = -7; gx < 7; gx++) for (let gz = -9; gz < 11; gz++) {
    const x = gx * 1.4 + 0.7 + (gz % 2 ? 0.7 : 0); const z = gz * 1.2 + 0.6
    const cut = Math.hypot(Math.max(0, Math.abs(x) - 0.69), Math.max(0, Math.abs(z) - 0.59)) < 4.88
    if (Math.hypot(Math.abs(x) + 0.7, Math.abs(z) + 0.6) < 4.95 || (z < -5 && Math.abs(x) < (z < -6.9 ? 3.1 : 3.6)) || (z > 5.4 && Math.abs(x) < 0.4)) continue
    out.push(at(slab(pick(STONE), 0.685, 0.05, 0.585, 0.03, '', { shade: 0.86 + rnd() * 0.16 }), { x, z, y: -0.055 + rnd() * 0.012 - (cut ? 0.018 : 0) }))
  }
  return out
}
const stair = (): Part[] => {
  const out: Part[] = []
  for (let s = 0; s < 3; s++) { const z = -5.35 - s * 0.5; const w = 4.3 - s * 0.25; const n = 5; for (let i = 0; i < n; i++) out.push(at(slab(pick(STONE), w / n - 0.012, 0.28, 0.27, 0.035, `f${i ? '' : 'l'}${i === n - 1 ? 'r' : ''}`, { shade: 1.05 }), { x: -w + ((i + 0.5) * 2 * w) / n, y: s * 0.28, z })) }
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) out.push(at(slab(pick(STONE), 0.745, PLATFORM, 0.7, 0.035, `${i ? '' : 'l'}${i === 4 ? 'r' : ''}`), { x: -3.02 + i * 1.51, z: -7.33 - j * 1.42 }))
  out.push(open(JOINT, [[-3.7, PLATFORM - 0.06, -6.5], [3.7, PLATFORM - 0.06, -6.5], [3.7, PLATFORM - 0.06, -10.7], [-3.7, PLATFORM - 0.06, -10.7]], [[0, 1, 2, 3]]))
  // the carpet: down from the throne, over each step, and on from the ring's near side
  const run = (z0: number, z1: number, y: number): Part[] => { const l = Math.abs(z1 - z0) / 2; const z = (z0 + z1) / 2; return [at(slab(RED, 0.86, 0.05, l, 0.012, 'fb'), { y, z }), ...[-1, 1].map(s => at(slab(GOLD, 0.08, 0.065, l + 0.01, 0.014, 'fblr'), { x: s * 0.945, y, z }))] }
  out.push(...run(-6.66, -9.6, PLATFORM))
  for (let s = 0; s < 3; s++) { const front = -5.08 - s * 0.5; if (s < 2) out.push(...run(front - 0.05, front - 0.47, (s + 1) * 0.28)); out.push(at(slab(RED, 1.02, 0.045, 0.13, 0.012, 'fblr'), { y: s * 0.28 + 0.14, z: front - 0.01, rx: Math.PI / 2 })) }
  out.push(...run(4.98, 13.4, -0.015))
  return out
}
const throne = (): Part[] => {
  const stone = '#7b7068'; const back: [number, number][] = [[-0.7, 0], [0.7, 0], [0.68, 1.9], [0.42, 2.42], [0, 2.85], [-0.42, 2.42], [-0.68, 1.9]]
  return [
    post('#6f6660', [{ y: 0, w: 0.95, d: 0.85 }, { y: 0.13, w: 0.95, d: 0.85 }, { y: 0.16, w: 0.92, d: 0.82 }]), at(post(stone, [{ y: 0, w: 0.72, d: 0.44 }, { y: 0.21, w: 0.69, d: 0.42 }]), { y: 0.16, z: -0.14 }),
    at(post(RED, [{ y: 0, w: 0.52, d: 0.42 }, { y: 0.07, w: 0.53, d: 0.43 }, { y: 0.11, w: 0.47, d: 0.37 }]), { y: 0.36, z: -0.08 }),
    ...[-1, 1].flatMap(s => [at(post('#83786f', [{ y: 0, w: 0.13, d: 0.55 }, { y: 0.42, w: 0.12, d: 0.52 }, { y: 0.48, w: 0.17, d: 0.6 }, { y: 0.56, w: 0.15, d: 0.57 }]), { x: s * 0.68, y: 0.33, z: 0.02 }), at(block(GOLD, [{ y: -0.1, w: 0.08, d: 0.04 }, { y: 0, w: 0.15, d: 0.09 }, { y: 0.1, w: 0.08, d: 0.04 }]), { x: s * 0.68, y: 0.8, z: 0.6 }),
      at(post(stone, [{ y: 0, w: 0.15, d: 0.16 }, { y: 2.1, w: 0.12, d: 0.13 }, { y: 2.16, w: 0.17, d: 0.18 }, { y: 2.26, w: 0.17, d: 0.18 }]), { x: s * 0.76, y: 0.16, z: -0.62 }), at(post(GOLD, [{ y: 0, w: 0.11, d: 0.11 }, { y: 0.12, w: 0.14, d: 0.14 }, { y: 0.5, w: 0.004, d: 0.004 }]), { x: s * 0.76, y: 2.42, z: -0.62 })]),
    at(inlaid('#746a62', back, 0.24, 0.05), { y: 0.4, z: -0.74 }), at(inlaid(RED, [[-0.5, 0.4], [0.5, 0.4], [0.49, 1.72], [0.3, 2.1], [0, 2.4], [-0.3, 2.1], [-0.49, 1.72]], 0.05, 0.04), { y: 0.4, z: -0.5 }),
    ...crest(0.62, { y: 2.0, z: -0.45 }, 0.05), ...[0, 1, 2, 3, 4].map(i => at(post(GOLD, [{ y: 0, w: 0.055, d: 0.04 }, { y: 0.34 - Math.abs(i - 2) * 0.06, w: 0.004, d: 0.004 }]), { x: (i - 2) * 0.27, y: 3.17 - Math.abs(i - 2) * 0.27, z: -0.6 })),
  ].map(q => at(q, { y: PLATFORM + 0.045, z: -8.7 }))
}

/** Outline of the window behind the throne. */
export const hallGlass: [number, number][] = []
export const COLUMNS: [number, number][] = [-7.4, -2.6, 2.2, 7.0].flatMap(z => [[-7.2, z], [7.2, z]] as [number, number][])
const column = (x: number, z: number): Part[] => [
  post('#6c625b', [{ y: 0, w: 0.72, d: 0.72 }, { y: 0.32, w: 0.7, d: 0.7 }, { y: 0.6, w: 0.52, d: 0.52 }]),
  ...[0, 1, 2].map(i => ({ ...block(STONE[i]!, [{ y: 0.58 + i * 1.24, w: 0.4, d: 0.4 }, { y: 0.64 + i * 1.24, w: 0.445, d: 0.445 }, { y: 1.76 + i * 1.24, w: 0.44, d: 0.44 }, { y: 1.82 + i * 1.24, w: 0.4, d: 0.4 }]) })).map(q => ({ ...q, f: q.f.slice(0, -2) })),
  post('#7f756c', [{ y: 4.28, w: 0.46, d: 0.46 }, { y: 4.62, w: 0.72, d: 0.72 }, { y: 4.8, w: 0.74, d: 0.74 }]), { ...block(GOLD, [{ y: 4.18, w: 0.485, d: 0.485 }, { y: 4.27, w: 0.485, d: 0.485 }]) },
].map(q => at(q, { x, z }))

const walls = (): Part[] => {
  const out: Part[] = []; const W = 1.9; const stand = { rx: Math.PI / 2 }
  // the joints of the three walls
  out.push(open(JOINT, [[-10.4, -0.06, -10.86], [10.4, -0.06, -10.86], [10.4, 10.2, -10.86], [-10.4, 10.2, -10.86]], [[0, 1, 2, 3]], { shade: 0.62 }))
  for (const s of [-1, 1]) out.push(open(JOINT, ([[s * 10.36, -0.06, s * 13], [s * 10.36, -0.06, -s * 13], [s * 10.36, 10.2, -s * 13], [s * 10.36, 10.2, s * 13]] as V[]).map(([a, b, c]): V => [a, b, Math.max(-10.9, c)]), [s < 0 ? [1, 0, 3, 2] : [1, 0, 3, 2]], { shade: 0.5 }))
  // the back wall, course by course, round the great window; worn rims only where the camera comes close
  for (let r = 0; r < 12; r++) for (let i = -7; i <= 7; i++) {
    const h = 0.82; const y = r * h + h / 2; const x = i * 1.5 + (r % 2 ? 0.75 : 0); const top = Math.abs(x) < W + 0.8 ? 3 + 5.1 * Math.sqrt(Math.max(0, 1 - ((Math.max(0, Math.abs(x) - 0.75)) / (W + 0.3)) ** 2)) : 0
    if (Math.abs(x) - 0.72 < W - 0.1 && y > 3.0 && y - 0.3 < top) continue
    if (Math.abs(x) > 10.6) continue
    out.push(at(slab(pick(WALL), 0.735, 0.1, h / 2 - 0.015, Math.abs(x) < 6.4 ? 0.04 : 0, '', { shade: 0.9 + rnd() * 0.2 }), { ...stand, x, y, z: -10.85 + rnd() * 0.03 }))
  }
  const frame = pointed(W + 0.12, 3.3, 7.9, 5); out.push(tube('#8a7f75', [[-W - 0.12, 2.7, -10.62], ...frame.map(([x, y]): V => [x, y, -10.62]), [W + 0.12, 2.7, -10.62]], Array(frame.length + 2).fill([0.28, 0.26]), 4), at(slab('#8a7f75', W + 0.55, 0.36, 0.14, 0.04, 'fblr'), { ...stand, y: 2.66, z: -10.84 }))
  // stained glass: a sword of light in a field of amber and blue, its leading the dark sheet behind it
  const glass = pointed(W - 0.06, 3.3, 7.6, 7); const tall = (x: number): number => { let best = 3.3; for (let i = 0; i < glass.length - 1; i++) { const [a, b] = [glass[i]!, glass[i + 1]!]; if ((x - a[0]) * (x - b[0]) <= 0 && a[0] !== b[0]) best = a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]) } return best }
  const lead = 0.035; const tones = ['#ffb347', '#ff9a3c', '#ffd27a', '#5a8fd8', '#7fb2ee', '#e2574c']
  // (a painted window takes its place where there is one: the stage hangs it into this outline)
  hallGlass.splice(0, 99, [-W + 0.06, 2.7], ...glass, [W - 0.06, 2.7])
  if (!existsSync('public/images/ui/glass.webp')) for (let c = -4; c < 4; c++) { const x0 = c * 0.46 + lead; const x1 = (c + 1) * 0.46 - lead; for (let y = 2.86; y < 7.6; y += 0.56) {
    const t0 = Math.min(tall(x0), y + 0.56 - lead * 2); const t1 = Math.min(tall(x1), y + 0.56 - lead * 2); if (Math.max(t0, t1) < y + 0.1) continue
    const mid = Math.abs(c + 0.5) < 1; const side = Math.abs(c + 0.5) > 2; const color = mid ? (y > 5.4 && y < 6 ? '#fff0b8' : '#ffe08a') : tones[Math.floor(rnd() * (side ? 6 : 3)) + (side ? 0 : 3)]!
    out.push(open(color, [[x0, y, -10.79], [x1, y, -10.79], [x1, Math.max(y + 0.02, t1), -10.79], [x0, Math.max(y + 0.02, t0), -10.79]], [[0, 1, 2, 3]], { glow: true, shade: 0.8 + rnd() * 0.35 }))
  } }
  // side aisles: coarse, dark, seen between the columns
  for (const s of [-1, 1]) for (let r = 0; r < 7; r++) for (let i = 0; i < 8; i++) out.push(at(slab(pick(WALL), 0.67, 0.1, 1.27, 0, '', { shade: 0.62 + rnd() * 0.16 }), { rz: s * Math.PI / 2, x: s * 10.35, y: r * 1.4 + 0.68, z: -9.4 + i * 2.6 + (r % 2 ? 1.3 : 0) }))
  for (const [x, z] of COLUMNS) out.push(...column(x, z))
  const arch = (half: number, spring: number, peak: number, n: number, color: string): Part => { const q = tube(color, pointed(half, spring, peak, n).map(([a, b]): V => [a, b, 0]), Array(2 * n + 1).fill([0.34, 0.4]), 4); return { ...q, f: q.f.slice(0, -2) } }
  for (const s of [-1, 1]) for (const z of [-5, -0.2, 4.6]) out.push(at(arch(1.95, 0, 2.3, 4, '#786d64'), { x: s * 7.2, y: 4.8, z, ry: Math.PI / 2 }))
  for (const z of [-7.4, -2.6, 2.2]) out.push(at(arch(7.2, 4.9, 11, 6, '#675c54'), { z }))
  return out
}

/** An iron fire basket on a turned foot: a deep bowl, a crown of bars that hold the logs, embers heaped between them. */
const brazier = (): Part[] => {
  const bars = 8; const lean = (i: number, k: number): V => { const a = ((i + 0.5) / bars) * Math.PI * 2; const r = [0.3, 0.41, 0.4, 0.47][k]!; return [Math.sin(a) * r, [0.93, 1.1, 1.36, 1.52][k]!, Math.cos(a) * r] }
  return [
    ...[0, 1, 2].map(i => { const a = (i / 3) * Math.PI * 2; const q = tube(IRON, [[Math.sin(a) * 0.42, 0.02, Math.cos(a) * 0.42], [Math.sin(a) * 0.3, 0.1, Math.cos(a) * 0.3], [Math.sin(a) * 0.06, 0.24, Math.cos(a) * 0.06]], [[0.07, 0.03], [0.06, 0.05], [0.06, 0.06]], 4); return q }),
    { ...block(IRON, [{ y: 0.16, w: 0.1, d: 0.1 }, { y: 0.46, w: 0.055, d: 0.055 }, { y: 0.52, w: 0.1, d: 0.1 }, { y: 0.58, w: 0.055, d: 0.055 }, { y: 0.76, w: 0.12, d: 0.12 }]) },
    { ...block('#3c3e48', [{ y: 0.74, w: 0.1, d: 0.1 }, { y: 0.84, w: 0.28, d: 0.28 }, { y: 1.06, w: 0.38, d: 0.38 }]) },
    { ...block(GOLD, [{ y: 1.05, w: 0.41, d: 0.41 }, { y: 1.13, w: 0.43, d: 0.43 }]) },
    ...Array.from({ length: bars }, (_, i) => tube(IRON, [lean(i, 0), lean(i, 1), lean(i, 2), lean(i, 3)], [0.028, 0.034, 0.03, 0.004], 3)),
    // three charred logs leaning together over a heap of embers
    { ...block('#ff7a1c', [{ y: 1.1, w: 0.36, d: 0.36 }, { y: 1.2, w: 0.27, d: 0.27 }, { y: 1.27, w: 0.1, d: 0.1 }], { glow: true, shade: 0.95 }) },
    ...[0, 1, 2].map(i => { const a = i * 2.09 + 0.4; return tube('#4a2a1a', [[Math.sin(a) * 0.33, 1.17, Math.cos(a) * 0.33], [Math.sin(a) * 0.04, 1.42, Math.cos(a) * 0.04]], [0.075, 0.06], 5) }),
  ]
}
/** Hung from a rod; how far a point sways is its depth below the rod (see `sway`). */
const banner = (): Part[] => {
  const nu = 6; const nv = 5; const wave = (x: number, v: number): number => Math.sin((x / 1.4 + 0.5) * Math.PI * 3) * 0.05 * v; const long = (x: number): number => 2.7 + (0.5 - Math.abs(x / 1.4)) * 0.9
  const net = (color: string, x0: number, x1: number, n: number, lift: number, less = 0): Part => { const p: V[] = []; const f: number[][] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; const v = j / nv; p.push([x, 0.02 - v * (long(x) - less), 0.03 + lift + wave(x, v)]) } for (let j = 0; j < nv; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; f.push([a, a + n + 1, a + n + 2, a + 1]) } return open(color, p, f, { bone: 'sway' }) }
  return [
    tube(WOOD, [[-0.88, 0, 0], [0.88, 0, 0]], [0.055, 0.055], 4), ...[-1, 1].map(s => at(post(GOLD, [{ y: 0, w: 0.07, d: 0.07 }, { y: 0.08, w: 0.09, d: 0.09 }, { y: 0.2, w: 0.004, d: 0.004 }]), { x: s * 0.86, rz: -s * Math.PI / 2 })),
    net(RED, -0.7, 0.7, nu, 0), ...[-1, 1].map(s => net(GOLD, s < 0 ? -0.68 : 0.6, s < 0 ? -0.6 : 0.68, 1, 0.045, 0.05)), ...crest(0.98, { y: -1.35, z: 0.1 }, 0.03, { bone: 'sway' }),
  ]
}
export const BANNERS: Move[] = [{ x: -4.6, y: 7.4, z: -10.45, s: 1.25 }, { x: 4.6, y: 7.4, z: -10.45, s: 1.25 }, ...[-1, 1].flatMap(q => [-7.4, -2.6, 2.2].map(z => ({ x: q * 6.62, y: 4.05, z, ry: -q * Math.PI / 2, s: 0.95 })))]

const chest = (): Part[] => [
  post(WOOD, [{ y: 0, w: 0.66, d: 0.42 }, { y: 0.47, w: 0.72, d: 0.47 }]),
  ...[-0.5, 0.5].map(x => at(post(IRON, [{ y: 0, w: 0.075, d: 0.45 }, { y: 0.455, w: 0.075, d: 0.503 }]), { x })), { ...post(GOLD, [{ y: 0.44, w: 0.745, d: 0.525 }, { y: 0.515, w: 0.745, d: 0.525 }, { y: 0.52, w: 0.735, d: 0.515 }]) },
  // the hoard: a dark hollow is not to be seen, the gold is heaped to the brim
  at(slab('#c98a26', 0.6, 0.05, 0.37, 0.03, '', { glow: true, shade: 0.7 }), { y: 0.5 }), at(inlaid(GOLD, [[-0.12, 0.08], [-0.1, -0.12], [0.1, -0.12], [0.12, 0.08], [0, 0.14]], 0.05, 0.025), { y: 0.36, z: 0.5 }),
  ...[0, 1, 2, 3, 4, 5, 6].map(i => at(post('#ffcf5a', [{ y: 0, w: 0.12, d: 0.08 }, { y: 0.1, w: 0.08, d: 0.05 }], { glow: true, shade: 0.8 + (i % 3) * 0.2 }), { x: -0.45 + i * 0.15, z: Math.sin(i * 2.1) * 0.19, y: 0.545, ry: i })),
]
/** Hinged at its back edge (its origin): a barrel of planks, hollow, with the hoops inside and out. */
const lid = (): Part[] => {
  const arc = (x0: number, x1: number, r: number, color: string, inside: boolean, shade = 1): Part => { const n = 5; const p: V[] = []; const f: number[][] = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; for (const x of [x0, x1]) p.push([x, 0.05 + Math.sin(a) * r * 0.62, 0.47 + Math.cos(a) * r]) } for (let i = 0; i < n; i++) f.push(inside ? [i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1] : [i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]); return open(color, p, f, { shade, bone: 'lid' }) }
  // the two ends, seen from outside and from within
  const end = (x: number, r: number, color: string, facing: number, shade: number): Part => { const n = 5; const p: V[] = Array.from({ length: n + 1 }, (_, i): V => { const a = (i / n) * Math.PI; return [x, 0.05 + Math.sin(a) * r * 0.62, 0.47 + Math.cos(a) * r] }); const f = Array.from({ length: n + 1 }, (_, i) => i); return open(color, p, [facing > 0 ? f.reverse() : f], { bone: 'lid', shade }) }
  // the gilded edge that meets the chest: a frame looking down
  const [W, w, D, d] = [0.735, 0.655, 0.485, 0.405]; const y = 0.045; const frame = open(GOLD, [[-W, y, 0.47 - D], [W, y, 0.47 - D], [W, y, 0.47 + D], [-W, y, 0.47 + D], [-w, y, 0.47 - d], [w, y, 0.47 - d], [w, y, 0.47 + d], [-w, y, 0.47 + d]], [0, 1, 2, 3].map(i => [i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i]), { bone: 'lid', shade: 1.2 })
  const band = open(GOLD, [0.045, 0.1].flatMap(h => [[-W, h, 0.47 + D], [W, h, 0.47 + D], [W, h, 0.47 - D], [-W, h, 0.47 - D]] as V[]), [0, 1, 2, 3].map(i => [i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i]), { bone: 'lid' })
  return [
    arc(-0.72, 0.72, 0.47, WOOD, false), arc(-0.66, 0.66, 0.41, '#a8683a', true, 1.5), end(0.72, 0.47, WOOD, 1, 0.92), end(-0.72, 0.47, WOOD, -1, 0.92), end(0.66, 0.41, '#a8683a', -1, 1.2), end(-0.66, 0.41, '#a8683a', 1, 1.2),
    ...[-0.5, 0.5].flatMap(x => [arc(x - 0.075, x + 0.075, 0.5, IRON, false), arc(x - 0.06, x + 0.06, 0.38, '#7d8290', true, 1.3)]), frame, band,
  ]
}

const ring = (color: string, r: number, a: number, b: number, n: number, bone: string): Part => {
  const p: V[] = []; const f: number[][] = []; for (let i = 0; i < n; i++) { const g = (i / n) * Math.PI * 2; for (const [u, v] of [[a, 0], [0, b], [-a, 0], [0, -b]] as const) p.push([Math.sin(g) * (r + u), Math.cos(g) * (r + u), v]) }
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { if (k > 1 && a > 0.06) continue; const [o, q] = [i * 4, ((i + 1) % n) * 4]; f.push([o + k, o + (k + 1) % 4, q + (k + 1) % 4, q + k]) }
  return open(color, p, f, { bone })
}
const gem = (color: string, r: number, long: number, o: Look): Part => open(color, [[r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r], [0, long, 0], [0, -long, 0]], [[1, 0, 4], [2, 1, 4], [3, 2, 4], [0, 3, 4], [0, 1, 5], [1, 2, 5], [2, 3, 5], [3, 0, 5]], o)
/** The astrolabe over the throne: the dial, its ten lit studs, the hand and the wandering ring. */
const clock = (): Part[] => [
  ring(GOLD, 1.2, 0.13, 0.1, 28, 'clock'), ring('#8b5a2a', 1.0, 0.07, 0.06, 20, 'clock'),
  ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return at(gem('#ffe6a0', 0.1, 0.12, { bone: `d${i}`, glow: true }), { x: Math.sin(a) * 1.2, y: Math.cos(a) * 1.2, z: 0.1, rz: -a }) }),
  ...crest(1.02, { rz: Math.PI, z: 0.12 }, 0.04, { bone: 'hand' }), at(gem(GOLD, 0.14, 0.14, { bone: 'hand' }), { z: 0.15 }),
  ring('#c98c2e', 1.46, 0.05, 0.05, 24, 'orbit'), ...[0, 2.4, 4.1].map((a, i) => at(gem(['#e0543c', '#5f97dd', '#ffd98a'][i]!, 0.11, 0.13, { bone: 'orbit' }), { x: Math.sin(a) * 1.46, y: Math.cos(a) * 1.46 })),
]
const rubble = (bone: string): Part[] => [0, 1, 2, 3, 4].map(i => at(post(STONE[i]!, [{ y: 0, w: 0.3, d: 0.24 }, { y: 0.18, w: 0.35, d: 0.27, x: 0.04 }, { y: 0.34, w: 0.22, d: 0.18, x: -0.03 }], { bone }), { x: Math.sin(i * 2.2) * 0.5, z: Math.cos(i * 1.7) * 0.42, ry: i * 1.3, s: 1.1 - i * 0.16, y: i === 4 ? 0.26 : i * 0.004 }))

const coin = (): Part[] => [block(GOLD, [{ y: -0.018, w: 0.09, d: 0.09, c: 0.55 }, { y: 0.018, w: 0.09, d: 0.09, c: 0.55 }]), block('#c47f1e', [{ y: -0.024, w: 0.06, d: 0.06, c: 0.55 }, { y: 0.024, w: 0.06, d: 0.06, c: 0.55 }])]
const tomato = (): Part[] => [tube('#d23a2c', [[0, -0.105, 0], [0, 0, 0], [0, 0.09, 0]], [0.075, 0.15, 0.08], 6), at(gem('#4d7a35', 0.085, 0.045, {}), { y: 0.09 })]

/** The scales of the verdict: a stand with a crown on top, the beam that rocks on it (its origin is the edge it rocks on) and one pan (its origin is the hook it hangs from). */
const scaleStand = (): Part[] => [
  block('#4b423f', [{ y: 0, w: 0.62, d: 0.62, c: 0.5 }, { y: 0.1, w: 0.62, d: 0.62, c: 0.5 }, { y: 0.14, w: 0.56, d: 0.56, c: 0.5 }]),
  block(GOLD, [{ y: 0.135, w: 0.46, d: 0.46, c: 0.5 }, { y: 0.2, w: 0.46, d: 0.46, c: 0.5 }, { y: 0.24, w: 0.4, d: 0.4, c: 0.5 }]),
  block(IRON, [{ y: 0.235, w: 0.34, d: 0.34, c: 0.5 }, { y: 0.36, w: 0.2, d: 0.2, c: 0.5 }, { y: 0.52, w: 0.12, d: 0.12, c: 0.5 }]),
  block(GOLD, [{ y: 0.51, w: 0.15, d: 0.15, c: 0.5 }, { y: 0.56, w: 0.18, d: 0.18, c: 0.5 }, { y: 0.62, w: 0.13, d: 0.13, c: 0.5 }]),
  block('#a5762c', [{ y: 0.61, w: 0.09, d: 0.09, c: 0.5 }, { y: 1.4, w: 0.066, d: 0.066, c: 0.5 }, { y: 1.42, w: 0.12, d: 0.12, c: 0.5 }, { y: 1.5, w: 0.12, d: 0.12, c: 0.5 }, { y: 1.52, w: 0.066, d: 0.066, c: 0.5 }, { y: 2.52, w: 0.058, d: 0.058, c: 0.5 }]),
  block(GOLD, [{ y: 2.51, w: 0.1, d: 0.1, c: 0.5 }, { y: 2.6, w: 0.15, d: 0.1, c: 0.4 }, { y: 2.92, w: 0.12, d: 0.09, c: 0.4 }, { y: 2.97, w: 0.2, d: 0.2, c: 0.5 }, { y: 3.02, w: 0.2, d: 0.2, c: 0.5 }]),
  ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2 + 0.31; return tube(GOLD, [[Math.sin(a) * 0.16, 3.0, Math.cos(a) * 0.16], [Math.sin(a) * 0.19, 3.1, Math.cos(a) * 0.19], [Math.sin(a) * 0.23, 3.26, Math.cos(a) * 0.23]], [[0.075, 0.03], [0.055, 0.026], [0.004, 0.004]], 4) }),
  at(gem('#c2342f', 0.07, 0.09, { glow: true }), { y: 1.46, z: 0.115 }), at(gem('#c2342f', 0.055, 0.13, { glow: true }), { y: 3.16 }),
]
const scaleBeam = (): Part[] => [
  tube(GOLD, [[-1.3, -0.02, 0], [-1.2, 0.07, 0], [-0.75, 0.05, 0], [-0.3, 0.1, 0], [0, 0.13, 0], [0.3, 0.1, 0], [0.75, 0.05, 0], [1.2, 0.07, 0], [1.3, -0.02, 0]], [[0.03, 0.03], [0.05, 0.05], [0.055, 0.075], [0.065, 0.095], [0.075, 0.12], [0.065, 0.095], [0.055, 0.075], [0.05, 0.05], [0.03, 0.03]], 6),
  ...[-1, 1].map(q => at(gem('#ffd98a', 0.085, 0.085, { glow: true }), { x: q * 1.2, y: 0.17 })),
  { ...at(block('#a5762c', [{ y: -0.05, w: 0.17, d: 0.17, c: 0.5 }, { y: 0.05, w: 0.17, d: 0.17, c: 0.5 }]), { y: 0.1, z: 0.13, rx: Math.PI / 2 }) },
  at(gem('#c2342f', 0.09, 0.07, { glow: true }), { y: 0.1, z: 0.19, rx: Math.PI / 2 }),
  // the pointer: it hangs down in front of the stand and shows how far the beam is out
  at(plate(GOLD, [[0, -0.95], [0.055, -0.72], [0.026, -0.68], [0.03, -0.02], [-0.03, -0.02], [-0.026, -0.68], [-0.055, -0.72]], 0.018, 0.008), { z: 0.16 }),
]
const scalePan = (): Part[] => [
  at(ring(GOLD, 0.05, 0.016, 0.016, 8, 'root'), { y: -0.02 }), block(GOLD, [{ y: -0.12, w: 0.02, d: 0.02 }, { y: -0.08, w: 0.045, d: 0.045 }, { y: -0.04, w: 0.012, d: 0.012 }]),
  ...[0, 1, 2].map(i => { const a = (i / 3) * Math.PI * 2; return tube('#b9853a', [[Math.sin(a) * 0.02, -0.1, Math.cos(a) * 0.02], [Math.sin(a) * 0.24, -0.62, Math.cos(a) * 0.24], [Math.sin(a) * 0.46, -1.1, Math.cos(a) * 0.46]], [0.013, 0.013, 0.013], 4) }),
  block(GOLD, [{ y: -1.29, w: 0.08, d: 0.08, c: 0.5 }, { y: -1.26, w: 0.3, d: 0.3, c: 0.5 }, { y: -1.18, w: 0.45, d: 0.45, c: 0.5 }, { y: -1.09, w: 0.5, d: 0.5, c: 0.5 }, { y: -1.09, w: 0.46, d: 0.46, c: 0.5 }, { y: -1.16, w: 0.4, d: 0.4, c: 0.5 }]),
  at(gem('#c2342f', 0.05, 0.08, { glow: true }), { y: -1.33 }),
]
/** What the court throws in: a heavy bell of gold for the ruler, one of iron for whoever challenges. */
const scaleWeight = (body: string, band: string): Part[] => [
  block(body, [{ y: 0, w: 0.125, d: 0.125, c: 0.5 }, { y: 0.03, w: 0.145, d: 0.145, c: 0.5 }, { y: 0.17, w: 0.115, d: 0.115, c: 0.5 }, { y: 0.21, w: 0.06, d: 0.06, c: 0.5 }]),
  block(band, [{ y: 0.07, w: 0.148, d: 0.148, c: 0.5 }, { y: 0.115, w: 0.138, d: 0.138, c: 0.5 }]),
  at(ring(band, 0.05, 0.017, 0.017, 8, 'root'), { y: 0.25 }),
]

/** Bones of the hall. Their number tells the shader what to do: t* arena seconds, d* dial studs, sway: hangs. The rest really move. */
export const HALL_BONES = ['root', ...Array.from({ length: 10 }, (_, i) => `t${i}`), ...Array.from({ length: 10 }, (_, i) => `d${i}`), 'sway', 'clock', 'hand', 'orbit', 'lid', ...RUBBLE.map((_, i) => `r${i}`)]
export let hallCasts = 0
const hall = (): Part[] => {
  seed = 5
  const put = (parts: Part[], m: Move): Part[] => parts.map(q => at(q, m)); const own = (parts: Part[]): Part[] => parts.map(q => (q.open ? q : { ...outward(q), open: true }))
  // First what throws a shadow, then the rest: the shadow pass draws only the beginning of the mesh.
  const casts = [...stair(), ...throne(), ...BRAZIERS.flatMap(([x, z], i) => put(brazier(), { x, z, ry: i * 1.1 })), ...put(chest(), CHEST),
    // the moving ones are sculpted in place at rest; their bones stand at their hinges (see PIVOT)
    ...put(lid(), { y: 0.515, z: -0.47 }).flatMap(q => put([q], CHEST)), ...RUBBLE.flatMap(([x, z], i) => put(rubble(`r${i}`), { x, z, ry: x * z, s: 1.25 }))]
  hallCasts = casts.reduce((n, q) => n + q.f.reduce((m, f) => m + f.length - 2, 0), 0)
  return own([...casts, ...floor(), ...walls(), ...BANNERS.flatMap(m => put(banner(), m)), ...put(clock(), DIAL)])
}
/** Where the moving parts hang: hinge and turn of each bone at rest. */
const hinge = at({ p: [[0, 0.515, -0.47]], f: [], color: '', shade: 1, bone: '' }, CHEST).p[0]!
export const HALL_PIVOTS: Record<string, { p: V; ry?: number }> = { lid: { p: hinge, ry: CHEST.ry }, ...Object.fromEntries(['clock', 'hand', 'orbit', ...Array.from({ length: 10 }, (_, i) => `d${i}`)].map(b => [b, { p: [DIAL.x, DIAL.y, DIAL.z] as V }])), ...Object.fromEntries(RUBBLE.map(([x, z], i) => [`r${i}`, { p: [x, 0, z] as V }])) }
export const PROPS: Record<string, { parts: () => Part[]; bones?: string[]; reach?: number; grad?: [number, number]; sky?: number }> = {
  hall: { parts: hall, bones: HALL_BONES, reach: 0.6, grad: [0.78, 1.06], sky: 0.16 }, coin: { parts: coin }, tomato: { parts: tomato },
  'scale-stand': { parts: scaleStand }, 'scale-beam': { parts: scaleBeam }, 'scale-pan': { parts: scalePan }, 'weight-gold': { parts: () => scaleWeight('#f0b83e', '#a8692a') }, 'weight-iron': { parts: () => scaleWeight('#565b6b', '#a33a34') },
}
