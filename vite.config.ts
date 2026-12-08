import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // No computador (npm run dev) não existe a pasta /api da Vercel:
  // repassa as chamadas para a rota publicada, que confere o login do dono.
  server: {
    proxy: {
      '/api': { target: 'https://sistema-lvc.vercel.app', changeOrigin: true },
    },
  },
})
