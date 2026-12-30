// dist/ → ten-seconds-to-rule-<version>.zip, index.html at the root, forward slashes: what itch.io wants
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { zipSync } from 'fflate'
const files = {}; for (const f of readdirSync('dist', { recursive: true, withFileTypes: true })) { if (!f.isFile()) continue; const p = `${f.parentPath}/${f.name}`.replaceAll('\\', '/'); files[p.replace(/^dist\//, '')] = readFileSync(p) }
files['CREDITS.md'] = readFileSync('CREDITS.md') // the choir's licence asks for its name to travel with the game
if (!files['index.html']) throw new Error('dist has no index.html')
const { version } = JSON.parse(readFileSync('package.json', 'utf8')); const out = `ten-seconds-to-rule-${version}.zip`; const z = zipSync(files, { level: 9 }); writeFileSync(out, z)
console.log(`${out}: ${Object.keys(files).length} files, ${(z.length / 1e6).toFixed(2)} MB`)
