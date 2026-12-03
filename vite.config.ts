import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const dir = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': dir('./src'), '@shared': dir('./shared') } },
  build: { outDir: 'dist/client' },
  server: { proxy: { '/api': `http://localhost:${process.env.PORT ?? 8787}` } },
  test: { include: ['tests/**/*.test.ts'] },
});
