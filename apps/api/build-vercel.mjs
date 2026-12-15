import { writeFile } from 'node:fs/promises'

// Keep the Express factory out of the top-level entry point search.
await writeFile('dist/index.js', "import './runtime/server.js'\n")
await writeFile('dist/package.json', JSON.stringify({ type: 'module' }))
