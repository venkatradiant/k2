/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Same headers as production (deploy/nginx.conf, public/_headers), so `npm run preview` checks the CSP. */
const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'sha256-PtA0okAHe/J9rNBNvzSSTiKW6XWBueSPzwwO68NvJek='; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
};

// `--mode single` builds the whole app into one self-contained HTML file
// (dist-single/index.html) that opens from disk, the way the prototype is shared.
export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: single ? './' : '/',
    plugins: [react(), single && viteSingleFile({ removeViteModuleLoader: true })],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: { port: 5181, strictPort: true },
    preview: { port: 4181, strictPort: true, headers: SECURITY_HEADERS },
    build: single
      ? { outDir: 'dist-single', assetsInlineLimit: 100_000_000, cssCodeSplit: false, chunkSizeWarningLimit: 10_000 }
      : {
          outDir: 'dist',
          sourcemap: 'hidden',
          rollupOptions: {
            output: {
              manualChunks: {
                react: ['react', 'react-dom', 'react-router'],
                radix: [
                  '@radix-ui/react-dialog',
                  '@radix-ui/react-dropdown-menu',
                  '@radix-ui/react-popover',
                  '@radix-ui/react-select',
                  '@radix-ui/react-tooltip',
                ],
                query: ['@tanstack/react-query', 'zod'],
              },
            },
          },
        },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      css: false,
      restoreMocks: true,
      testTimeout: 20_000,
      coverage: {
        provider: 'v8',
        reporter: ['text-summary', 'text', 'html', 'lcov'],
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/vite-env.d.ts', 'src/**/index.ts'],
        thresholds: {
          // Business rules carry the risk, so they carry the strictest bar.
          'src/domain/**': { statements: 95, branches: 90, functions: 95, lines: 95 },
          'src/services/**': { statements: 85, branches: 75, functions: 85, lines: 85 },
          statements: 75,
          branches: 65,
          functions: 70,
          lines: 75,
        },
      },
    },
  };
});
