import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readdirSync, readFileSync } from 'node:fs'
import { relative, join } from 'node:path'
import { createHash } from 'node:crypto'

// Generate the precache list from this build, including lazy chunks, fonts and
// all public assets. Relative paths keep the cache inside this simulation.
export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'rakitsepuluh-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const hash = createHash('sha256')
      const files = readdirSync('public', { recursive: true, withFileTypes: true })
        .filter(file => file.isFile())
        .map(file => relative('public', join(file.parentPath, file.name)).replaceAll('\\', '/'))
      for (const path of files) hash.update(path).update(readFileSync('public/' + path))
      for (const entry of Object.values(bundle)) {
        files.push(entry.fileName)
        hash.update(entry.fileName).update(entry.type === 'chunk' ? entry.code : entry.source)
      }
      const source = readFileSync('sw.js', 'utf8')
      hash.update(source)
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: source
        .replace('__FILES__', JSON.stringify(files))
        .replace('__BUILD__', hash.digest('hex').slice(0, 14)) })
    },
  }],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
