/** The lists outside the gate: ground, tilt barrier, stands, pavilions, the castle, the people in the stands, and what the riders carry. All of it together stays under 20,000 triangles (tests/budget.spec.ts). */
import { at, block, cloth, both, mirror, move, plate, tube, type Move, type Part, type V } from './kit.ts'

const GOLD = '#dfa136'; const RED = '#a92d2c'; const CREAM = '#ead9b4'; const WOOD = ['#8b5a34', '#7d4f2d', '#96643b']; const DARK = '#54341f'; const STONE = ['#b59f86', '#a89279', '#bfa98f', '#9d8871']; const SLATE = '#54607a'
let seed = 11
const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const pick = (a: readonly string[]): string => a[Math.floor(rnd() * a.length)]!
type Look = { bone?: string; shade?: number }
const sheet = (color: string, p: V[], f: number[][], o: Look = {}): Part => ({ p, f, color, shade: o.shade ?? 1, bone: o.bone ?? 'root', open: true })
/** A plain box: half as wide and deep as said, standing on its foot. Twelve triangles. */
const box = (color: string, w: number, h: number, d: number, _bevel = 0, o: Look = {}): Part => ({ p: [[-w, 0, -d], [w, 0, -d], [w, 0, d], [-w, 0, d], [-w, h, -d], [w, h, -d], [w, h, d], [-w, h, d]], f: [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], color, shade: o.shade ?? 1, bone: o.bone ?? 'root' })
/** The gilded point of a post. */
const knob = (r: number, h: number): Part => tube(GOLD, [[0, 0, 0], [0, h * 0.42, 0], [0, h, 0]], [r * 0.7, r * 1.3, r * 0.15], 4)
/** A beam between two points. */
const beam = (color: string, a: V, b: V, r: number, o: Look = {}): Part => tube(color, [a, b], [r, r], 4, o)

/** The places where people sit: a step's height and its distance from the lists. */
export const TIERS = [{ x: 6.35, y: 0.62 }, { x: 7.3, y: 1.12 }, { x: 8.25, y: 1.62 }] as const
export const STAND = { from: -17, to: 11, bay: 4 } as const
export const LISTS_BONES = ['root', 'flag', 'cloth']

