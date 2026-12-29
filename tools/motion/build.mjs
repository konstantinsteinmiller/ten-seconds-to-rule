// MOCAP=<folder with the recordings> node --experimental-strip-types tools/motion/build.mjs — makes every clip and writes public/models/motion.bin and src/game/stage/motion.json
import { writeFileSync } from 'node:fs'
import { CLIPS, make } from './clips.ts'
import { armDir } from './body.ts'
import { places, rig } from './retarget.ts'
export const MOVED = ['hips', 'spine', 'chest', 'neck', 'head', ...['L', 'R'].flatMap(s => ['clav', 'arm', 'fore', 'hand', 'leg', 'shin', 'foot', 'toe'].map(n => n + s))]
const SLOW = /^(watch|chat|clap|laugh|jeer|cheer|tense|homage|kneel$|stand|sit|spent|gloat|prowl|hail)/
const chunks = []; const clips = {}; let at = 0
for (const [name, c] of Object.entries(CLIPS)) {
  const m = make(c); const every = SLOW.test(name) && !/cheer[34]/.test(name) ? 2 : 1; let F = m.take.frames; const N0 = F.length
  // (a loop thinned by two must stay whole)
  if (every === 2) { const n = Math.floor(N0 / 2); F = Array.from({ length: n + (m.loop ? 0 : N0 % 2) }, (_, i) => F[Math.min(N0 - 1, Math.round(m.loop ? (i / n) * N0 : i * 2))]) }
  const fps = every === 2 ? (m.loop ? (F.length / N0) * m.take.fps : 15) : m.take.fps; const a = new Int16Array(F.length * (3 + MOVED.length * 3)); let k = 0
  for (const f of F) { a[k++] = Math.round(f.hips.x * 12000); a[k++] = Math.round(f.hips.y * 12000); a[k++] = Math.round(f.hips.z * 12000); for (const b of MOVED) { const q = f.g[rig.parents[b]].clone().invert().multiply(f.g[b]).normalize(); const s = q.w < 0 ? -1 : 1; a[k++] = Math.round(q.x * s * 32767); a[k++] = Math.round(q.y * s * 32767); a[k++] = Math.round(q.z * s * 32767) } }
  // how far hands, head and knees come from where the figure stands: neighbours keep that clear of each other
  let wide = 0; for (const f of F) { const p = places(f); for (const S of ['L', 'R']) { const tip = armDir(S).clone().multiplyScalar(0.17).applyQuaternion(f.g[`hand${S}`]).add(p[`hand${S}`]); for (const q of [tip, p[`fore${S}`], p[`shin${S}`], p.head]) wide = Math.max(wide, Math.hypot(q.x, q.z)) } }
  chunks.push(Buffer.from(a.buffer)); clips[name] = { at, n: F.length, fps: +fps.toFixed(3), loop: m.loop, wide: +wide.toFixed(2), fist: m.fist, ...(m.travel && { travel: +m.travel.toFixed(3) }), ...(Object.keys(m.marks).length && { marks: Object.fromEntries(Object.entries(m.marks).map(([q, v]) => [q, +v.toFixed(3)])) }), ...(m.sword && { blade: true }) }; at += a.length
}
writeFileSync('public/models/motion.bin', Buffer.concat(chunks)); writeFileSync('src/game/stage/motion.json', JSON.stringify({ moved: MOVED, clips }))
console.log(Object.keys(clips).length, 'clips', Object.values(clips).reduce((s, c) => s + c.n / c.fps, 0).toFixed(0), 's', (at * 2 / 1024).toFixed(0), 'KB')
