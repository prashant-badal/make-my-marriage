import { build } from 'esbuild'
import { writeFile } from 'node:fs/promises'

// Keep the Express factory out of the top-level entry point search.
await build({
  entryPoints: ['src/server.ts'],
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'cjs',
  outfile: 'dist/runtime/server.cjs',
})
await writeFile('dist/index.js', "import './runtime/server.cjs'\n")
await writeFile('dist/package.json', JSON.stringify({ type: 'module' }))
