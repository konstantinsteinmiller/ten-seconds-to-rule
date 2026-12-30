#!/usr/bin/env node
// Measures every downloaded recording so designs can be chosen by numbers: length without silence, brightness, how many separate hits,
// how fast it dies away, how loud its background is, how tonal it is.   node tools/sound-lab/survey.mjs > <cache>/survey.txt
import { spawn } from 'node:child_process'
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { LIB } from '../music/lib/paths.mjs'
import { fft } from '../music/lib/dsp.mjs'

const files = []
const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(wav|ogg|mp3|flac)$/i.test(f) && !f.startsWith('._') && !/MP3|preview/.test(p)) files.push(p) } }
for (const d of readdirSync(LIB).filter(d => d.startsWith('oga-'))) walk(join(LIB, d))
walk(join(LIB, 'orks', '272_Merry_Orks', 'samples', 'misc'))
const SR = 44100
const load = p => new Promise(done => { const pr = spawn('ffmpeg', ['-v', 'error', '-i', p, '-t', '12', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-']); const b = []; pr.stdout.on('data', d => b.push(d)); pr.stderr.on('data', () => {}); pr.on('close', () => { const all = Buffer.concat(b); done(new Float32Array(all.buffer.slice(all.byteOffset, all.byteOffset + (all.length & ~3)))) }) })
const measure = x => {
  const H = 441; const env = []; for (let i = 0; i + H <= x.length; i += H) { let e = 0; for (let k = 0; k < H; k++) e += x[i + k] ** 2; env.push(Math.sqrt(e / H)) }
  const top = Math.max(...env, 1e-9); const on = env.findIndex(v => v > top * 0.03); let end = env.length - 1; while (end > on && env[end] < top * 0.02) end--
  const sorted = [...env].sort((a, b) => a - b); const floor = 20 * Math.log10((sorted[Math.floor(sorted.length * 0.05)] + 1e-9) / top)
  let hits = 0; let low = top; for (let i = on; i <= end; i++) { low = Math.min(low, env[i]); if (env[i] > top * 0.25 && env[i] > low * 2.6) { hits++; low = env[i] } }
  const at = env.indexOf(top); let d = at; while (d < env.length && env[d] > top * 0.1) d++
  const N = 8192; const mag = new Float64Array(N / 2); for (let s = on * H; s + N < Math.min(x.length, (end + 1) * H + N) && s < on * H + N * 12; s += N / 2) { const re = new Float64Array(N); const im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (x[s + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); fft(re, im); for (let i = 1; i < N / 2; i++) mag[i] += re[i] ** 2 + im[i] ** 2 }
  let a = 0; let b = 0; let g = 0; let pk = 0; let pi = 0; for (let i = 2; i < N / 2; i++) { a += mag[i] * i; b += mag[i]; g += Math.log(mag[i] + 1e-12); if (mag[i] > pk) { pk = mag[i]; pi = i } }
  return `${String((end - on + 1) * 10).padStart(5)}ms on${String(on * 10).padStart(4)} hits${String(hits).padStart(2)} dec${String((d - at) * 10).padStart(5)} bright${String(Math.round(a / b * SR / N)).padStart(5)} peak${String(Math.round(pi * SR / N)).padStart(5)} tonal${(1 - Math.exp(g / (N / 2)) / (b / (N / 2))).toFixed(2)} floor${floor.toFixed(0)}`
}
const out = []; let next = 0
await Promise.all([...Array(Number(process.env.WORKER_BUDGET_WORKERS) || 4)].map(async () => { while (next < files.length) { const p = files[next++]; const x = await load(p); out.push(`${p.slice(LIB.length + 1).replaceAll('\\', '/').replace(/^oga-/, '')}  ${x.length < 900 ? 'EMPTY' : measure(x)}`) } }))
console.log(out.sort().join('\n'))
