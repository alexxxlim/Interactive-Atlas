import { readFile } from 'node:fs/promises'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { atlasFiles } from './src/atlas/data/atlasFiles.ts'

const atlasData: Plugin = {
  name: 'atlas-data',
  apply: 'build',
  async generateBundle() {
    // Vite serves data/ from the project root in development.
    for (const file of Object.values(atlasFiles)) {
      const source = await readFile(new URL(`./data/${file}`, import.meta.url))
      this.emitFile({ type: 'asset', fileName: `data/${file}`, source })
    }
  },
}

export default defineConfig({
  plugins: [react(), atlasData],
  server: { host: '127.0.0.1', strictPort: true },
  preview: { host: '127.0.0.1', strictPort: true },
})
