// node --experimental-strip-types tools/motion/show.mjs out.png cols yaw clip … — the finished clips, with how deep the worst clipping goes
import { CLIPS, make } from './clips.ts'
import { clip } from './body.ts'
import { pack, shoot } from './sheet.mjs'
const [out, cols, yaw, ...list] = process.argv.slice(2); const n = Number(cols)
const rows = (list[0] === 'all' ? Object.keys(CLIPS) : list).map(k => { const m = make(CLIPS[k]); const F = m.take.frames; const N = F.length; const c = F.map(f => clip(f, m.sword)); const w = c.reduce((a, b) => (b.deep > a.deep ? b : a)); return { name: `${k} ${(N / m.take.fps).toFixed(2)} s${m.loop ? ' loop' : ''}${m.travel ? ' ' + m.travel.toFixed(2) + ' m' : ''} | ${(w.deep * 100).toFixed(1)} cm ${w.what}`, sword: !!m.sword, frames: Array.from({ length: n }, (_, i) => { const q = m.loop ? Math.floor((i / n) * N) : Math.round((i / Math.max(1, n - 1)) * (N - 1)); return { ...pack(F[q]), label: (q / m.take.fps).toFixed(2) } }) } })
console.log(rows.map(r => r.name).join('\n')); await shoot(out, rows, n, Number(yaw))
