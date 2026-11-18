import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  // 静态资源放在仓库根目录的 assets/，目录结构对齐 Minecraft 资源包
  publicDir: 'assets',
  server: { port: 3000, host: '0.0.0.0' },
  build: { target: 'es2022', sourcemap: true },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})