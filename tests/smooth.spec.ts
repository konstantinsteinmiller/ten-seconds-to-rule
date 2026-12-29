import { beforeAll, expect, it, vi } from 'vitest'
import { Vector3 } from 'three'
import { type ClipName, long } from '@/game/stage/motion'
import { armed, ready } from './arms'

vi.mock('@/plates', () => ({ has: () => false, ui: () => '' }))
beforeAll(ready)
/** Where the grip, the blade's middle and the elbow are, in figure heights, for the matrices that go to the shader. */
const places = (m: Float32Array, S: number, at: Vector3[]): void => { const P = [[-0.6262, 0.47, 0.03], [-0.6262, 0.47, 0.6], [-0.45, 0.62, 0]] as const; P.forEach((q, i) => { const o = 0; const f = (r: number): number => (m[o + r * 4]! * q[0] + m[o + r * 4 + 1]! * q[1] + m[o + r * 4 + 2]! * q[2] + m[o + r * 4 + 3]!) / S; at[i]!.set(f(0), f(1), f(2)) }) }
const run = (name: string, from: ClipName, clip: ClipName, secs: number, fade: number): { jump: number; at: number }[] => {
  const b = armed(name); b.play(from); for (let i = 0; i < 30; i++) b.update(1 / 60)
  const now = [new Vector3(), new Vector3(), new Vector3()]; const was = now.map(v => v.clone()); const older = now.map(v => v.clone()); const out: { jump: number; at: number }[] = []; b.play(clip, { fade })
  for (let i = 0; i < secs * 60; i++) { b.look.set(0, 2.4, 10); b.gaze = 0.5; b.update(1 / 60); places(b.m, b.scale, now); if (i > 1) out.push({ jump: Math.max(...now.map((v, k) => Math.hypot(v.x - 2 * was[k]!.x + older[k]!.x, v.y - 2 * was[k]!.y + older[k]!.y, v.z - 2 * was[k]!.z + older[k]!.z))), at: i / 60 }); older.forEach((v, k) => v.copy(was[k]!)); was.forEach((v, k) => v.copy(now[k]!)) }
  return out
}
it('the raised sword moves without a jump', () => {
  for (const [who, from, clip] of [['ruler', 'ready', 'hail'], ['ruler', 'stand', 'hail'], ['ruler', 'ready', 'stand'], ['ruler', 'stand', 'ready'], ['ruler', 'ready', 'spent'], ['vance', 'ready', 'stand'], ['vance', 'stand', 'gloat'], ['regent', 'ready', 'stand'], ['regent', 'stand', 'gloat']] as const) {
    const j = run(who, from, clip, Math.max(9, long(clip)), 0.5); const top = [...j].sort((a, b) => b.jump - a.jump).slice(0, 6); console.log(who, from, clip, top.map(q => `${q.at.toFixed(2)}s ${(q.jump * 100).toFixed(1)}cm`).join('  '))
    expect.soft(top[0]!.jump, `${who} ${from} → ${clip}`).toBeLessThan(0.02)
  }
})
