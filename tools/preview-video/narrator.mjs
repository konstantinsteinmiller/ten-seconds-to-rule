// node tools/preview-video/narrator.mjs [voice id] [takes] — the trailer's narrator (ElevenLabs), three takes a line,
// into vo-work/narrator. The key comes from ELEVENLABS_API_KEY or a file named in EL_ENV and is never printed.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
export const LINES = {
  crown: { text: '[epic, deep, slow] They gave him a crown... [ominous] and ten seconds to keep it.', max: 4.2 },
  enemies: { text: '[intense] Knights. Monsters. Traitors. [growing] They all want his throne!', max: 4.2 },
  verbs: { text: '[commanding, fast] Judge them. Loot them. [shouting] Ride them down!', max: 3.6 },
  clock: { text: '[ominous, low, slow] But the clock... never stops.', max: 2.6 },
  rule: { text: '[epic, challenging] How long... can YOU rule?', max: 2.4 },
}
const main = async () => {
  const [voice = 'nPczCjzI2devNBz1zQrb', takes = '2', only] = process.argv.slice(2); const file = process.env.EL_ENV ?? '.env.voice.local'
  const key = process.env.ELEVENLABS_API_KEY ?? (existsSync(file) ? readFileSync(file, 'utf8').match(/^ELEVENLABS_API_KEY=["']?([^\s"']+)/m)?.[1] : null); if (!key) throw new Error(`no ELEVENLABS_API_KEY in the environment or in ${file}`)
  const dir = `vo-work/narrator/${voice}`; mkdirSync(dir, { recursive: true }); let used = 0
  await Promise.all(Object.entries(LINES).filter(([k]) => !only || only.split(',').includes(k)).map(async ([k, l], n) => { for (let t = 1; t <= Number(takes); t++) {
    const out = `${dir}/${k}-${t}.mp3`; if (existsSync(out)) continue
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ text: l.text, model_id: process.env.EL_MODEL ?? 'eleven_v4', seed: 100 * (n + 1) + t }) })
    if (!r.ok) { console.log(k, t, r.status, (await r.text()).slice(0, 160)); return } used += l.text.length; writeFileSync(out, Buffer.from(await r.arrayBuffer())); console.log(out)
  } })); console.log(`about ${used} characters used`)
}
if (process.argv[1]?.endsWith('narrator.mjs')) await main()
