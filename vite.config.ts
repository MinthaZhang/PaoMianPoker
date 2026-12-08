import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages 部署在 /PaoMianPoker/ 子路径下，base 需与仓库名一致
export default defineConfig({
  base: '/PaoMianPoker/',
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5173 },
});
