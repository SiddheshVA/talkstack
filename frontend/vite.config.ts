import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5173,
    // The backend runs on 8080 and allows CORS from 5173; the proxy keeps requests same-origin in dev.
    // TALKSTACK_API_PROXY points it elsewhere (e.g. a second backend for e2e runs)
    proxy: { '/api': process.env.TALKSTACK_API_PROXY ?? 'http://localhost:8080' },
  },
})
