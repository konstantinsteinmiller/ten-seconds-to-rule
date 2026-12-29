import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

const at = (p: string): string => fileURLToPath(new URL(p, import.meta.url))
const { version } = JSON.parse(readFileSync(at('./package.json'), 'utf8')) as { version: string }

export default defineConfig({
  base: './',
  plugins: [vue()],
  define: { APP_VERSION: JSON.stringify(version) },
  resolve: { alias: { '@': at('./src') } },
  server: { watch: { ignored: ['**/_base-mega-droid/**', '**/.mcp-browser-profiles/**', '**/dist/**', '**/vo-work/**'] } },
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.spec.ts'], maxWorkers: 4 },
})
