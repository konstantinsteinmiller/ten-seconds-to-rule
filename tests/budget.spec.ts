import { expect, it } from 'vitest'
import { BESIDE, HOME } from '@/game/stage/acting'
import court from '@/game/stage/court.json'

/** The owner's limit: everything on stage in one picture stays within 60,000 triangles (the shadow pass counted apart). */
const tris = (n: string): number => (court.models as unknown as Record<string, { tris: number }>)[n]!.tris
const NEAR = 3; const EACH = 7
it('the hall, a full court, the ruler and a challenger stay within 60,000 triangles', () => {
  const crowd = Math.max(NEAR * tris('knight') + (2 * EACH - NEAR) * Math.max(tris('knight-far'), tris('fiend-far')), NEAR * tris('fiend') + (2 * EACH - NEAR) * Math.max(tris('knight-far'), tris('fiend-far')))
  const effects = 850 * 2 + 400; const scales = tris('scale-stand') + tris('scale-beam') + 2 * tris('scale-pan') + 6 * Math.max(tris('weight-gold'), tris('weight-iron')); const coins = 34 * tris('coin') + 8 * tris('tomato')
  const all = tris('hall') + tris('ruler') + Math.max(...['vance', 'gorgoroth', 'regent'].map(tris)) + crowd + effects + Math.max(coins, scales)
  expect(all, `${all} triangles`).toBeLessThanOrEqual(60000)
})
it('every figure keeps to its share', () => { for (const n of ['ruler', 'vance', 'gorgoroth', 'regent']) expect(tris(n), n).toBeLessThanOrEqual(8000); for (const n of ['knight', 'fiend']) expect(tris(n), n).toBeLessThanOrEqual(5000) })
it('nobody stands in the fallen stones', () => { const at = Object.entries(court.hall.pivots as Record<string, { p: number[] }>).filter(([k]) => /^r\d$/.test(k)).map(([, v]) => v.p); for (const [x, z] of [...HOME, ...BESIDE]) for (const s of [-1, 1]) for (const p of at) expect(Math.hypot(p[0]! - x * s, p[2]! - z), `${x * s},${z}`).toBeGreaterThan(1.4) })
