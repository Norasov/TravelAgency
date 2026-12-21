/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

// Запросы к /api и /swagger идут в backend (ТЗ фронтенда, 2.3). Адрес меняется через VITE_API_PROXY.
const apiTarget = process.env.VITE_API_PROXY ?? 'http://localhost:5000';

// Номер сборки: сайт сравнивает его с /version.json и предлагает обновиться (ФФ-7.5).
const buildId = Date.now().toString(36);
const versionFile: Plugin = {
  name: 'version-file',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id: buildId }) });
  },
};

// Основные начертания грузятся вместе со страницей, а не после CSS: текст не переносится заново при подмене шрифта (CLS, ТЗ 8.2).
const PRELOAD_FONTS = /^(golos-text-cyrillic-(400|500|600)|golos-text-latin-400|unbounded-cyrillic-700)-normal-.+\.woff2$/;
const preloadFonts: Plugin = {
  name: 'preload-fonts',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (_html, ctx) =>
      Object.keys(ctx.bundle ?? {})
        .filter((file) => PRELOAD_FONTS.test(file.split('/').pop()!))
        .map((file) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${file}`, crossorigin: '' }, injectTo: 'head' as const })),
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), versionFile, preloadFonts],
  define: { 'import.meta.env.VITE_BUILD_ID': JSON.stringify(buildId) },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true },
      '/swagger': { target: apiTarget, changeOrigin: true },
      '/share': { target: apiTarget, changeOrigin: false },
      '/uploads': { target: apiTarget, changeOrigin: true },
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
