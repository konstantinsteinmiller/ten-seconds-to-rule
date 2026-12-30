// The trailer's sound: every effect the shots asked for and the music, from the recordings the game itself plays
// (public/audio), the narrator and the ruler on top. Run with --experimental-strip-types.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { hallEcho, RATE } from '../../../src/game/audio/synth.ts'

const BEAT = 25 / 60
/** The music's run-up before its first bar. */
const LEAD = Number(readFileSync('src/game/audio/music.ts', 'utf8').match(/\bLEAD = ([\d.]+)/)?.[1]); if (!(LEAD >= 0)) throw new Error('no LEAD in music.ts')
/** The fight's track, cut to the film: [from beat, to beat, first bar of the track, gain]. Its quiet bars lie under the ruler and the clock. */
const SCORE = [[0, 10, 0, 1], [10, 16, 6, 1.25], [16, 27, 18, 1], [27, 46, 11, 1], [46, 58, 29, 1.05]]
/** The fanfare begins with the last blow; its great chord, three seconds in, is the name. */
const BLOW = 58 * BEAT + 70 / 60; const NAME = BLOW + 3
/** Who speaks: [seconds, file, gain, tempo]. */
export const SPEECH = n => [[0.12, n('crown', 3), 1, 1.08], [10 * BEAT + 0.16, 'nine', 0.95, 1], [16 * BEAT + 0.04, n('enemies', 1), 1, 1.12], [27 * BEAT + 0.05, 'horns', 0.95, 1], [35 * BEAT + 0.05, n('verbs', 1), 1, 1], [46 * BEAT + 0.05, n('clock', 2), 1.1, 1], [58 * BEAT + 0.12, 'time', 1, 1], [BLOW + 1.02, n('rule', 2), 1, 1.1], [NAME + 0.42, 'next', 0.95, 1]]

