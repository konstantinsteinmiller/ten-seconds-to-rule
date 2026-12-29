// node scripts/live.mjs <url> [--throttle 1] [--size 1280x720] [--dpr 1] [--seconds 12] [--court 3] [--touch]: boot time and frame times of the running game, the bot playing
import { chromium } from 'playwright-core'
const a = process.argv; const opt = (n, d) => { const i = a.indexOf(`--${n}`); return i < 0 ? d : a[i + 1] }; const [w, h] = opt('size', '1280x720').split('x').map(Number)
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
try {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: Number(opt('dpr', 1)), hasTouch: a.includes('--touch'), isMobile: a.includes('--touch') })).newPage(); const bad = []
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') bad.push(m.text().slice(0, 300)) }); p.on('pageerror', e => bad.push(String(e.stack ?? e).slice(0, 500)))
  const c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: Number(opt('throttle', 1)) })
  await p.addInitScript(() => { window.__long = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long.push([Math.round(e.startTime), Math.round(e.duration)]) }).observe({ type: 'longtask', buffered: true }) })
  const t0 = Date.now(); await p.goto(a[2]); await p.waitForFunction(() => window.__game?.hud.state === 'title', null, { timeout: 45000 }); const boot = Date.now() - t0; const long = await p.evaluate(() => window.__long.filter(l => l[1] > 90)); const marks = await p.evaluate(() => performance.getEntriesByType('mark').map(m => [m.name, Math.round(m.startTime)]))
  await p.mouse.click(w / 2, h * 0.7)
  const r = await p.evaluate(async ([court, seconds]) => { const g = window.__game; g.qa.court(court); g.qa.bot({ skill: 0.9, decree: 0, mercy: true }, 3); const f = []; let last = performance.now(); const end = last + seconds * 1000; const heap = performance.memory?.usedJSHeapSize; await new Promise(res => { const t = n => { f.push(n - last); last = n; n < end ? requestAnimationFrame(t) : res() }; requestAnimationFrame(t) }); f.sort((x, y) => x - y); return { frames: f.length, median: +f[f.length >> 1].toFixed(1), p95: +f[Math.floor(f.length * 0.95)].toFixed(1), worst: +f.at(-1).toFixed(1), phase: g.reign.phase, heapMB: heap && Math.round((performance.memory.usedJSHeapSize - heap) / 1e6), sound: g.sound.unlocked, ...g.qa.info() } }, [Number(opt('court', 3)), Number(opt('seconds', 12))])
  console.log(JSON.stringify({ throttle: opt('throttle', 1), boot, marks: marks.join(' '), long: long.join(' '), ...r, bad }))
} finally { await b.close() }
