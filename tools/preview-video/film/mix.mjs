// The trailer's sound: every effect the shots asked for, from the game's own recipes (src/game/audio/synth.ts), the game's
// own instruments and themes at 120 beats a minute, the narrator and the ruler on top. Run with --experimental-strip-types.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { notesAt } from '../../../src/game/audio/score.ts'
import { EFFECTS, hallEcho, RATE, VOICES } from '../../../src/game/audio/synth.ts'

const STEP = 0.125
/** What plays when: [from, to, phase, court, mood, first step, gain]. */
const SCORE = [
  [0, 2, 'P2_CLASH', 1, 'win', 0, 1], [2, 4, 'OATH', 1, 'win', 0, 1.5], [4, 6.5, 'P4_FINISHER', 1, 'win', 0, 1.1], [6.5, 11, 'P2_CLASH', 2, 'win', 0, 1], [11, 12.5, 'P4_FINISHER', 1, 'win', 7, 1.1],
  [12.5, 18.5, 'P2_CLASH', 2, 'win', 0, 1.05], [18.5, 20.5, 'P4_FINISHER', 1, 'win', 21, 1.2], [20.5, 24, 'P2_CLASH', 3, 'win', 4, 1.12], [26, 28, 'P5_CORONATION', 3, 'win', 0, 1.15],
]
/** Who speaks: [seconds, file, gain, tempo]. */
export const SPEECH = n => [[0.12, n('crown', 3), 1, 1.08], [4.25, 'nine', 0.95, 1], [6.55, n('enemies', 1), 1, 1.12], [11.08, 'horns', 0.95, 1], [14.08, n('verbs', 1), 1, 1], [18.55, n('clock', 2), 1.1, 1], [24.2, 'time', 1, 1], [26.2, n('rule', 2), 1, 1.02], [28.62, 'next', 0.9, 1]]

