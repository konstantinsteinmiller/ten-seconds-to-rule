#!/usr/bin/env node
// Renders the five designs of every effect (designs.mjs): recordings and sampled instruments, layered, put in a small hall, brought to the
// loudness the game's own mix was balanced at, limited, and written as MP3 for the report and the game.
//   node tools/sound-lab/render.mjs [cue …]         (through the worker budget: it splits itself over the granted workers)
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { EFFECTS, RATE } from '../../src/game/audio/synth.ts'
import * as D from '../music/lib/dsp.mjs'
import { writeMidi } from '../music/lib/midi.mjs'
import { CACHE, DL, HERE as MUSIC, LIB, SFIZZ } from '../music/lib/paths.mjs'
import { readWav } from '../music/lib/wav.mjs'
import { CUES } from './designs.mjs'

const SR = 48000
const OUT = join(MUSIC, '..', 'sound-lab', 'out', 'sfx'); const WORK = join(CACHE, 'work', 'sfx')
mkdirSync(OUT, { recursive: true }); mkdirSync(WORK, { recursive: true })
export const LEAD = 0.25 // a loop is written with this much of itself before its start and after its end, as the music is

const vs = f => join(DL, 'vsco', f)
const choir = v => join(LIB, 'choir', `${v}_ah.sfz`)
const PROGRAM = { perc: vs('GM-StylePerc.sfz'), timp: vs('Timpani.sfz'), bells: vs('TubularBells.sfz'), glock: vs('Glockenspiel.sfz'), marimba: vs('Marimba.sfz'), harp: vs('Harp.sfz'), flute: vs('FluteSusVib.sfz'), lyre: join(LIB, 'cithara', 'Programs', '02-cithara_barbarica_finger.sfz'), lyreMute: join(LIB, 'cithara', 'Programs', '04-cithara_barbarica_finger_muted.sfz'), cbPizz: vs('ContrabassPizz.sfz'), cb: vs('ContrabassSusVB.sfz'), vcTrem: vs('CelloEnsTrem.sfz'), vlnSpic: vs('ViolinEnsSpic.sfz'), vcSpic: vs('CelloEnsSpic.sfz'), horn: vs('FHornStac.sfz'), hornSus: vs('FHornSus.sfz'), tbnSus: vs('TromboneSus.sfz'), tubaSus: vs('TubaSus.sfz'), tptSus: vs('TrumpetSus.sfz'), choirS: choir('S'), choirA: choir('A'), choirT: choir('T'), metal: join(LIB, 'court-metal.sfz'), brake: join(LIB, 'court-brake.sfz') }
writeFileSync(PROGRAM.brake, '<region> sample=../dl/vsco/Percussion/BrakeDrum1_Hammer_v3_Sum.wav key=60 pitch_keycenter=60 loop_mode=one_shot\n')

const heard = new Map()
function recording (file) {
  if (!heard.has(file)) {
    const p = join(LIB, file); if (!existsSync(p)) throw new Error(`no such recording: ${file}`)
    const r = spawnSync('ffmpeg', ['-v', 'error', '-i', p, '-t', '16', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 })
    if (r.status !== 0 || !r.stdout.length) throw new Error(`cannot read ${file}: ${r.stderr}`)
    heard.set(file, new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + (r.stdout.length & ~3))))
  }
  return heard.get(file)
}
function played (l) {
  if (!PROGRAM[l.inst]) throw new Error(`no instrument ${l.inst}`)
  const id = createHash('sha1').update(JSON.stringify([l.inst, l.notes, l.cc ?? 0])).digest('hex').slice(0, 16); const wav = join(WORK, `${id}.wav`)
  if (!existsSync(wav)) {
    const end = Math.max(...l.notes.map(n => n[1] + n[2])) + 2; const mid = join(WORK, `${id}.${process.pid}.mid`); const part = join(WORK, `${id}.${process.pid}.wav`)
    writeMidi(mid, { bpm: 60, notes: l.notes.map(([p, s, d, v]) => ({ p, s, d, v })), init: [...(l.cc ? [{ cc: 1, v: l.cc }] : []), ...(/lyre/.test(l.inst) ? [{ cc: 105, v: 0 }] : [])], endBeat: end, name: l.inst })
    const r = spawnSync(SFIZZ, ['--sfz', PROGRAM[l.inst], '--midi', mid, '--wav', part, '-s', String(SR), '-p', '64', '-q', '3'], { encoding: 'utf8' })
    if (r.status !== 0) throw new Error(`sfizz ${l.inst}: ${r.stderr.slice(-200)}`)
    renameSync(part, wav)
  }
  const { ch } = readWav(wav); const x = Float32Array.from(ch[0], (v, i) => (v + (ch[1]?.[i] ?? v)) / 2)
  if (!x.some(v => Math.abs(v) > 1e-4)) throw new Error(`${l.inst} is silent on ${JSON.stringify(l.notes)}`)
  return x
}

