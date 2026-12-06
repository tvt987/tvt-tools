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
          const n = id.split('\\').join('/');

          if (
            n.includes('node_modules/react/') ||
            n.includes('node_modules/react-dom/') ||
            n.includes('node_modules/scheduler/')
          ) {
            return 'react';
          }

          if (n.includes('node_modules/qrcode/')) {
            return 'qrcode';
          }

          // Shared tool catalog metadata & lightweight SVG/UI primitives -> keeps entry JS <= 42 kB
          if (
            n.includes('/src/i18n/toolsMeta') ||
            n.includes('/src/components/Icons') ||
            n.includes('/src/components/UiPrimitives')
          ) {
            return 'ui-catalog';
          }

          // Keep T=0 Hero Workbench + its live engine self-contained (zero 155 kB engines pull at T=0)
          if (
            n.includes('/src/components/LiveArchWorkbenchHero') ||
            n.includes('/src/components/DraftingAmbientUnderlay') ||
            n.includes('/src/components/WorkbenchCanvasPainter') ||
            n.includes('/src/engines/liveArchBenchEngine') ||
            n.includes('/src/engines/v6/motionRuntime')
          ) {
            return 'hero-workbench';
          }

          // Route v5/v6/v7/v8/v9 deep engine modules into lazy 'workbench-deep' (Windows-safe forward slashes)
          if (
            (n.includes('/src/engines/v5/') ||
              n.includes('/src/engines/v6/') ||
              n.includes('/src/engines/v7/') ||
              n.includes('/src/engines/v8/') ||
              n.includes('/src/engines/v9/')) &&
            !n.includes('workspacePrefs')
          ) {
            return 'workbench-deep';
          }

          if (
            n.includes('/src/engines/') &&
            !n.includes('urlPresetState') &&
            !n.includes('workspacePrefs')
          ) {
            return 'engines';
          }
        },
      },
    },
  },
});
