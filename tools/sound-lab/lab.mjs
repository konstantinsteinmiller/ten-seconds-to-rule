#!/usr/bin/env node
// The sound lab: a page to listen to the three versions of each track and the five designs of each effect, and to choose. The choice is
// kept in picks.json next to this file, and "Use these in the game" (or `install`) puts the chosen files where the game looks for them.
//   node tools/sound-lab/lab.mjs serve [music|sfx] [--no-open]     the page, on this machine only
//   node tools/sound-lab/lab.mjs install                           picks.json → public/audio/music and public/audio/sfx
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { copyFileSync, createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { EFFECTS, RATE } from '../../src/game/audio/synth.ts'
import { CUES } from './designs.mjs'

const HERE = dirname(fileURLToPath(import.meta.url)); const ROOT = join(HERE, '..', '..'); const OUT = join(HERE, 'out'); const PICKS = join(HERE, 'picks.json')
const { MASTERS } = await import('../music/lib/paths.mjs')
const json = p => JSON.parse(readFileSync(p, 'utf8'))
const TRACKS = [['play', 'Normal play', 'the oath, rulings, the chest, the coronation and the trials'], ['boss', 'The fight', 'the clash or the lists, the verdict and the finisher']]
/** What is recommended until somebody has listened: picks.json only holds what was chosen, `advice` fills the rest. */
const { ADVICE } = await import('./advice.mjs')
const chosen = () => { const p = existsSync(PICKS) ? json(PICKS) : {}; return { music: { ...ADVICE.music, ...p.music }, sfx: { ...Object.fromEntries(CUES.map(c => [c.id, ADVICE.sfx[c.id] ?? 0])), ...p.sfx } } }
const clean = p => { const music = {}; const sfx = {}; for (const [slot] of TRACKS) if (/^[abc]$/.test(p?.music?.[slot] ?? '')) music[slot] = p.music[slot]; for (const c of CUES) { const v = p?.sfx?.[c.id]; if (v === 'code' || (Number.isInteger(v) && v >= 0 && v < 5)) sfx[c.id] = v } return { music, sfx } }

function install () {
  const pick = chosen(); const to = join(ROOT, 'public', 'audio'); mkdirSync(join(to, 'music'), { recursive: true }); mkdirSync(join(to, 'sfx'), { recursive: true }); let bytes = 0
  const put = (from, name) => { copyFileSync(from, join(to, name)); bytes += statSync(from).size }
  for (const [slot] of TRACKS) put(join(OUT, 'music', 'audio', `${slot}-${pick.music[slot]}.mp3`), `music/${slot}.mp3`)
  for (const s of ['win', 'loss', 'iron']) put(join(OUT, 'music', 'audio', `sting-${s}.mp3`), `music/${s}.mp3`)
  const code = CUES.filter(c => pick.sfx[c.id] === 'code').map(c => c.id)
  for (const c of CUES) if (!code.includes(c.id)) put(join(OUT, 'sfx', `${c.id}-${pick.sfx[c.id]}.mp3`), `sfx/${c.id}.mp3`)
  // The game asks only for what is there, so a sound left to the code is no failed request.
  writeFileSync(join(ROOT, 'src', 'game', 'audio', 'recorded.ts'), `import type { EffectName } from './synth'\n\n/** Effects that stay code-made; every other one has a recording in public/audio/sfx. Written by tools/sound-lab (install). */\nexport const CODE_MADE: readonly EffectName[] = [${code.map(c => `'${c}'`).join(', ')}]\n`)
  return `Installed: ${pick.music.play.toUpperCase()} for play, ${pick.music.boss.toUpperCase()} for the fight, ${CUES.length - code.length} effects (${(bytes / 1e6).toFixed(1)} MB).`
}

const facts = () => ({
  tracks: TRACKS.map(([slot, title, when]) => ({ slot, title, when, advice: ADVICE.music[slot], versions: ['a', 'b', 'c'].map(v => { const s = json(join(MASTERS, `${slot}-${v}.stats.json`)); return { v, name: s.name, note: s.note, bpm: s.bpm, seconds: s.seconds, lufs: s.decoded.lufs, peak: s.decoded.truePeakDb, mb: +(s.bytes / 1e6).toFixed(2) } }) })),
  stings: ['win', 'loss', 'iron'].map(id => { const s = json(join(MASTERS, `sting-${id}.stats.json`)); return { id, name: s.name, note: s.note, seconds: s.seconds } }),
  cues: CUES.map(c => ({ id: c.id, group: c.group, title: c.title, when: c.when, loop: !!c.loop, advice: ADVICE.sfx[c.id] ?? 0, names: json(join(OUT, 'sfx', `${c.id}.json`)).map(f => f.name) })),
  picks: existsSync(PICKS) ? json(PICKS) : { music: {}, sfx: {} }
})

/** The game's code-made sound, worked out here to compare with. */
const wav = x => { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2); return b }

const [verb, tab = ''] = process.argv.slice(2)
if (verb === 'install') console.log(install())
else if (verb === 'serve') {
  const token = randomBytes(8).toString('hex')
  const server = createServer((q, a) => {
    const url = new URL(q.url, 'http://x'); const say = (code, type, body) => { a.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); a.end(body) }
    if (q.headers.host !== `127.0.0.1:${server.address().port}`) return say(403, 'text/plain', 'no')
    if (q.method === 'POST') { // only the page itself may save: it knows the token
      if (q.headers['x-lab'] !== token) return say(403, 'text/plain', 'no')
      let b = ''; q.on('data', d => { b += d; if (b.length > 1e5) q.destroy() }); q.on('end', () => { try { writeFileSync(PICKS, JSON.stringify(clean(JSON.parse(b)), null, 1) + '\n'); say(200, 'text/plain', url.pathname === '/install' ? install() : 'Saved.') } catch (e) { say(500, 'text/plain', `Not saved: ${e.message}`) } }); return
    }
    if (url.pathname === '/') return say(200, 'text/html; charset=utf-8', readFileSync(join(HERE, 'page.html'), 'utf8').replace('"@DATA@"', JSON.stringify({ ...facts(), token }).replaceAll('<', '\\u003c')))
    const old = /^\/old\/([a-z0-9]+)$/.exec(url.pathname)?.[1]
    if (old && Object.hasOwn(EFFECTS, old)) return say(200, 'audio/wav', wav(EFFECTS[old]()))
    const m = /^\/(music\/audio|sfx)\/([a-z0-9-]+\.mp3)$/.exec(url.pathname); const f = m && join(OUT, m[1], m[2])
    if (!f || !existsSync(f)) return say(404, 'text/plain', 'not here')
    a.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': statSync(f).size, 'cache-control': 'no-store' }); createReadStream(f).pipe(a)
  })
  server.listen(Number(process.env.LAB_PORT) || 0, '127.0.0.1', () => {
    const at = `http://127.0.0.1:${server.address().port}/#${tab}`; console.log(`Sound lab: ${at}\nStop it with Ctrl+C.`)
    if (!process.argv.includes('--no-open')) spawn(process.platform === 'win32' ? 'explorer' : process.platform === 'darwin' ? 'open' : 'xdg-open', [at], { detached: true, stdio: 'ignore' }).unref()
  })
} else console.log('lab.mjs serve [music|sfx] | install')