/** Faster or slower, higher or lower: windowed-sinc reading, with the cut-off lowered when it speeds up. */
function resample (x, rate) {
  if (rate === 1) return x.slice()
  const n = Math.floor(x.length / rate); const o = new Float32Array(n); const W = 16; const c = Math.min(1, 1 / rate)
  for (let i = 0; i < n; i++) { const p = i * rate; const k = Math.floor(p); let s = 0; for (let j = k - W + 1; j <= k + W; j++) { if (j < 0 || j >= x.length) continue; const d = p - j; const a = Math.PI * d; s += x[j] * (d === 0 ? c : Math.sin(a * c) / a) * (0.5 + 0.5 * Math.cos(Math.PI * d / W)) } o[i] = s }
  return o
}
const eq = (x, type, f, g, q = 0.707) => D.runBiquad(D.biquad(type, SR, f, q, g), x)
/** How loud it strikes the ear: the loudest `ms` of it, weighted like a loudness meter. */
function strike (x, sr, ms) {
  const y = Float32Array.from(x); D.runBiquad(D.biquad('highshelf', sr, 1500, 0.707, 4), y); D.runBiquad(D.biquad('hp', sr, 45, 0.6), y)
  const w = Math.min(y.length, Math.round(sr * ms / 1000)); let e = 0; let top = 0; for (let i = 0; i < y.length; i++) { e += y[i] ** 2 - (i >= w ? y[i - w] ** 2 : 0); if (i >= w - 1) top = Math.max(top, e) }
  return 10 * Math.log10(top / Math.round(sr * ms / 1000) + 1e-12)
}
const peakOf = x => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); return m }
const onset = (x, share) => { const t = peakOf(x) * share; return x.findIndex(v => Math.abs(v) > t) }

function layer (l) {
  let x = l.file ? recording(l.file) : played(l)
  if (l.from) x = x.slice(Math.round(l.from * SR))
  if (!l.in && !l.bell && !l.rev) x = x.slice(Math.max(0, onset(x, 0.03) - Math.round(0.002 * SR)))
  if (l.len) x = x.slice(0, Math.round(l.len * SR))
  x = resample(x, l.rate ?? 1); if (l.rev) x.reverse()
  for (const [k, f] of [['hp', l.hp ?? 40], ['lp', l.lp]]) if (f) for (const q of [0.5412, 1.3066]) eq(x, k, f, 0, q)
  const n = x.length; const a = Math.max(24, Math.round((l.in ?? 0.0005) * SR)); const z = Math.round(Math.min(n / SR * 0.5, l.out ?? (l.len ? 0.08 : 0.02)) * SR)
  for (let i = 0; i < n; i++) { let g = 1; if (i < a) g *= Math.sin(i / a * Math.PI / 2) ** 2; if (i > n - z) g *= Math.sin((n - i) / z * Math.PI / 2) ** 2; if (l.bell) { const t = i / n; g *= Math.sin((t < l.bell ? t / l.bell : (1 - t) / (1 - l.bell)) * Math.PI / 2) ** 2 } x[i] *= g }
  const level = 0.5 * 20 * Math.log10(peakOf(x)) + 0.5 * (strike(x, SR, 60) + 9); const g = D.dbToGain((l.db ?? 0) - level); for (let i = 0; i < n; i++) x[i] *= g
  return { x, at: Math.round((l.at ?? 0) * SR) }
}