export const mix = ({ cues, long, out, ffmpeg, narrator, ruler, log = console.log }) => {
  const N = Math.ceil((long + 0.02) * RATE); const bus = () => [new Float32Array(N), new Float32Array(N)]; const music = bus(); const sfx = bus(); const wet = bus(); const voice = bus()
  const cache = new Map(); const sound = k => { if (!cache.has(k)) cache.set(k, k[0] === '~' ? VOICES[k.slice(1)]() : EFFECTS[k]()); return cache.get(k) }
  const lay = (x, to, at, gain, rate = 1, pan = 0, send = 0, end = Infinity) => {
    const from = Math.round(at * RATE); const n = Math.min(Math.floor(x.length / rate), N - from, Math.round((end - at) * RATE)); const l = gain * Math.min(1, 1 - pan); const r = gain * Math.min(1, 1 + pan)
    for (let i = Math.max(0, -from); i < n; i++) { const p = i * rate; const a = p | 0; const f = p - a; let v = x[a] * (1 - f) + (x[a + 1] ?? 0) * f; if (end < Infinity && n - i < 400) v *= (n - i) / 400; to[0][from + i] += v * l; to[1][from + i] += v * r; if (send) { wet[0][from + i] += v * l * send; wet[1][from + i] += v * r * send } }
  }
  for (const c of cues) if (EFFECTS[c.name]) lay(sound(c.name), sfx, c.t, c.gain * 0.5, c.rate, c.pan * 0.8, c.wet)
  // ── the score ──
  for (const [from, to, phase, court, mood, first, g] of SCORE) for (let s = 0; from + s * STEP < to - 1e-6; s++) for (const q of notesAt(phase, (first + s) % 64, court, mood)) lay(sound(`~${q.v}`), music, from + s * STEP, q.g * g * 0.34, 2 ** (q.n / 12), q.v === 'lute' ? 0.25 : q.v === 'shaker' ? -0.3 : 0, q.v === 'low' || q.v === 'drum' ? 0.08 : 0.3, to + (to === 26 ? 0 : 0.35))
  const hit = (t, g = 1) => { lay(sound('~drum'), music, t, 0.55 * g, 0.5, 0, 0.4); lay(sound('slam'), music, t, 0.42 * g, 0.6, 0, 0.4) }
  const chord = (t, notes, g) => { for (const n of notes) { lay(sound('~brass'), music, t, g, 2 ** (n / 12), n % 2 ? 0.3 : -0.3, 0.5); lay(sound('~low'), music, t, g * 0.8, 2 ** ((n - 12) / 12), 0, 0.3) } }
  for (const [t, g] of [[0, 0.7], [2, 1], [4, 0.9], [6.5, 1], [8, 0.8], [9.5, 0.7], [11, 0.8], [12.5, 0.7], [14, 0.8], [15, 0.7], [15.5, 0.7], [16.5, 0.9], [18.5, 1.2], [20.5, 1], [22, 0.9], [24, 0.8], [25.25, 1.3], [26, 1.1], [28, 1.4]]) hit(t, g)
  chord(28, [-7, -3, 0, 5], 0.24); lay(sound('~bell'), music, 28, 0.3, 2 ** (5 / 12), 0, 0.6); lay(sound('crest'), music, 28.02, 0.3, 1, 0, 0.5); lay(sound('cheer'), music, 26, 0.34, 1, 0, 0.5)
  for (let i = 0; i < 4; i++) lay(sound(i % 2 ? 'tock' : 'tick'), music, 18.5 + i * 0.5, 1.0, 0.8, 0, 0.5); for (let i = 0; i < 5; i++) lay(sound(i % 2 ? 'tock' : 'tick'), music, 24 + i * 0.25, 0.7, 0.8 + i * 0.06, 0, 0.3)
  let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  for (const [t, d, g] of [[1.42, 0.7, 0.05], [6.5, 1, 0.06], [12.5, 0.8, 0.05], [14, 0.5, 0.05], [20.5, 1.4, 0.08], [25.25, 1.1, 0.11], [28, 0.9, 0.07]]) { const n = Math.round(d * RATE); let a = 0; let b = 0; for (let i = 0; i < n; i++) { const k = i / n; const f = 0.02 + 0.42 * k * k; a += f * (rnd() - a); b += f * (a - b); const v = b * g * 6 * k ** 2.4 * (n - i < 500 ? (n - i) / 500 : 1); const at = Math.round((t - d) * RATE) + i; if (at >= 0) { music[0][at] += v; music[1][at] += v } } }
  // ── the voices ──
  const pcm = (file, filter) => { const b = execFileSync(ffmpeg, ['-v', 'error', '-i', file, '-af', filter, '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1 << 28 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
  const even = x => { const w = RATE / 20 | 0; const r = []; for (let i = 0; i + w < x.length; i += w) { let e = 0; for (let j = 0; j < w; j++) e += x[i + j] ** 2; r.push(Math.sqrt(e / w)) } r.sort((a, b) => b - a); const loud = r.slice(0, Math.max(1, r.length * 0.4 | 0)).reduce((a, b) => a + b, 0) / Math.max(1, r.length * 0.4 | 0); return 0.17 / loud }
  const spoken = []; const cut = 'silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse'
  for (const [t, f, g, tempo] of SPEECH((k, take) => join(narrator, `${k}-${take}.mp3`))) { const deep = f.endsWith('.mp3'); const x = pcm(deep ? f : join(ruler, `${f}.mp3`), `${cut},atempo=${tempo}${deep ? ',equalizer=f=110:t=q:w=0.9:g=3,equalizer=f=3200:t=q:w=1:g=2.5,acompressor=threshold=-22dB:ratio=4:attack=4:release=120:makeup=3' : ',equalizer=f=3500:t=q:w=1:g=1.5'}`); lay(x, voice, t, even(x) * g, 1, 0, deep ? 0.22 : 0.08); spoken.push([t, t + x.length / RATE]); log(`${t.toFixed(2)}–${(t + x.length / RATE).toFixed(2)} ${f.replace(/.*[\\/]/, '')}`) }
  // Music and effects step back while somebody speaks.
  let duck = 1; for (let i = 0; i < N; i++) { const t = i / RATE; const on = spoken.some(([a, b]) => t > a - 0.06 && t < b); duck += ((on ? 0.36 : 1) - duck) * (on ? 0.0008 : 0.00012); for (const c of [0, 1]) { music[c][i] *= duck; sfx[c][i] *= 0.35 + 0.65 * duck; wet[c][i] *= 0.5 + 0.5 * duck } }
  const wav = (file, [l, r]) => { const b = Buffer.alloc(44 + l.length * 8); b.write('RIFF', 0); b.writeUInt32LE(36 + l.length * 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 8, 28); b.writeUInt16LE(8, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(l.length * 8, 40); for (let i = 0; i < l.length; i++) { b.writeFloatLE(l[i], 44 + i * 8); b.writeFloatLE(r[i], 48 + i * 8) } writeFileSync(file, b) }
  const dir = out.replace(/\.wav$/, '-parts'); mkdirSync(dir, { recursive: true }); for (const [k, b] of Object.entries({ music, sfx, wet, voice })) wav(join(dir, `${k}.wav`), b); wav(join(dir, 'hall.wav'), hallEcho())
  const p = k => ['-i', join(dir, `${k}.wav`)]; const graph = `[2][3]afir=dry=0:wet=1:gtype=none:irgain=1,volume=0.3[w];[0][1][w][4]amix=inputs=4:normalize=0,highpass=f=28,alimiter=limit=0.95:attack=2:release=80:level=0,afade=t=out:st=${long - 0.4}:d=0.4`
  execFileSync(ffmpeg, ['-y', '-v', 'error', ...p('music'), ...p('sfx'), ...p('wet'), ...p('hall'), ...p('voice'), '-filter_complex', graph, '-t', String(long), '-c:a', 'pcm_f32le', out])
}