const ground = (): Part[] => {
  // One skin, cut into strips side by side: nothing lies on anything.
  const xs = [-34, -20, -11, -5.4, -2.7, -1.6, -0.4, 0.4, 1.6, 2.7, 5.4, 11, 20, 34]; const zs = [-58, -40, -27, -20, -15, -10, -5, 0, 5, 10, 15, 20, 28]; const out: Part[] = []
  for (let i = 0; i < xs.length - 1; i++) {
    const mid = Math.abs((xs[i]! + xs[i + 1]!) / 2); const color = mid < 0.3 ? '#a98a5c' : mid < 1.2 ? '#c09a66' : mid < 2.3 ? '#b18d5a' : mid < 5 ? '#8f9a4e' : '#7e9248'; const p: V[] = []; const f: number[][] = []
    zs.forEach((z, j) => { for (const x of [xs[i]!, xs[i + 1]!]) { const bend = Math.abs(x) > 1 && Math.abs(x) < 6 ? Math.sin(z * 1.3 + x) * 0.14 : 0; p.push([x + bend, 0, z]) } if (j) f.push([j * 2 - 2, j * 2, j * 2 + 1, j * 2 - 1]) })
    out.push({ ...sheet(color, p, f, { shade: 1 }), soft: true })
  }
  // tufts and hoof-thrown clods along the edge of the track
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; const x = s * (2.95 + rnd() * 1.9); const z = -19 + i * 1.5; out.push(at(tube(i % 3 ? '#76893f' : '#8a9a4a', [[0, -0.02, 0], [0.02, 0.16 + rnd() * 0.12, 0.03]], [0.07, 0.004], 3), { x, z, ry: rnd() * 6 })) }
  return out
}
/** The barrier between the two riders: boards above, open below, so that nobody's legs are hidden. */
const tilt = (): Part[] => {
  const out: Part[] = []; const n = 12; const L = 2.2; const z0 = -(n * L) / 2
  for (let i = 0; i <= n; i++) { const z = z0 + i * L; out.push(at(box(DARK, 0.075, 1.27, 0.075), { z })); out.push(at(knob(0.1, 0.22), { y: 1.274, z })) }
  for (let i = 0; i < n; i++) {
    const z = z0 + (i + 0.5) * L; const hang = i % 2 ? RED : CREAM; const half = L / 2 - 0.09
    out.push(at(box(WOOD[i % 3]!, 0.035, 0.1, half, 0.008), { y: 1.12, z }))
    // a hanging with points, cut out of one piece
    const drop: [number, number][] = [[-half, 0], [-half, -0.44], [-half * 0.5, -0.62], [0, -0.44], [half * 0.5, -0.62], [half, -0.44], [half, 0]]
    out.push(at(plate(hang, drop, 0.012, 0), { y: 1.115, z, ry: Math.PI / 2 })); const q = i % 2 ? GOLD : RED
    for (const s of [1, -1]) out.push(at(plate(q, [[0, 0.13], [0.1, 0], [0, -0.13], [-0.1, 0]], 0.008, 0), { x: s * 0.024, y: 0.87, z, ry: Math.PI / 2 }))
  }
  return out
}
const flag = (x: number, y: number, z: number, long: number, colors: [string, string], s = 1): Part[] => [
  beam(DARK, [x, y - long, z], [x, y + 0.08, z], 0.045 * s), at(knob(0.075 * s, 0.24 * s), { x, y: y + 0.081, z }),
  at(cloth(colors[0], 4, 1, (u, v) => [0.07 + u * 1.5 * s, -0.08 - (v * (1 - u * 0.75) + u * 0.36) * 0.78 * s, 0], 0.02, { bone: 'flag' }), { x, y, z }),
]
const stand = (): Part[] => {
  const out: Part[] = []; const { from, to, bay } = STAND; const long = to - from; const mid = (from + to) / 2
  TIERS.forEach((t, i) => { out.push(at(box(WOOD[i]!, 0.5, 0.09, long / 2, 0.02), { x: t.x, y: t.y - 0.09, z: mid })); out.push(at(box(DARK, 0.03, t.y - 0.1 - (TIERS[i - 1]?.y ?? 0.02), long / 2 - 0.05, 0), { x: t.x - 0.42, y: TIERS[i - 1]?.y ?? 0.02, z: mid })) })
  for (let z = from; z <= to + 0.01; z += bay) { out.push(beam(WOOD[1]!, [5.75, 0, z], [5.75, 4.25, z], 0.1), beam(WOOD[1]!, [9.1, 0, z], [9.1, 5.1, z], 0.1), beam(DARK, [5.72, 4.27, z], [9.2, 5.12, z], 0.075)) }
  const n = long / bay
  for (let i = 0; i < n; i++) {
    const z = from + i * bay; const a = i % 2 ? RED : '#2f5f92'; const b = i % 2 ? CREAM : GOLD
    // front board with a hanging
    out.push(at(box(WOOD[2]!, 0.04, 0.12, bay / 2 - 0.12, 0.01), { x: 5.75, y: 0.98, z: z + bay / 2 }))
    out.push(at(cloth(a, 6, 1, (u, v) => [(u - 0.5) * (bay - 0.3), -v * (0.62 + 0.16 * Math.abs(((u * 3) % 1) * 2 - 1)), Math.sin(u * 19) * 0.03], 0.03), { x: 5.72, y: 0.97, z: z + bay / 2, ry: -Math.PI / 2 }))
    // the awning in stripes, each its own piece, with a pointed edge
    for (let k = 0; k < 4; k++) { const z0 = z + k * (bay / 4) + 0.006; const z1 = z0 + bay / 4 - 0.012; const c = k % 2 ? b : a; out.push(sheet(c, [[5.3, 4.36, z0], [5.3, 4.36, z1], [7.3, 4.98, z1], [7.3, 4.98, z0], [9.5, 5.3, z1], [9.5, 5.3, z0]], [[0, 1, 2, 3], [3, 2, 4, 5]])); out.push(sheet(c, [[5.3, 4.33, z0], [5.3, 4.33, z1], [7.3, 4.95, z1], [7.3, 4.95, z0], [9.5, 5.27, z1], [9.5, 5.27, z0]], [[3, 2, 1, 0], [5, 4, 2, 3]], { shade: 0.62 })); out.push(sheet(c, [[5.29, 4.36, z0], [5.29, 4.36, z1], [5.29, 4.06, z1], [5.29, 3.9, (z0 + z1) / 2], [5.29, 4.06, z0]], [[0, 4, 3, 2, 1]])); out.push(sheet(c, [[5.31, 4.35, z0], [5.31, 4.35, z1], [5.31, 4.06, z1], [5.31, 3.9, (z0 + z1) / 2], [5.31, 4.06, z0]], [[1, 2, 3, 4, 0]], { shade: 0.7 })) }
  }
  for (const z of [from, from + 8, from + 16, to]) out.push(...flag(5.75, 6.3, z, 2.0, z === from + 8 ? [GOLD, RED] : [RED, GOLD]))
  return out
}
/** A striped tent: eight gores round a pole. */
const pavilion = (r: number, h: number, a: string, b: string): Part[] => {
  const out: Part[] = []; const n = 10
  for (let i = 0; i < n; i++) { const [p, q] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2]; const c = i % 2 ? a : b; const at2 = (g: number, k: number, y: number): V => [Math.sin(g) * k, y, Math.cos(g) * k]; const door = i === 0; out.push(sheet(c, [at2(p, r, 0), at2(q, r, 0), at2(q, r * 0.94, h * 0.56), at2(p, r * 0.94, h * 0.56), at2(q, r * 1.04, h * 0.56), at2(p, r * 1.04, h * 0.56), at2(q, 0.06, h), at2(p, 0.06, h)], door ? [[4, 6, 7, 5], [2, 4, 5, 3]] : [[0, 1, 2, 3], [4, 6, 7, 5], [2, 4, 5, 3]])); if (door) out.push(sheet('#3a231d', [at2(p, r * 0.6, 0), at2(q, r * 0.6, 0), at2(q, r * 0.6, h * 0.56), at2(p, r * 0.6, h * 0.56)], [[0, 1, 2, 3]])) }
  return out
}
const tower = (r: number, h: number, roof: number, n = 8): Part[] => {
  const ringAt = (y: number, k: number): { y: number; w: number; d: number; c: number } => ({ y, w: k, d: k, c: 0.42 }); void n
  return [block(pick(STONE), [ringAt(-0.2, r * 1.12), ringAt(1.2, r), ringAt(h, r * 0.94), ringAt(h + 0.02, r * 1.16), ringAt(h + 1.1, r * 1.16)]), block(SLATE, [ringAt(h + 1.12, r * 1.3), ringAt(h + 1.12 + roof * 0.5, r * 0.62), ringAt(h + 1.12 + roof, 0.04)]),
    ...[0.42, 0.72].map(k => at(plate('#3a2c2a', [[-0.16, 0], [0.16, 0], [0.16, 0.7], [0, 0.98], [-0.16, 0.7]], 0.05, 0), { y: h * k, z: r * 0.985 + (0.42 - k) * 0.1 }))]
}
const castle = (): Part[] => {
  const out: Part[] = []; const Z = -39
  for (const [x, w, h] of [[-13, 9.4, 7], [13, 9.4, 7], [0, 3.55, 8.4]] as const) { out.push(at(box(pick(STONE), w, h, 1.1, 0.12), { x, z: Z })); const n = Math.round(w / 0.8); for (let i = 0; i < n; i++) out.push(at(box(pick(STONE), 0.42, 0.7, 1.12, 0.05), { x: x - w + (i + 0.5) * (2 * w / n), y: h + 0.001, z: Z })) }
  out.push(at(plate('#33221e', [[-1.7, 0], [1.7, 0], [1.7, 2.7], [1.15, 3.9], [0, 4.7], [-1.15, 3.9], [-1.7, 2.7]], 0.06, 0), { z: Z + 1.16 })); for (const x of [-1.05, -0.35, 0.35, 1.05]) out.push(at(box(GOLD, 0.05, 3.7, 0.03, 0), { x, z: Z + 1.27 }))
  for (const [x, y] of [[-2.7, 6.9], [2.7, 6.9]] as const) out.push(at(cloth(RED, 2, 2, (u, v) => [(u - 0.5) * 1.1, -v * 3.4 + (v === 1 && u === 0.5 ? -0.5 : 0), 0], 0.05), { x, y, z: Z + 1.2 }))
  out.push(...move(tower(1.75, 10.5, 4.6), { x: -4.7, z: Z + 0.4 }), ...move(tower(1.75, 10.5, 4.6), { x: 4.7, z: Z + 0.4 }), ...move(tower(2.5, 8.6, 5), { x: -22.6, z: Z }), ...move(tower(2.5, 8.6, 5), { x: 22.6, z: Z }), ...move(tower(3.4, 16, 6.4), { x: -9.6, z: Z - 9 }), ...move(tower(2.4, 19.5, 6), { x: 8, z: Z - 10 }))
  for (const [x, y, z] of [[-4.7, 17.2, Z + 0.4], [4.7, 17.2, Z + 0.4], [-9.6, 24.6, Z - 9], [8, 27.6, Z - 10]] as const) out.push(...flag(x, y, z, 1.2, [RED, GOLD], 1.7))
  return out
}
const trees = (): Part[] => {
  const out: Part[] = []
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; const x = s * (12.5 + rnd() * 13); const z = -33 + ((i * 7) % 26) * 1.9; const h = 3.2 + rnd() * 2.4; const c = pick(['#5c7a3c', '#6c8440', '#4f6f42', '#7f8a3e']); out.push(at(tube(c, [[0, 0.4, 0], [0, h * 0.4, 0], [0.12, h * 0.78, 0.05], [0.05, h * 1.12, 0]], [h * 0.13, h * 0.36, h * 0.27, h * 0.04], 6, { shade: 0.95 }), { x, z, ry: rnd() * 3 })) }
  // hills behind the walls
  for (const [x, z, w, h, c] of [[-24, -54, 17, 9, '#8ea06a'], [2, -57, 24, 11, '#9aa678'], [28, -53, 16, 8, '#879a62']] as const) out.push(at(block(c, [{ y: -0.5, w, d: 2.4 }, { y: h * 0.55, w: w * 0.72, d: 1.7 }, { y: h, w: w * 0.26, d: 0.6 }]), { x, z }))
  return out
}
const lists = (): Part[] => {
  seed = 11; const s = stand()
  return [...ground(), ...tilt(), ...s, ...s.map(mirror), ...castle(), ...trees(),
    ...move(pavilion(1.9, 4.4, RED, CREAM), { x: 6.4, z: -23.5, ry: -0.35 }), ...move(pavilion(1.7, 4.0, '#2f5f92', CREAM), { x: -6.6, z: -24, ry: 0.35 }), ...move(pavilion(1.5, 3.6, GOLD, RED), { x: 10.4, z: -26, ry: -0.5 }), ...move(pavilion(1.5, 3.6, '#5d3a6e', GOLD), { x: -10.6, z: -26.6, ry: 0.4 }), ...move(pavilion(1.8, 4.2, RED, GOLD), { x: 6.2, z: 16.5, ry: Math.PI + 0.4 }), ...move(pavilion(1.8, 4.2, '#2f5f92', GOLD), { x: -6.2, z: 16.5, ry: Math.PI - 0.4 }),
    ...flag(6.4, 5.2, -23.5, 0.8, [GOLD, RED]), ...flag(-6.6, 4.8, -24, 0.8, [CREAM, RED]), ...flag(3.1, 3.6, -14.6, 3.6, [RED, GOLD]), ...flag(-3.1, 3.6, -14.6, 3.6, [GOLD, RED]), ...flag(3.1, 3.6, 14.6, 3.6, [RED, GOLD]), ...flag(-3.1, 3.6, 14.6, 3.6, [GOLD, RED])]
}

