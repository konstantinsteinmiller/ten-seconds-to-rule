// node scripts/hover.mjs <url> [--shot out.png]: holds the mouse, as still as a hand can, on every edge of every card and button and watches it through one whole bob: whatever is raised must stay raised. Fails if one jitters.
import { chromium } from 'playwright-core'
const a = process.argv; const url = a[2]; const shot = a.includes('--shot') ? a[a.indexOf('--shot') + 1] : ''; let bad = 0; let seen = 0
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] })
const run = async (name, w, h, phase, sel, hint) => {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage()
  try {
    await p.goto(url); await p.waitForFunction(() => window.__game?.hud.state === 'title', null, { timeout: 60000 })
    await p.evaluate(ph => { const g = window.__game; g.qa.freeze(); g.qa.court(1); g.hud.touch = false; g.qa.until(ph, 0.3); g.qa.run(1 / 60) }, phase); await p.waitForSelector(sel); await p.waitForTimeout(700)
    // The bobbing call to choose, as it looks after some seconds without a choice.
    if (hint) await p.evaluate(s => document.querySelector(s).parentElement.closest('.decrees, .satchel').classList.add('hint'), sel)
    const n = await p.locator(sel).count()
    for (let i = 0; i < n; i++) for (const [edge, fx, fy] of [['bottom', 0.5, 1], ['bottom corner', 0.12, 1], ['top', 0.5, 0], ['side', 1, 0.5]]) {
      await p.mouse.move(2, 2); await p.waitForTimeout(100)
      // Where it rests: its box without the lift and without the bobbing.
      const q = await p.evaluate(([s, i]) => new Promise(done => { const e = document.querySelectorAll(s)[i]; const bob = e.closest('.hint'); bob?.classList.remove('hint'); let was = ''; let same = 0; const t = () => { const r = e.getBoundingClientRect(); const now = [r.x, r.y, r.width, r.height]; same = now.join() === was && !e.matches(':hover') ? same + 1 : 0; was = now.join(); if (same > 8) { bob?.classList.add('hint'); done(now) } else requestAnimationFrame(t) }; t() }), [sel, i])
      const x = q[0] + Math.min(q[2] - 3, Math.max(3, q[2] * fx)); const y = q[1] + Math.min(q[3] - 2, Math.max(2, q[3] * fy)); await p.mouse.move(x, y)
      let held = true; const hand = (async () => { for (let k = 0; held; k++) { await p.mouse.move(x + (k % 2) * 0.5, y); await p.waitForTimeout(25) } })()
      // Which card has the pointer: it may settle on a neighbour that was just bobbing, but then it has to stay there.
      const flips = await p.evaluate(s => new Promise(done => { const who = () => [...document.querySelectorAll(s)].findIndex(e => e.matches(':hover')); let last = -1; let k = -1; const t0 = performance.now(); const t = () => { const now = who(); if (now !== last) { k++; last = now } if (performance.now() - t0 < 1700) requestAnimationFrame(t); else done(k + (last < 0 ? 100 : 0)) }; requestAnimationFrame(t) }), sel); held = false; await hand
      const over = flips > 1 ? await p.evaluate(([x, y, s, i]) => { const e = document.elementFromPoint(x, y); const c = document.querySelectorAll(s)[i]; const r = c.getBoundingClientRect(); return `${e?.tagName}.${e?.className} pointer ${x.toFixed(1)},${y.toFixed(1)} card ${r.left.toFixed(1)},${r.top.toFixed(1)}–${r.right.toFixed(1)},${r.bottom.toFixed(1)}` }, [x, y, sel, i]) : ''
      seen++; if (flips > 1) { bad++; console.log(`FAIL ${name}: card ${i + 1}, ${edge}: ${flips >= 100 ? `fell away${flips % 100 ? `, ${flips % 100} changes` : ''}` : `${flips} changes`}; there: ${over}`) }
      if (shot && edge === 'bottom' && i === 1) await p.screenshot({ path: shot.replace('.png', `-${name.replace(/\W+/g, '-')}.png`) })
    }
  } finally { await p.context().close() }
}
try {
  const all = []; for (const [s, w, h] of [['wide', 1280, 720], ['tall', 620, 900]]) for (const hint of [false, true]) all.push([`rulings ${s}${hint ? ' bobbing' : ''}`, w, h, 'P0_DECREE', '.decrees .card', hint], [`relics ${s}${hint ? ' bobbing' : ''}`, w, h, 'P1_SATCHEL', '.satchel .tile', hint])
  const next = async () => { for (let q; (q = all.shift());) await run(...q) }; await Promise.all(Array.from({ length: 4 }, next)); console.log(`${seen - bad} of ${seen} places hold still`)
} finally { await b.close() }
process.exit(bad ? 1 : 0)
