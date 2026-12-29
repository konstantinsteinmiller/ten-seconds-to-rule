/** node scripts/models/bake.ts [name …]: sculpts and paints everything, writes public/models/court.bin and src/game/stage/court.json */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { standIn } from './standin.ts'
import { HALL_BONES, HALL_PIVOTS, hallCasts, hallGlass, PROPS as INSIDE } from './hall.ts'
import { LISTS_PROPS } from './lists.ts'
import { paint, type Baked } from './kit.ts'
import { lift } from './lift.ts'

const rig = JSON.parse(readFileSync('tools/sculpt/rig.json', 'utf8')) as { bones: string[]; parents: Record<string, string>; pivots: Record<string, number[]> }
/** The cast, sculpted in Blender (tools/sculpt, art-3d/game). `-far`: the back rows. */
const HORSES = ['horse-ruler', 'horse-vance', 'horse-gorgoroth', 'horse-regent']
const horse = JSON.parse(readFileSync('tools/sculpt/horse-rig.json', 'utf8')) as typeof rig
const CAST = ['ruler', 'vance', 'gorgoroth', 'regent', 'knight', 'fiend', 'knight-far', 'fiend-far', ...HORSES]
export interface Skinned { pos: number[]; nor: number[]; col: number[]; glow: number[]; skin: number[]; weight: number[]; idx: number[] }
interface Entry { at: number; verts: number; tris: number; min: number[]; size: number; skinned?: true }
const chunks: Buffer[] = []; let offset = 0
const push = (a: ArrayBufferView): void => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); const pad = (4 - (b.length % 4)) % 4; chunks.push(b, Buffer.alloc(pad)); offset += b.length + pad }
/** Layout of one model: position u16×4, normal i8×4, colour u8×4 (w: the bone, or for the cast its glow), for the cast bones u8×4 and weights u8×4, index u16 or u32. */
const pack = (b: { pos: number[]; nor: number[]; col: number[]; idx: number[] }, w: (i: number) => number, s?: Skinned): Entry => {
  const n = b.pos.length / 3; const min = [0, 1, 2].map(a => b.pos.reduce((m, v, i) => (i % 3 === a ? Math.min(m, v) : m), Infinity)); const max = [0, 1, 2].map(a => b.pos.reduce((m, v, i) => (i % 3 === a ? Math.max(m, v) : m), -Infinity)); const size = Math.max(...max.map((v, i) => v - min[i]!))
  const pos = new Uint16Array(n * 4); const nor = new Int8Array(n * 4); const col = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) { pos[i * 4 + a] = Math.round(((b.pos[i * 3 + a]! - min[a]!) / size) * 65535); nor[i * 4 + a] = Math.round(b.nor[i * 3 + a]! * 127); col[i * 4 + a] = Math.round(Math.max(0, Math.min(1, b.col[i * 3 + a]!)) * 255) } col[i * 4 + 3] = w(i) }
  const e: Entry = { at: offset, verts: n, tris: b.idx.length / 3, min: min.map(v => +v.toFixed(5)), size: +size.toFixed(5), ...(s && { skinned: true as const }) }
  push(pos); push(nor); push(col)
  if (s) { const k = new Uint8Array(s.skin); const q = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const v = [0, 1, 2, 3].map(a => Math.round((s.weight[i * 4 + a] ?? 0) * 255)); v[v.indexOf(Math.max(...v))]! += 255 - v.reduce((x, y) => x + y, 0); q.set(v, i * 4) } push(k); push(q) }
  push(n > 65535 ? new Uint32Array(b.idx) : new Uint16Array(b.idx))
  return e
}
// Painting is the slow part: each model is kept in vo-work/bake and painted again only when named (or missing), each name in a process of its own.
const CACHE = 'vo-work/bake'; mkdirSync(CACHE, { recursive: true })
const file = (n: string): string => `${CACHE}/${n}.json`
const PROPS: typeof INSIDE = { ...INSIDE, ...LISTS_PROPS }
const names = Object.keys(PROPS)
if (process.argv[2] === '--one') {
  const n = process.argv[3]!; const p = PROPS[n]!
  writeFileSync(file(n), JSON.stringify(paint(p.parts(), p.bones ?? ['root'], { reach: p.reach ?? 0.25, grad: p.grad, sky: p.sky, tall: 0.5 })))
} else {
  const want = names.filter(n => process.argv.includes(n) || process.argv.includes('all') || !existsSync(file(n))); const queue = [...want]
  const worker = async (): Promise<void> => { for (let n = queue.shift(); n; n = queue.shift()) await new Promise<void>((ok, no) => spawn(process.execPath, [process.argv[1]!, '--one', n!], { stdio: 'inherit' }).on('exit', c => (c ? no(new Error(`${n} failed`)) : ok()))) }
  await Promise.all(Array.from({ length: 6 }, worker))
  const models: Record<string, Entry> = {}
  for (const n of CAST) { const f = `art-3d/game/${n}.json`; const d = existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as Skinned) : standIn(n, rig); if (!existsSync(f) && HORSES.includes(n)) continue; if (!existsSync(f)) console.warn(`${n}: no sculpt yet, a stand-in`); const up = lift(d); if (up) console.log(`${n}: ${up} faces lifted`); models[n] = pack(d, i => Math.round((d.glow[i] ?? 0) * 255), d) }
  for (const n of names) { const d = JSON.parse(readFileSync(file(n), 'utf8')) as Baked; models[n] = pack({ pos: [...d.pos], nor: [...d.nor], col: [...d.col], idx: [...d.idx] }, i => d.bone[i]!) }
  mkdirSync('public/models', { recursive: true })
  writeFileSync('public/models/court.bin', Buffer.concat(chunks))
  writeFileSync('src/game/stage/court.json', JSON.stringify({ rig: { bones: rig.bones, parents: rig.parents, pivots: rig.pivots }, hall: { bones: HALL_BONES, pivots: HALL_PIVOTS, casts: (PROPS.hall!.parts(), hallCasts), glass: hallGlass }, horse: { bones: horse.bones, parents: horse.parents, pivots: horse.pivots }, models }))
  console.log(Object.entries(models).map(([k, m]) => `${k} ${m.tris}`).join(', '), `${(offset / 1024).toFixed(0)} KB`)
}
