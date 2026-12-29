// node scripts/tour.mjs <out dir> [--size 1280x720] [--dpr 1] [--court 1] [--shots P0:3,P1:4,...] [--skill .95] [--mercy] [--oath] [--trial tithe|traitors|petitions] [--touch] [--url u]: pictures of a reign played by the bot, on frozen time
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
const a = process.argv; const opt = (n, d) => { const i = a.indexOf(`--${n}`); return i < 0 ? d : a[i + 1] }; const [w, h] = opt('size', '1280x720').split('x').map(Number); const out = a[2]; mkdirSync(out, { recursive: true })
const P = { OATH: 'OATH', TRIAL: 'TRIAL', P0: 'P0_DECREE', P1: 'P1_SATCHEL', P2: 'P2_CLASH', P3: 'P3_VERDICT', P4: 'P4_FINISHER', P5: 'P5_CORONATION' }
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] })
try {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: Number(opt('dpr', 1)), hasTouch: a.includes('--touch'), isMobile: a.includes('--touch') })).newPage()
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 900)) }); p.on('pageerror', e => console.log('pageerror', String(e.stack ?? e).slice(0, 900)))
  const t0 = Date.now(); await p.goto(opt('url', 'http://127.0.0.1:2610/')); await p.waitForFunction(() => window.__game && ['title', 'failed'].includes(window.__game.hud.state), null, { timeout: 40000 }); console.log('title', await p.title(), 'after', Date.now() - t0, 'ms', await p.evaluate(() => window.__game.hud.state))
  await p.waitForTimeout(500); if (a.includes('--title')) await p.screenshot({ path: `${out}/title.png` })
  await p.evaluate(({ oath, trial, court, skill, mercy, touch, decree }) => { const g = window.__game; g.qa.freeze(); if (trial) g.qa.trial(trial); else if (oath) g.qa.oath(); else g.qa.court(court); g.hud.touch = touch; g.qa.bot({ skill, decree, mercy }, 7) }, { oath: a.includes('--oath'), trial: opt('trial', ''), court: Number(opt('court', 1)), skill: Number(opt('skill', 0.95)), mercy: a.includes('--mercy'), touch: a.includes('--touch'), decree: Number(opt('decree', 0)) })
  for (const s of opt('shots', 'P0:4,P1:1.05,P2:2,P2:5,P3:3.2,P4:2.4,P5:4').split(',')) {
    const [ph, at] = s.split(':'); await p.evaluate(([ph, at]) => { window.__game.qa.until(ph, at) }, [P[ph], Number(at)]); await p.waitForTimeout(60); await p.evaluate(() => window.__game.qa.run(1 / 60)); await p.waitForTimeout(opt('settle', 450) | 0); await p.screenshot({ path: `${out}/${ph}-${at}.png` })
  }
  console.log(JSON.stringify(await p.evaluate(() => window.__game.qa.info())))
} finally { await b.close() }
