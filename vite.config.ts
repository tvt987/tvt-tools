import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'react';
          }
          if (
            (id.includes('/src/engines/') || id.includes('\\src\\engines\\')) &&
            !id.includes('urlPresetState') &&
            !id.includes('/v5/') &&
            !id.includes('\\v5\\') &&
            !id.includes('/v6/') &&
            !id.includes('\\v6\\') &&
            !id.includes('/v7/') &&
            !id.includes('\\v7\\')
          ) {
            return 'engines';
          }
          if (id.includes('node_modules/qrcode/')) {
            return 'qrcode';
          }
        },
      },
    },
  },
});