const hall = (() => { const [l, r] = D.hallIR(SR, { rt: [1.5, 1.35, 0.95, 0.5], lenS: 2, preDelayMs: 12, seed: 21 }); const m = Float32Array.from(l, (v, i) => (v + r[i]) / 2); let e = 0; for (const v of m) e += v * v; return m.map(v => v / Math.sqrt(e)) })()
function design (cue, v) {
  const parts = v.layers.map(layer); const loop = !!cue.loop; const L = Math.round(cue.len * SR); const size = 1 << Math.ceil(Math.log2(Math.max(...parts.map(p => p.at + p.x.length)) + hall.length))
  const dry = new Float32Array(size); for (const p of parts) for (let i = 0; i < p.x.length; i++) dry[p.at + i] += p.x[i]
  let x = dry
  if (cue.hall) { const send = Float32Array.from(dry); eq(send, 'hp', 220); eq(send, 'lp', 5200); const wet = D.convolveCircular(send, hall); x = Float32Array.from(dry, (s, i) => s + wet[i] * cue.hall) }
  eq(x, 'highshelf', 7500, -2 + (cue.bright ?? 0)); eq(x, 'lp', 15000); eq(x, 'peak', 3400, -1, 0.9)
  if (loop) { // the last second is laid over the first, so the end runs into the beginning
    const f = SR; const y = x.slice(0, L); for (let i = 0; i < f; i++) { const t = i / f * Math.PI / 2; y[i] = x[i] * Math.sin(t) + x[L + i] * Math.cos(t) } x = y
  } else {
    x = x.slice(Math.max(0, onset(x, 0.015) - Math.round(0.001 * SR))).slice(0, L); const z = Math.round(cue.len * 0.35 * SR); const n = x.length
    for (let i = 0; i < z; i++) x[n - 1 - i] *= Math.sin(i / z * Math.PI / 2) ** 2
    for (let i = 0; i < 32; i++) x[i] *= i / 32
    let end = n - 1; const low = peakOf(x) * 0.0006; while (end > 0 && Math.abs(x[end]) < low) end--; x = x.slice(0, end + 1); const s = Math.min(480, x.length); for (let i = 0; i < s; i++) x[x.length - 1 - i] *= i / s
  }
  return x
}
/** The game's mix was balanced with the code-made effects; the recorded ones step into the same loudness. */
const wanted = id => strike(EFFECTS[id](), RATE, 120)
function finish (x, target) {
  let y = x; let g = target - strike(x, SR, 120)
  for (let k = 0; k < 4; k++) { y = Float32Array.from(x, v => v * D.dbToGain(g)); const other = Float32Array.from(y); const lim = D.limitTruePeak(y, other, SR, { ceilingDb: -1.5, lookMs: 1.5, releaseMs: 60 }); const miss = target - strike(y, SR, 120); if (Math.abs(miss) < 0.2 || lim.maxReductionDb > 5) break; g += miss }
  return y
}
function write (path, x, title, loop) {
  if (loop) { const a = Math.round(LEAD * SR); const L = x.length; x = Float32Array.from({ length: L + 2 * a }, (_, i) => x[((i - a) % L + L) % L]) }
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-ar', '44100', '-c:a', 'libmp3lame', '-q:a', '3', '-metadata', `title=${title}`, path], { input: Buffer.from(x.buffer, x.byteOffset, x.byteLength) }); if (r.status !== 0) throw new Error(String(r.stderr))
}

const ask = process.argv.slice(2).filter(a => !a.startsWith('--')); const cues = CUES.filter(c => !ask.length || ask.includes(c.id))
if (!process.env.SFX_CHILD && cues.length > 1) {
  const n = Math.min(cues.length, Number(process.env.WORKER_BUDGET_WORKERS) || 4); const groups = [...Array(n)].map((_, i) => cues.filter((_, k) => k % n === i).map(c => c.id))
  const codes = await Promise.all(groups.map(g => new Promise(done => spawn(process.execPath, ['--no-warnings', process.argv[1], ...g], { env: { ...process.env, SFX_CHILD: '1' }, stdio: 'inherit' }).on('close', done))))
  process.exitCode = codes.some(Boolean) ? 1 : 0
} else {
  for (const c of cues) {
    const target = wanted(c.id); const facts = []
    for (const [k, v] of c.make().entries()) {
      try {
        const x = finish(design(c, v), target); write(join(OUT, `${c.id}-${k}.mp3`), x, `${c.title}: ${v.name}`, c.loop)
        facts.push({ name: v.name, ms: Math.round(x.length / SR * 1000), peakDb: +(20 * Math.log10(peakOf(x))).toFixed(1), offDb: +(strike(x, SR, 120) - target).toFixed(1), startMs: +(onset(x, 0.05) / SR * 1000).toFixed(1), topMs: Math.round(x.reduce((m, s, i) => (Math.abs(s) > Math.abs(x[m]) ? i : m), 0) / SR * 1000), endDb: +(20 * Math.log10(peakOf(x.slice(-48)) + 1e-9)).toFixed(0) })
      } catch (e) { console.error(`${c.id} ${'ABCDE'[k]} ${v.name}: ${e.message}`); process.exitCode = 1 }
    }
    writeFileSync(join(OUT, `${c.id}.json`), JSON.stringify(facts)); console.log(`${c.id.padEnd(8)} ${facts.map(f => `${f.ms}ms pk${f.peakDb} off${f.offDb} on${f.startMs} top${f.topMs}`).join(' | ')}`)
  }
}
