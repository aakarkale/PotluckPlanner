import path from 'node:path'
import { defineConfig } from 'vite'

// Bundles the link-preview code for the functions in /api. The canvas and video
// libraries stay outside the bundle; Vercel picks them up from node_modules.
export default defineConfig({
  publicDir: false,
  resolve: { alias: { '@': path.resolve(import.meta.dirname, '../src') } },
  ssr: { noExternal: ['gifenc'] },
  build: {
    ssr: true,
    target: 'node22',
    outDir: path.resolve(import.meta.dirname, '../dist-previews'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        page: path.resolve(import.meta.dirname, 'page.ts'),
        files: path.resolve(import.meta.dirname, 'files.ts'),
      },
      output: { entryFileNames: '[name].js', chunkFileNames: '[name].js' },
    },
  },
})
