import { expect, it, vi } from 'vitest'
import { geometry } from '@/game/stage/models'
import { ready } from './arms'

vi.mock('@/plates', () => ({ has: () => false, ui: () => '' }))

/** The Regent's grey hair falls behind the high collar and must stay inside it. */
it("the Regent's hair does not come through the collar", () => {
  ready(); const g = geometry('regent'); const p = g.getAttribute('position'); const c = g.getAttribute('color'); const hair: number[][] = []; const collar: number[][] = []
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; if (y < 0.97 || y > 1.12 || z > -0.02) continue
    const rgb = [c.getX(i), c.getY(i), c.getZ(i)].map(Math.sqrt); const most = Math.max(...rgb); const q = [Math.atan2(x, -z), y, Math.hypot(x, z)]
    if ((most - Math.min(...rgb)) / most < 0.22 && most > 0.35) hair.push(q); else collar.push(q)
  }
  expect(hair.length).toBeGreaterThan(20); expect(collar.length).toBeGreaterThan(60)
  for (const [a, y, r] of hair) { const over = collar.filter(q => Math.abs(q[0]! - a!) < 0.3 && Math.abs(q[1]! - y!) < 0.06); if (!over.length) continue; expect(r, `at ${a!.toFixed(2)}, ${y!.toFixed(3)}`).toBeLessThan(Math.max(...over.map(q => q[2]!)) + 0.002) }
})