// ── the people in the stands: seen from ten metres and more, so a dozen forms each ──
export const FOLK_BONES = ['root', 'armL', 'armR', 'head']
const folk = (o: { top: string; arm: string; skin: string; hat?: 'hood' | 'helm' | 'horns' | 'cap'; hatColor?: string; hair?: string }): Part[] => {
  const out: Part[] = [
    block(o.top, [{ y: 0, w: 0.185, d: 0.145, c: 0.3 }, { y: 0.62, w: 0.2, d: 0.12, c: 0.3 }, { y: 0.72, w: 0.075, d: 0.07, c: 0.3 }]),
    block(o.skin, [{ y: 0.735, w: 0.075, d: 0.08, z: 0.01 }, { y: 0.84, w: 0.125, d: 0.125, z: 0.01 }, { y: 0.96, w: 0.1, d: 0.105 }], { bone: 'head' }),
    ...both(tube(o.arm, [[0.2, 0.62, 0], [0.31, 0.43, 0.07], [0.265, 0.235, 0.19]], [0.062, 0.052, 0.042], 4, { bone: 'armL' })),
  ]
  if (o.hat === 'horns') out.push(block(o.hair ?? '#35224a', [{ y: 0.965, w: 0.1, d: 0.1 }, { y: 1.03, w: 0.05, d: 0.06 }], { bone: 'head' }), ...both(tube('#d8c8a4', [[0.095, 0.95, 0.01], [0.21, 1.11, 0.03]], [0.036, 0.006], 3, { bone: 'head' })).map(q => ({ ...q, bone: 'head' })))
  else if (o.hat === 'helm') out.push(block('#9aa5b6', [{ y: 0.88, w: 0.142, d: 0.142, z: -0.014 }, { y: 1.06, w: 0.06, d: 0.07 }], { bone: 'head' }))
  else if (o.hat === 'cap') out.push(block(o.hatColor ?? RED, [{ y: 0.935, w: 0.145, d: 0.145 }, { y: 1.04, w: 0.11, d: 0.11, x: 0.03 }], { bone: 'head' }))
  else out.push(block(o.hair ?? '#5a3a22', [{ y: 0.86, w: 0.135, d: 0.105, z: -0.05 }, { y: 1.02, w: 0.1, d: 0.1, z: -0.012 }], { bone: 'head' }))
  return out
}

