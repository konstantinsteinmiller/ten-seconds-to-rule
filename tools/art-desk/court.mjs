#!/usr/bin/env node
// node tools/art-desk/court.mjs [--only id,id] [--list]: paints the game's UI on the Art Desk's Gemini window, one sheet a job, into art-sheets/painted/<id>.png.
// A sheet that is there is skipped: delete it (or move it away) to have it painted again. Stops by itself at Gemini's limit; start it again later and it goes on.
// Then: node tools/art-desk/cut.mjs. What is painted and what is still drawn by code: ui-todo.md.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { SHEETS as UI } from './sheets.mjs'
import { COVERS } from './covers.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'); const args = process.argv.slice(2); const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null
/** --covers: the promotion art instead of the UI */
const SHEETS = args.includes('--covers') ? COVERS : UI
const out = join(ROOT, 'art-sheets/painted'); mkdirSync(out, { recursive: true })
const file = id => ['png', 'jpg'].map(e => join(out, `${id}.${e}`)).find(existsSync)
export const jobs = () => Object.entries(SHEETS).filter(([id]) => !only || only.includes(id))
if (args.includes('--list')) { for (const [id] of jobs()) console.log(file(id) ? 'painted ' : 'to paint', id); process.exit(0) }
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { loadConfig } = await import('./config.mjs'); const { Gemini } = await import('./gemini.mjs'); const { ledger } = await import('./usage.mjs')
  const g = loadConfig(ROOT).gemini; const count = ledger(g.usageFile); const gemini = new Gemini({ root: ROOT, ...g, log: (l, k) => console.log(`  [gemini${k ? ` ${k}` : ''}] ${l}`) })
  let first = true; let failed = 0
  for (const [id, s] of jobs()) {
    if (file(id)) continue
    const refs = (s.refs ?? []).map(r => (r.includes('/') ? join(ROOT, r) : file(r))); if (refs.some(r => !r || !existsSync(r))) { console.log(`- ${id}: waits for ${s.refs.join(', ')}`); continue }
    if (count.usedToday() >= g.dailyCap) { console.log('daily cap reached: stop'); break }
    if (!first) await new Promise(r => setTimeout(r, (g.gapSeconds + Math.random() * g.jitterSeconds) * 1000)); first = false
    console.log(`▶ ${id}`)
    for (let n = 0; n <= g.retries; n++) {
      try { const { bytes } = await gemini.paint({ refFile: refs.at(-1), styleFiles: refs.slice(0, -1), prompt: s.prompt, timeoutMs: g.timeoutSeconds * 1000 }); count.countGeneration(); writeFileSync(join(out, `${id}.${bytes[0] === 0xff ? 'jpg' : 'png'}`), bytes); console.log(`✔ ${id} ${(bytes.length / 1024).toFixed(0)} kB`); failed = 0; break } catch (e) {
        if (e.counted) count.countGeneration(); console.log(`✘ ${id} [${e.code}] ${String(e.message).replace(/\s+/g, ' ').slice(0, 400)}`); if (['SIGNED_OUT', 'CONSENT', 'QUOTA'].includes(e.code)) process.exit(2); if (n === g.retries && ++failed >= 3) process.exit(3); await new Promise(r => setTimeout(r, 25000))
      }
    }
  }
  console.log('ALLDONE'); process.exit(0)
}
