// The ruler's voice for the trailer: node tools/preview-video/voice.mjs [--takes 6] [--only regex] [--redesign]
// One young voice is designed once (Qwen3 VoiceDesign) and cloned for every line (Chatterbox), read back by Whisper;
// the best take gets the hall round it. The files stay out of the game: only the trailer uses them.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : (process.argv[i + 1] ?? true) }
const TAKES = Number(arg('takes', 6)); const only = new RegExp(arg('only', '.'))
const WORK = resolve('vo-work/ruler'); const OUT = resolve('tools/preview-video/voice')
const RUN = join(homedir(), '.claude/skills/voice-over-pipeline/templates/tools/voice/py')
const py = engine => join(homedir(), '.vo-venvs', engine, 'Scripts/python.exe')
mkdirSync(join(WORK, 'raw'), { recursive: true }); mkdirSync(OUT, { recursive: true })

export const LINES = {
  nine: { text: 'Ten seconds? I only need nine.', tone: 'cheeky', max: 2.6 },
  crown: { text: 'You want my crown? Come and get it!', tone: 'excited', max: 2.6 },
  helmet: { text: 'Hold on to your helmet!', tone: 'excited', max: 1.8 },
  horns: { text: 'Nice horns! They will look great over my throne.', tone: 'cheeky', max: 3.0 },
  blink: { text: 'Blink, and you miss it.', tone: 'cheeky', max: 1.9 },
  time: { text: 'Your time is up!', tone: 'shout', max: 1.5 },
  next: { text: 'Who is next?', tone: 'cheeky', max: 1.4 },
}

const run = (engine, name, jobs) => {
  const inFile = join(WORK, `${name}.jobs.json`); const outFile = join(WORK, `${name}.results.json`)
  writeFileSync(inFile, JSON.stringify({ jobs }))
  const r = spawnSync(py(engine), [join(RUN, `run_${name}.py`), inFile, outFile], { stdio: ['ignore', 'inherit', 'ignore'], env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
  if (r.status !== 0) throw new Error(`${name} ended with ${r.status}`)
  return JSON.parse(readFileSync(outFile, 'utf8')).results
}

const REF = join(WORK, 'ruler-ref.wav')
if (!existsSync(REF) || process.argv.includes('--redesign')) run('qwen', 'qwen', [{
  id: 'ref', mode: 'design', lang: 'en', seed: 2024, out: REF,
  text: 'So this is the throne? I like it! Bit big for me, but I will grow into it. Now then, who wants to argue with the crown today? Anyone? Come on, I have got ten whole seconds!',
  description: 'A cocky, quick-witted young hero, a young man of about nineteen with a bright, energetic tenor. Playful, brave and very sure of himself, a grin in the voice. British accent, crisp and lively, clean studio recording, natural human voice.',
}])

const keys = Object.keys(LINES).filter(k => only.test(k))
const seedOf = (k, t) => [...k].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 100000, 11) + t * 1013
const raw = (k, t) => join(WORK, 'raw', `${k}.${t}.wav`)
const takes = keys.flatMap(k => Array.from({ length: TAKES }, (_, t) => ({ k, t })))
const missing = takes.filter(({ k, t }) => !existsSync(raw(k, t)) || process.argv.includes('--redesign'))
if (missing.length) run('chatterbox', 'chatterbox', missing.map(({ k, t }) => ({ id: `${k}.${t}`, mode: 'clone', lang: 'en', text: LINES[k].text, tone: LINES[k].tone, ref_wav: REF, seed: seedOf(k, t), out: raw(k, t) })))

const heard = Object.fromEntries(run('whisper', 'whisper', takes.map(({ k, t }) => ({ id: `${k}.${t}`, wav: raw(k, t), lang: 'en', prompt: 'The young ruler speaks.' }))).map(r => [r.id, r.text]))
const words = s => s.toLowerCase().replace(/'ll/g, ' will').replace(/'s/g, ' is').replace(/10/g, 'ten').replace(/9/g, 'nine').replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean)
const distance = (a, b) => { const d = b.map((_, j) => j + 1); let p; a.forEach((x, i) => { p = i; let left = i + 1; b.forEach((y, j) => { const v = Math.min(d[j] + 1, left + 1, p + (x === y ? 0 : 1)); p = d[j]; d[j] = left = v }) }); return b.length ? d[b.length - 1] : a.length }
const trim = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse'
/** Length without the silence round it, and how much the voice moves in loudness: a flat take is a dull one. */
const listen = f => { const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-af', trim, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], { maxBuffer: 1 << 26 }); const x = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length >> 1); const lv = []; for (let i = 0; i + 800 < x.length; i += 800) { let e = 0; for (let j = 0; j < 800; j++) e += x[i + j] ** 2; lv.push(10 * Math.log10(e / 800 + 1)) } const m = lv.reduce((a, b) => a + b, 0) / lv.length; return { s: x.length / 16000, life: Math.sqrt(lv.reduce((a, b) => a + (b - m) ** 2, 0) / lv.length) } }

const report = []
for (const k of keys) {
  const all = Array.from({ length: TAKES }, (_, t) => { const { s, life } = listen(raw(k, t)); const errors = distance(words(heard[`${k}.${t}`] ?? ''), words(LINES[k].text)); return { t, s, life, errors, score: errors * 3 + Math.max(0, s - LINES[k].max) * 3 - life * 0.05 } }).sort((a, b) => a.score - b.score)
  const best = all[0]; const tempo = Math.min(1.12, Math.max(1, best.s / LINES[k].max))
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', raw(k, best.t), '-af', `${trim},highpass=f=95,equalizer=f=3600:t=q:w=1.2:g=2.5,acompressor=threshold=-20dB:ratio=3:attack=5:release=110:makeup=2,apad=pad_dur=0.4,aecho=0.9:0.7:41|73|127:0.12|0.08|0.05,atempo=${tempo.toFixed(3)},loudnorm=I=-16:TP=-1.5:LRA=8,aresample=44100`, '-ac', '1', '-c:a', 'libmp3lame', '-q:a', '3', join(OUT, `${k}.mp3`)])
  report.push({ key: k, take: best.t, seconds: +(best.s / tempo).toFixed(2), errors: best.errors, life: +best.life.toFixed(1), heard: heard[`${k}.${best.t}`] })
}
for (const r of report) console.log(JSON.stringify(r))