export const mix = ({ cues, long, out, ffmpeg, narrator, ruler, log = console.log }) => {
  const N = Math.ceil((long + 0.02) * RATE); const bus = () => [new Float32Array(N), new Float32Array(N)]; const music = bus(); const sfx = bus(); const wet = bus(); const voice = bus()
  const read = (file, channels) => { const b = execFileSync(ffmpeg, ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', String(channels), '-ar', String(RATE), '-'], { maxBuffer: 1 << 28 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
  // As in the game: a blow sounds at once, without the silence an encoder puts in front.
  const cache = new Map(); const sound = k => { if (!cache.has(k)) { const f = `public/audio/sfx/${k}.mp3`; if (!existsSync(f)) throw new Error(`${f} is missing`); const x = read(f, 1); let i = 0; while (i < x.length && Math.abs(x[i]) < 0.002) i++; cache.set(k, x.subarray(Math.max(0, i - 24))) } return cache.get(k) }
  const lay = (x, to, at, gain, rate = 1, pan = 0, send = 0) => {
    const from = Math.round(at * RATE); const n = Math.min(Math.floor(x.length / rate), N - from); const l = gain * Math.min(1, 1 - pan); const r = gain * Math.min(1, 1 + pan)
    for (let i = Math.max(0, -from); i < n; i++) { const p = i * rate; const a = p | 0; const f = p - a; const v = x[a] * (1 - f) + (x[a + 1] ?? 0) * f; to[0][from + i] += v * l; to[1][from + i] += v * r; if (send) { wet[0][from + i] += v * l * send; wet[1][from + i] += v * r * send } }
  }
  for (const c of cues) lay(sound(c.name), sfx, c.t, c.gain * 0.52, c.rate, c.pan * 0.8, c.wet)
  // ── the music ──
  const strip = (x, start, at, to, gain, fade, send = 0) => { const a = Math.round(at * RATE); const n = Math.min(N - a, Math.round((to - at + fade) * RATE), x.length / 2 - Math.round(start * RATE)); const s0 = Math.round(start * RATE); const f = Math.round(fade * RATE); for (let i = 0; i < n; i++) { const g = gain * Math.min(1, i / 180) * Math.min(1, (n - i) / f); for (const c of [0, 1]) { const v = (x[(s0 + i) * 2 + c] ?? 0) * g; music[c][a + i] += v; if (send && i > n - f - RATE * 0.4) wet[c][a + i] += v * send } } }
  const track = read('public/audio/music/boss.mp3', 2); SCORE.forEach(([a, b, bar, g], i) => { const last = i === SCORE.length - 1; strip(track, LEAD + bar * 4 * BEAT, a * BEAT, b * BEAT, 1.05 * g, last ? 0.12 : 0.03, last ? 0.5 : 0) })
  strip(read('public/audio/music/win.mp3', 2), 0, BLOW, long, 1.45, 0.02)
  // ── what the film adds: a blow on the great cuts, a swell before them, the clock ──
  const hit = (t, g = 1) => { lay(sound('war'), sfx, t, 0.42 * g, 0.9, 0, 0.3); lay(sound('slam'), sfx, t, 0.24 * g, 0.8, 0, 0.35) }
  const swell = (() => { const x = sound('slam'); return Float32Array.from(x).reverse() })(); const rise = (t, g) => lay(swell, sfx, t - swell.length / RATE, g, 1, 0, 0.25)
  for (const [b, g] of [[0, 0.7], [5, 0.9], [16, 1], [20, 0.7], [23, 0.6], [31, 0.7], [35, 0.6], [41, 0.8], [46, 1], [53, 0.8]]) hit(b * BEAT, g)
  hit(BLOW, 1.2); hit(NAME, 1.25); for (const [t, g] of [[16 * BEAT, 0.2], [41 * BEAT, 0.16], [53 * BEAT, 0.22], [BLOW, 0.34], [NAME, 0.2]]) rise(t, g)
  lay(sound('crest'), sfx, NAME + 0.02, 0.4, 1, 0, 0.5); lay(sound('cheer'), sfx, BLOW + 0.75, 0.75, 1, 0, 0.3)
  lay(sound('creak'), sfx, 38 * BEAT - 0.05, 2.2, 1.1, 0.1, 0.2); for (let i = 0; i < 5; i++) lay(sound('coin'), sfx, 38 * BEAT + 0.34 + i * 0.13, 0.55, 0.92 + (i * 0.37 % 0.3), 0.2 - i * 0.1, 0.3)
  for (let i = 0; i < 4; i++) lay(sound(i % 2 ? 'tock' : 'tick'), sfx, (46 + i) * BEAT, 0.85, 0.85, 0, 0.5); for (let i = 0; i < 6; i++) { const t = 58 * BEAT + (i * 70) / 60 / 6; lay(sound(i % 2 ? 'tock' : 'tick'), sfx, t, 0.6 + i * 0.05, 0.85 + i * 0.05, 0, 0.4) }
  // ── the voices ──
  const pcm = (file, filter) => { const b = execFileSync(ffmpeg, ['-v', 'error', '-i', file, '-af', filter, '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1 << 28 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
  const even = x => { const w = RATE / 20 | 0; const r = []; for (let i = 0; i + w < x.length; i += w) { let e = 0; for (let j = 0; j < w; j++) e += x[i + j] ** 2; r.push(Math.sqrt(e / w)) } r.sort((a, b) => b - a); const loud = r.slice(0, Math.max(1, r.length * 0.4 | 0)).reduce((a, b) => a + b, 0) / Math.max(1, r.length * 0.4 | 0); return 0.17 / loud }
  const spoken = []; const cut = 'silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse'
  for (const [t, f, g, tempo] of SPEECH((k, take) => join(narrator, `${k}-${take}.mp3`))) { const deep = f.endsWith('.mp3'); const x = pcm(deep ? f : join(ruler, `${f}.mp3`), `${cut},atempo=${tempo}${deep ? ',equalizer=f=110:t=q:w=0.9:g=3,equalizer=f=3200:t=q:w=1:g=2.5,acompressor=threshold=-22dB:ratio=4:attack=4:release=120:makeup=3' : ',equalizer=f=3500:t=q:w=1:g=1.5'}`); lay(x, voice, t, even(x) * g, 1, 0, deep ? 0.22 : 0.08); spoken.push([t, t + x.length / RATE]); log(`${t.toFixed(2)}–${(t + x.length / RATE).toFixed(2)} ${f.replace(/.*[\\/]/, '')}`) }
  // Music and effects step back while somebody speaks.
  let duck = 1; for (let i = 0; i < N; i++) { const t = i / RATE; const on = spoken.some(([a, b]) => t > a - 0.06 && t < b); duck += ((on ? 0.5 : 1) - duck) * (on ? 0.0008 : 0.00012); for (const c of [0, 1]) { music[c][i] *= duck; sfx[c][i] *= 0.35 + 0.65 * duck; wet[c][i] *= 0.5 + 0.5 * duck } }
  const wav = (file, [l, r]) => { const b = Buffer.alloc(44 + l.length * 8); b.write('RIFF', 0); b.writeUInt32LE(36 + l.length * 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 8, 28); b.writeUInt16LE(8, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(l.length * 8, 40); for (let i = 0; i < l.length; i++) { b.writeFloatLE(l[i], 44 + i * 8); b.writeFloatLE(r[i], 48 + i * 8) } writeFileSync(file, b) }
  const dir = out.replace(/\.wav$/, '-parts'); mkdirSync(dir, { recursive: true }); for (const [k, b] of Object.entries({ music, sfx, wet, voice })) wav(join(dir, `${k}.wav`), b); wav(join(dir, 'hall.wav'), hallEcho())
  const p = k => ['-i', join(dir, `${k}.wav`)]; const graph = `[2][3]afir=dry=0:wet=1:gtype=none:irgain=1,volume=0.3[w];[0][1][w][4]amix=inputs=4:normalize=0,highpass=f=28,alimiter=limit=0.95:attack=2:release=80:level=0,afade=t=out:st=${long - 0.3}:d=0.3`
  execFileSync(ffmpeg, ['-y', '-v', 'error', ...p('music'), ...p('sfx'), ...p('wet'), ...p('hall'), ...p('voice'), '-filter_complex', graph, '-t', String(long), '-c:a', 'pcm_f32le', out])
}
