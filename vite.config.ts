import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: './', // 使用相对路径，兼容静态托管
  build: {
    outDir: 'build', // 临时切换输出目录避免文件占用
  },
})
