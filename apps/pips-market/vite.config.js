import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { optimizeArt } from './optimize-art.js'

export default defineConfig({
  base: '/micro-apps/pips-market/',
  plugins: [
    react(),
    {
      name: 'pips-market-art',
      configResolved(config) {
        if (!config.isPreview) return optimizeArt(config.publicDir)
      },
    },
  ],
})