// ── what the riders carry. The lance: the fist at the origin, the point along +z; the shield: its face along +z. Riders' own metres. ──
const lance = (a: string, b: string, cup: string, tip = true): Part[] => {
  const out: Part[] = []; const from = -0.36; const to = tip ? 2.42 : 0.86; const r = (z: number): number => (z < 0.1 ? 0.026 : 0.036 - ((z - 0.1) / 2.3) * 0.017); const n = tip ? 9 : 3
  out.push(tube(b, [[0, 0, from], [0, 0, 0.13]], [0.03, 0.024], 6))
  for (let i = 0; i < n; i++) { const z0 = 0.13 + ((to - 0.13) * i) / n; const z1 = 0.13 + ((to - 0.13) * (i + 1)) / n; out.push(tube(i % 2 ? b : a, [[0, 0, z0], [0, 0, z1]], [r(z0) + (i % 2 ? 0 : 0.0015), r(z1) + (i % 2 ? 0 : 0.0015)], 6)) }
  // the cup before the fist
  out.push(tube(cup, [[0, 0, 0.085], [0, 0, 0.12], [0, 0, 0.2]], [0.105, 0.098, 0.034], 8))
  if (tip) out.push(tube(cup, [[0, 0, to], [0, 0, to + 0.05], [0, 0, to + 0.075]], [0.03, 0.038, 0.012], 6)); else for (let i = 0; i < 4; i++) { const g = (i / 4) * 6.28; out.push(tube('#d8b27a', [[Math.sin(g) * 0.012, Math.cos(g) * 0.012, to - 0.02], [Math.sin(g) * 0.034, Math.cos(g) * 0.034, to + 0.09 + (i % 2) * 0.07]], [0.016, 0.002], 3)) }
  return out
}
const shield = (field: string, rim: string, sign: string, kind: number): Part[] => {
  const line = (k: number): [number, number][] => ([[-0.17, 0.2], [0, 0.225], [0.17, 0.2], [0.18, 0.03], [0.11, -0.14], [0, -0.25], [-0.11, -0.14], [-0.18, 0.03]] as const).map(([x, y]) => [x * k, y * k])
  const signs: [number, number][][] = [[[-0.09, -0.06], [0.09, -0.06], [0.1, 0.08], [0.045, 0.02], [0, 0.11], [-0.045, 0.02], [-0.1, 0.08]], [[0, 0.12], [0.075, 0.02], [0.03, 0.02], [0.03, -0.13], [-0.03, -0.13], [-0.03, 0.02], [-0.075, 0.02]], [[-0.1, 0.1], [-0.045, 0.02], [0.045, 0.02], [0.1, 0.1], [0.05, -0.08], [0, -0.13], [-0.05, -0.08]], [[0, 0.12], [0.09, 0], [0, -0.12], [-0.09, 0]]]
  return [plate(rim, line(1), 0.016, 0.012), at(plate(field, line(0.86), 0.008, 0.004), { z: 0.0215 }), at(plate(sign, signs[kind]!, 0.006, 0.003), { z: 0.0365 })]
}
const splinter = (): Part[] => [tube('#d9b47e', [[0, 0, -0.16], [0.01, 0.01, 0], [0, 0, 0.17]], [0.004, 0.02, 0.003], 4)]

