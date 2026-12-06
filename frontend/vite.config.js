import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
export default defineConfig(({ command }) => ({
  root,
  envDir: '..',
  base: command === 'build' ? '/pamhr.github.io/' : '/',
  resolve: { alias: { '@': resolve(root, 'src') } },
  plugins: [react()],
}))