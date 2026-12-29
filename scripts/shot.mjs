// node scripts/shot.mjs <url> <out.png> [--size 1280x720] [--dpr 1] [--wait js] [--eval js] [--after ms]: one picture from a private headless Chrome
import { chromium } from 'playwright-core'
const a = process.argv; const opt = (n, d) => { const i = a.indexOf(`--${n}`); return i < 0 ? d : a[i + 1] }
const [w, h] = opt('size', '1280x720').split('x').map(Number)
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] })
try {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: Number(opt('dpr', 1)) })).newPage()
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 600)) }); p.on('pageerror', e => console.log('pageerror', String(e.stack ?? e).slice(0, 800)))
  await p.goto(a[2]); await p.waitForFunction(opt('wait', "document.title === 'ready'"), null, { timeout: 25000 })
  if (opt('eval')) console.log(JSON.stringify(await p.evaluate(opt('eval'))))
  if (opt('after')) await p.waitForTimeout(Number(opt('after')))
  await p.screenshot({ path: a[3] })
} finally { await b.close() }
