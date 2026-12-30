#!/usr/bin/env node
// Checks the finished MP3s from the outside: FFmpeg's own loudness meter, and the turn of every loop the way the player makes it
// (LEAD → LEAD + length). Exit code 1 when one of them misses the mark.
//   node tools/music/verify.mjs
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { MASTERS, REPORT } from './lib/paths.mjs'

const SR = 48000; const LEAD = Math.round(0.25 * SR); const bad = []; const rows = []
for (const f of readdirSync(join(REPORT, 'audio')).filter(x => x.endsWith('.mp3')).sort()) {
  const id = f.replace('.mp3', ''); const path = join(REPORT, 'audio', f); if (!existsSync(join(MASTERS, `${id}.stats.json`))) { bad.push(`${id}: no stats`); continue }
  const st = JSON.parse(readFileSync(join(MASTERS, `${id}.stats.json`), 'utf8')); const L = st.samples
  const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', path, '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 29 }).stdout; const all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~7)))
  const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr; const sum = log.slice(log.lastIndexOf('Summary:')); const num = re => Number((re.exec(sum) || [])[1])
  const row = { id, name: st.name, LUFS: num(/I:\s+(-?[\d.]+) LUFS/), LRA: num(/LRA:\s+(-?[\d.]+) LU/), peakDbTP: num(/Peak:\s+(-?[\d.]+) dBFS/), seconds: +(L / SR).toFixed(2), MB: +(st.bytes / 1e6).toFixed(2) }
  if (Math.abs(row.LUFS + 16) > 0.6) bad.push(`${id}: ${row.LUFS} LUFS`); if (row.peakDbTP > -1) bad.push(`${id}: peak ${row.peakDbTP} dBTP`)
  if (!st.once) {
    // The jump at the turn against all the steps from sample to sample in the piece, and the 20 ms on both sides against each other.
    const at = i => all[i * 2] + all[i * 2 + 1]; const jump = Math.abs(at(LEAD) - at(LEAD + L - 1)); const steps = []; for (let i = LEAD; i < LEAD + L - 1; i += 7) steps.push(Math.abs(at(i + 1) - at(i))); steps.sort((a, b) => a - b)
    row.jumpPct = Math.round(steps.filter(s => s < jump).length / steps.length * 100)
    // What the player leaves at LEAD + L must be what it finds at LEAD: the copy behind the end and the start itself.
    let d = 0; let e = 0; for (let i = 0; i < Math.round(0.2 * SR); i++) { d += (at(LEAD + i) - at(LEAD + L + i)) ** 2; e += at(LEAD + i) ** 2 } row.turnErrorDb = +(10 * Math.log10(d / (e + 1e-12))).toFixed(1)
    // The quietest 50 ms: no hole in the loop.
    let low = 0; for (let i = LEAD; i + 2400 < LEAD + L; i += 2400) { let s = 0; for (let k = 0; k < 2400; k += 2) s += at(i + k) ** 2; low = Math.min(low, 10 * Math.log10(s / 4800 + 1e-12)) } row.quietestDb = +low.toFixed(0)
    if (L !== 60 * SR) bad.push(`${id}: ${L / SR} s`); if (row.jumpPct > 99) bad.push(`${id}: a click at the turn`); if (row.turnErrorDb > -8) bad.push(`${id}: the turn does not match`)
  }
  rows.push(row)
}
console.table(rows); if (bad.length) { console.error(bad.join('\n')); process.exitCode = 1 } else console.log('All pieces pass.')
