// node tools/preview-video/film/render.mjs out.png --sheet [--shots a,b] [--every 0.25] [--port 2620] — a contact sheet;
// used by cinematic-trailer.mjs for the film itself (see render()).
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright-core')

export const open = async ({ port, width, height, dpr }) => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--force-color-profile=srgb'] })
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr })).newPage(); const errors = []; page.on('pageerror', e => { errors.push(String(e.stack).slice(0, 500)) })
  await page.goto(`http://127.0.0.1:${port}/?tier=high`); if (!/Ten Seconds to Rule/.test(await page.title())) throw new Error(`port ${port} serves "${await page.title()}"`)
  await page.waitForFunction(() => window.__game?.hud.state === 'title', null, { timeout: 90000 })
  await page.evaluate(async () => { const { director } = await import('/tools/preview-video/film/director.js'); const { SHOTS } = await import('/tools/preview-video/film/shots.js'); window.film = director; window.shots = SHOTS; await director.open(); await new Promise(r => setTimeout(r, 1500)) })
  return { browser, page, errors }
}
const flag = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1] }
if (process.argv.includes('--sheet')) {
  const { browser, page, errors } = await open({ port: Number(flag('port', 2610)), width: 640, height: 360, dpr: 1 }); const every = Number(flag('every', 0.25)); const only = flag('shots', '').split(',').filter(Boolean); const cells = []
  for (const [i, s] of (await page.evaluate(() => window.shots.map(s => ({ id: s.id, long: s.long })))).entries()) {
    if (only.length && !only.includes(s.id)) continue; await page.evaluate(i => window.film.begin(window.shots[i], 0), i); const n = Math.round(s.long / every)
    for (let k = 0; k < n; k++) { cells.push([`${s.id} ${(k * every).toFixed(2)}`, (await page.screenshot({ type: 'jpeg', quality: 82 })).toString('base64')]); await page.evaluate(e => { for (let j = 0; j < Math.round(e * 60); j++) window.film.tick(1 / 60) }, every) }
    console.log(s.id, (await page.evaluate(() => window.film.events.filter(e => e[1] !== 'phase').map(e => `${e[0]} ${e[1]}${e[2]?.grade ? ':' + e[2].grade : e[2]?.kind ? ':' + e[2].kind : ''}`).join(', '))).slice(0, 500))
  }
  for (const e of new Set(errors)) console.log('ERR', e)
  const q = await (await browser.newContext({ viewport: { width: 2000, height: 100 } })).newPage(); await q.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;background:#000;color:#fff;font:14px sans-serif">${cells.map(([t, s]) => `<div style="width:333px;position:relative"><img width=333 src="data:image/jpeg;base64,${s}"><b style="position:absolute;left:4px;top:2px">${t}</b></div>`).join('')}`); await q.waitForTimeout(200); writeFileSync(process.argv[2], await q.screenshot({ fullPage: true })); await browser.close()
}
