import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/pamhr.github.io/' : '/',
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3001' } },
}))