type Prop = { parts: () => Part[]; bones?: string[]; reach?: number; grad?: [number, number]; sky?: number }
const people: Record<string, Parameters<typeof folk>[0]> = {
  'folk-a': { top: '#a5302d', arm: '#a5302d', skin: '#e6b896', hat: 'helm' }, 'folk-b': { top: '#c99a3e', arm: '#8a5a2c', skin: '#dca983', hair: '#5a3a22' }, 'folk-c': { top: '#3f6f9e', arm: '#ead9b4', skin: '#e6b896', hat: 'cap' },
  'folk-d': { top: '#74492f', arm: '#8a68a8', skin: '#8a68a8', hat: 'horns' }, 'folk-e': { top: '#59703c', arm: '#7a5a92', skin: '#7a5a92', hat: 'horns', hair: '#e0662a' }, 'folk-f': { top: '#7a3f66', arm: '#7a3f66', skin: '#e0b08c', hair: '#c98a3a' },
}
export const LISTS_PROPS: Record<string, Prop> = {
  lists: { parts: lists, bones: LISTS_BONES, reach: 0.9, grad: [0.8, 1.06], sky: 0.14 },
  ...Object.fromEntries(Object.entries(people).map(([k, o]): [string, Prop] => [k, { parts: () => folk(o), bones: FOLK_BONES, reach: 0.3 }])),
  'lance-ruler': { parts: () => lance(RED, CREAM, GOLD) }, 'lance-vance': { parts: () => lance('#2f5f92', '#dfe3ea', '#aeb7c6') }, 'lance-gorgoroth': { parts: () => lance('#7a3b1e', '#d9c8a4', '#6d768a') }, 'lance-regent': { parts: () => lance('#5d3a6e', '#d0a040', '#d0a040') },
  'stump-ruler': { parts: () => lance(RED, CREAM, GOLD, false) }, 'stump-vance': { parts: () => lance('#2f5f92', '#dfe3ea', '#aeb7c6', false) }, 'stump-gorgoroth': { parts: () => lance('#7a3b1e', '#d9c8a4', '#6d768a', false) }, 'stump-regent': { parts: () => lance('#5d3a6e', '#d0a040', '#d0a040', false) },
  'shield-ruler': { parts: () => shield(RED, GOLD, '#f2dca0', 0) }, 'shield-vance': { parts: () => shield('#2f5f92', '#aeb7c6', '#dfe3ea', 1) }, 'shield-gorgoroth': { parts: () => shield('#5b3524', '#6d768a', '#e0662a', 2) }, 'shield-regent': { parts: () => shield('#4a2d5a', '#d0a040', '#c79bff', 3) },
  splinter: { parts: splinter },
}
export type { Move }
