// pnpm cinematic-trailer [--draft] [--mix-only] [--parts 4] — records the shots of film/shots.js in the running game, frame by
// frame, several at a time, mixes the sound and writes promotion/videos/ten-seconds-to-rule-cinematic-trailer.mp4.
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { open } from './film/render.mjs'

if (!process.execArgv.some(a => a.includes('strip-types'))) { const r = spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', ...process.argv.slice(1)], { stdio: 'inherit' }); process.exit(r.status ?? 1) }
const { mix } = await import('./film/mix.mjs'); const has = n => process.argv.includes(`--${n}`); const flag = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1] }
const ffmpeg = createRequire(import.meta.url)('ffmpeg-static'); const draft = has('draft'); const FPS = draft ? 30 : 60; const PORT = Number(flag('port', 2621)); const PARTS = Number(flag('parts', 4)); const only = flag('shots', '')
const work = `preview-videos/${draft ? 'draft' : 'trailer'}`; const out = draft ? `${work}/draft.mp4` : 'promotion/videos/ten-seconds-to-rule-cinematic-trailer.mp4'; mkdirSync(work, { recursive: true }); mkdirSync('promotion/videos', { recursive: true })
const narrator = 'tools/preview-video/voice/narrator'; const began = Date.now(); const since = () => `${((Date.now() - began) / 1000).toFixed(0)} s`

const encode = file => { const p = spawn(ffmpeg, ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', draft ? 'mjpeg' : 'png', '-i', '-', '-c:v', 'libx264', '-preset', draft ? 'veryfast' : 'medium', '-crf', draft ? '23' : '15', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-threads', '2', '-video_track_timescale', '15360', file], { stdio: ['pipe', 'inherit', 'inherit'] }); return p }
const film = async () => {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' }); let died = false; server.on('exit', () => { died = true })
  try {
    for (let i = 0; ; i++) { if (died) throw new Error(`port ${PORT} is taken`); try { if (/Ten Seconds to Rule/.test(await (await fetch(`http://127.0.0.1:${PORT}/`)).text())) break } catch { /* not up yet */ } if (i > 120) throw new Error('the dev server does not answer'); await new Promise(r => setTimeout(r, 250)) }
    const { SHOTS } = await (async () => { const w = await open({ port: PORT, width: 320, height: 180, dpr: 1 }); const SHOTS = await w.page.evaluate(() => window.shots.map(s => ({ id: s.id, long: s.long }))); await w.browser.close(); return { SHOTS } })()
    let t = 0; const list = SHOTS.map((s, i) => { const q = { ...s, i, from: t }; t += s.long; return q }); const long = t; const todo = list.filter(s => !only || only.split(',').includes(s.id)).sort((a, b) => b.long - a.long)
    await Promise.all(Array.from({ length: PARTS }, async () => {
      let w = null; for (let s; (s = todo.shift());) {
        w ??= await open({ port: PORT, width: 960, height: 540, dpr: draft ? 1 : 2 }); const cdp = await w.page.context().newCDPSession(w.page); const enc = encode(join(work, `${s.id}.mp4`)); const n = Math.round((s.from + s.long) * FPS) - Math.round(s.from * FPS)
        await w.page.evaluate(([i, from]) => { window.film.cues = []; window.film.begin(window.shots[i], from) }, [s.i, s.from])
        for (let k = 0; k < n; k++) { if (k) await w.page.evaluate(dt => window.film.tick(dt), 1 / FPS); const { data } = await cdp.send('Page.captureScreenshot', draft ? { format: 'jpeg', quality: 88 } : { format: 'png', optimizeForSpeed: true, clip: { x: 0, y: 0, width: 960, height: 540, scale: 2 } }); const picture = Buffer.from(data, 'base64'); if (!draft && !k && picture.readUInt32BE(16) !== 1920) throw new Error(`the capture is ${picture.readUInt32BE(16)} wide, not 1920`); if (!enc.stdin.write(picture)) await once(enc.stdin, 'drain') }
        enc.stdin.end(); await once(enc, 'exit'); writeFileSync(join(work, `${s.id}.json`), JSON.stringify(await w.page.evaluate(() => window.film.cues))); writeFileSync(join(work, `${s.id}.events.json`), JSON.stringify(await w.page.evaluate(() => window.film.events.map(([t, k, e]) => [t, k, e?.grade ?? e?.kind ?? ''])))); if (w.errors.length) throw new Error(w.errors[0]); console.log(`${s.id}: ${n} frames, ${since()}`); await cdp.detach()
      } await w?.browser.close()
    })); writeFileSync(join(work, 'list.json'), JSON.stringify({ list, long }))
  } finally { if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(server.pid), '/T', '/F'], { stdio: 'ignore' }); else server.kill() }
}
if (!has('mix-only')) await film()
const { list, long } = JSON.parse(readFileSync(join(work, 'list.json'), 'utf8')); const cues = list.flatMap(s => JSON.parse(readFileSync(join(work, `${s.id}.json`), 'utf8'))); writeFileSync(join(work, 'list.txt'), list.map(s => `file '${s.id}.mp4'`).join('\n'))
if (!existsSync(narrator)) throw new Error(`${narrator} is missing: run narrator.mjs first`)
const wav = join(work, 'sound.wav'); mix({ cues, long, out: wav, ffmpeg, narrator, ruler: 'tools/preview-video/voice' })
const measure = f => { const r = spawnSync(ffmpeg, ['-hide_banner', '-nostats', '-i', f, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr; const at = re => Number(r.slice(r.lastIndexOf('Summary')).match(re)?.[1]); return { I: at(/I:\s+(-?[\d.]+)/), TP: at(/Peak:\s+(-?[\d.]+)/), LRA: at(/LRA:\s+(-?[\d.]+)/) } }
// Two passes: under 50 MB, with most of it spent where most happens.
if (!draft) execFileSync(ffmpeg, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', join(work, 'list.txt'), '-an', '-c:v', 'libx264', '-preset', 'slow', '-b:v', '12200k', '-maxrate', '40M', '-bufsize', '40M', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-threads', '10', '-pass', '1', '-passlogfile', join(work, 'pass'), '-f', 'null', '-'])
const raw = measure(wav); const gain = -13.7 - raw.I; execFileSync(ffmpeg, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', join(work, 'list.txt'), '-i', wav, '-map', '0:v', '-map', '1:a', ...(draft ? ['-c:v', 'copy'] : ['-c:v', 'libx264', '-preset', 'slow', '-b:v', '12200k', '-maxrate', '40M', '-bufsize', '40M', '-pass', '2', '-passlogfile', join(work, 'pass'), '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-threads', '10']), '-af', `volume=${gain.toFixed(2)}dB,aresample=192000,alimiter=limit=0.78:attack=1.5:release=60:level=0,aresample=48000`, '-c:a', 'aac', '-b:a', '320k', '-t', String(long), '-movflags', '+faststart', out])
console.log(out, `${long} s`, measure(out), since())
