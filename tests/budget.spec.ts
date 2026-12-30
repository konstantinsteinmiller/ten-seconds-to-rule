import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { BESIDE, HOME } from '@/game/stage/acting'
import court from '@/game/stage/court.json'
import { TIERS } from '@/game/stage/lists'

vi.mock('@/plates', () => ({ has: () => false, ui: () => '' }))
/** The owner's limit: everything on stage in one picture stays within 60,000 triangles (the shadow pass counted apart). */
const tris = (n: string): number => (court.models as unknown as Record<string, { tris: number }>)[n]!.tris
const NEAR = 3; const EACH = 7
it('the hall, a full court, the ruler and a challenger stay within 60,000 triangles', () => {
  const crowd = Math.max(NEAR * tris('knight') + (2 * EACH - NEAR) * Math.max(tris('knight-far'), tris('fiend-far')), NEAR * tris('fiend') + (2 * EACH - NEAR) * Math.max(tris('knight-far'), tris('fiend-far')))
  const effects = 850 * 2 + 400; const scales = tris('scale-stand') + tris('scale-beam') + 2 * tris('scale-pan') + 6 * Math.max(tris('weight-gold'), tris('weight-iron')); const coins = 34 * tris('coin') + 8 * tris('tomato')
  const all = tris('hall') + tris('ruler') + Math.max(...['vance', 'gorgoroth', 'regent'].map(tris)) + crowd + effects + Math.max(coins, scales)
  expect(all, `${all} triangles`).toBeLessThanOrEqual(60000)
  // While the chest is seen up close there are neither coins nor scales in the hall.
  const close = all - Math.max(coins, scales) + tris('chest') + tris('chest-lid'); expect(close, `${close} triangles with the chest up close`).toBeLessThanOrEqual(60000)
})
it('every figure keeps to its share', () => { for (const n of ['ruler', 'vance', 'gorgoroth', 'regent']) expect(tris(n), n).toBeLessThanOrEqual(8000); for (const n of ['knight', 'fiend']) expect(tris(n), n).toBeLessThanOrEqual(5000) })
it('nobody stands in the fallen stones', () => { const at = Object.entries(court.hall.pivots as Record<string, { p: number[] }>).filter(([k]) => /^r\d$/.test(k)).map(([, v]) => v.p); for (const [x, z] of [...HOME, ...BESIDE]) for (const s of [-1, 1]) for (const p of at) expect(Math.hypot(p[0]! - x * s, p[2]! - z), `${x * s},${z}`).toBeGreaterThan(1.4) })

const count = (n: string): number => { const b = readFileSync(`art-3d/high/${n}.glb`); const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as { meshes: { primitives: { indices: number }[] }[]; accessors: { count: number }[] }; return j.meshes.reduce((t, m) => t + m.primitives.reduce((u, p) => u + j.accessors[p.indices]!.count / 3, 0), 0) }
const FOLK = Math.max(...['a', 'b', 'c', 'd', 'e', 'f'].map(k => tris(`folk-${k}`))); const SEATS = 2 * TIERS.reduce((n, t) => n + t[2], 0)
it('the lists and everybody who watches stay within 20,000 triangles', () => { const all = tris('lists') + SEATS * FOLK; expect(all, `${all} triangles`).toBeLessThanOrEqual(20000) })
it('a horse has at most 5,000 triangles in the game and 25,000 as sculpted', () => { for (const n of ['ruler', 'vance', 'gorgoroth', 'regent']) { expect(tris(`horse-${n}`), n).toBeLessThanOrEqual(5000); expect(count(`horse-${n}`), n).toBeLessThanOrEqual(25000) } })
it('two riders in the lists stay within 60,000 triangles', () => {
  const foe = Math.max(...['vance', 'gorgoroth', 'regent'].map(n => tris(n) + tris(`horse-${n}`) + tris(`lance-${n}`) + tris(`shield-${n}`))); const all = tris('lists') + SEATS * FOLK + tris('ruler') + tris('horse-ruler') + tris('lance-ruler') + tris('shield-ruler') + foe + 30 * tris('splinter') + 850 * 2 + 400 + 960
  expect(all, `${all} triangles`).toBeLessThanOrEqual(60000)
})
