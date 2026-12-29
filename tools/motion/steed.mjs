// node tools/motion/steed.mjs out.png cols yaw pitch width [cw,ch] who:speed[:couch[:shield[:lean[:struck]]]] …  (dev server on 2610) — strides of the real models
import { chromium } from 'playwright-core'
const [out, cols, yaw, pitch, W, cell, ...list] = process.argv.slice(2)
const rows = list.map(q => { const [who, ...n] = q.split(':'); const [speed, couch, shield, lean, struck] = n.map(Number); return { who, speed, couch, shield, lean, struck } })
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: Number(W), height: 900 } }); p.on('pageerror', e => console.log(String(e).slice(0, 500))); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 400)))
await p.goto('http://127.0.0.1:2610/tools/motion/steed.html' + (process.env.CLEAR ? '#clear' : '')); await p.waitForFunction(() => window.show); await p.evaluate(a => window.show(...a), [rows, Number(cols), Number(yaw), Number(pitch), Number(W), cell.split(',').slice(0, 2).map(Number), cell.split(',').slice(2).map(Number)]); await (await p.$('canvas')).screenshot({ path: out, omitBackground: true }); await b.close()
