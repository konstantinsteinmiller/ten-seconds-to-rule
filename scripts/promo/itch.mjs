// node scripts/promo/itch.mjs (dev server running), then python scripts/promo/itch.py: the art of the itch.io page, from the game's own painted pieces, into promotion/itch
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
mkdirSync('promotion/itch', { recursive: true }); const b = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const p = await (await b.newContext({ viewport: { width: 1400, height: 1500 }, deviceScaleFactor: 3 })).newPage(); await p.goto((process.argv[2] ?? 'http://127.0.0.1:2610') + '/scripts/promo/itch.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500)
  for (const id of ['h-court', 'h-how', 'h-foes', 'h-controls', 'c1-rule', 'c2-pack', 'c3-fight', 'c4-weigh', 'c5-judge', 'c6-reign', 'f-vance', 'f-gorgoroth', 'f-regent']) await p.locator(`#${id}`).screenshot({ path: `promotion/itch/${id}.png`, omitBackground: true })
} finally { await b.close() }
