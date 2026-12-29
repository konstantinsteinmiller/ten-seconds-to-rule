// node scripts/screenshots.mjs [--url http://127.0.0.1:2610/] [--out promotion/screenshots] [--only clash,scales]: the store pictures. Five scenes, upright (1080x1920) and wide (1920x1080), each once with the interface and once clean. Frozen time, same seed: the same pictures every run.
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
const a = process.argv; const opt = (n, d) => { const i = a.indexOf(`--${n}`); return i < 0 ? d : a[i + 1] }; const out = opt('out', 'promotion/screenshots'); const only = opt('only', '').split(',').filter(Boolean); mkdirSync(out, { recursive: true })
/** [name, court, phase, second, decree (-1: not ruled yet), skill] */
const SCENES = [['1-ruling', 1, 'P0_DECREE', 5.4, -1, 0.9], ['2-clash', 2, 'P2_CLASH', 4.62, 0, 0.9], ['3-ring-of-fire', 3, 'P2_CLASH', 6, 0, 0.9], ['4-scales', 2, 'P3_VERDICT', 6.6, 0, 0.9], ['5-coronation', 1, 'P5_CORONATION', 6.6, 0, 0.9]].filter(s => !only.length || only.some(o => s[0].includes(o)))
const SHAPES = { wide: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }, tall: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true } }
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] })
try {
  await Promise.all(Object.entries(SHAPES).map(async ([shape, view]) => {
    for (const [name, court, phase, at, decree, skill] of SCENES) {
      const p = await (await b.newContext(view)).newPage(); p.on('pageerror', e => console.log('pageerror', String(e.stack ?? e).slice(0, 600)))
      await p.goto(opt('url', 'http://127.0.0.1:2610/')); await p.waitForFunction(() => window.__game?.hud.state === 'title', null, { timeout: 40000 }); await p.waitForTimeout(900)
      await p.evaluate(({ court, decree, skill, touch, phase, at }) => { const g = window.__game; g.qa.freeze(); g.qa.court(court); g.hud.touch = touch; g.qa.bot({ skill, decree, mercy: false }, 7); g.qa.until(phase, at) }, { court, decree, skill, touch: !!view.hasTouch, phase, at })
      await p.waitForTimeout(500); await p.evaluate(() => window.__game.qa.run(1 / 60)); await p.waitForTimeout(phase === 'P5_CORONATION' ? 3000 : 500); await p.screenshot({ path: `${out}/${name}-${shape}.png` })
      await p.addStyleTag({ content: '.game>*:not(canvas){visibility:hidden!important}.game>*:not(canvas) *{visibility:hidden!important}' }); await p.waitForTimeout(150); await p.screenshot({ path: `${out}/${name}-${shape}-clean.png` }); console.log(name, shape); await p.context().close()
    }
  }))
} finally { await b.close() }
