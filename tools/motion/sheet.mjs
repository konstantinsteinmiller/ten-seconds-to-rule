// node --experimental-strip-types tools/motion/sheet.mjs out.png cols yaw clip[:a:b[:s]] …   (s: with a sword; m: mirrored) — looks at recordings on our skeleton
import { chromium } from 'playwright-core'
import { centre, take } from './retarget.ts'
export const pack = f => ({ h: f.hips.toArray(), q: Object.fromEntries(Object.entries(f.g).map(([k, q]) => [k, q.toArray()])) })
export const shoot = async (out, rows, cols, yaw, W = 1900) => { const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: W, height: 900 } }); p.on('pageerror', e => console.log(String(e).slice(0, 300))); await p.goto('http://127.0.0.1:2610/tools/motion/sheet.html'); await p.waitForFunction(() => window.show); await p.evaluate(([r, c, y, w]) => window.show(r, c, y, w), [rows, cols, yaw, W]); await (await p.$('canvas')).screenshot({ path: out }); await b.close() }
if (process.argv[1].endsWith('sheet.mjs')) {
  const [out, cols, yaw, ...list] = process.argv.slice(2); const n = Number(cols)
  const rows = list.map(q => { const [from, a, b, how = ''] = q.split(':'); const cut = { from, a: a ? Number(a) : 0, b: b ? Number(b) : undefined, mirror: how.includes('m') }; const t = centre(take(cut)); const m = t.frames.length; return { name: `${q} (${(m / t.fps).toFixed(1)} s)`, sword: how.includes('s'), frames: Array.from({ length: n }, (_, i) => { const k = Math.round((i / Math.max(1, n - 1)) * (m - 1)); return { ...pack(t.frames[k]), label: (cut.a + k / t.fps).toFixed(2) } }) } })
  await shoot(out, rows, n, Number(yaw))
}
