import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// base './' damit das Spiel auf GitHub Pages in einem Unterordner läuft
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2300, // Rapier enthält seine WASM-Datei
    rollupOptions: {
      // Bibliotheken getrennt: Sie bleiben im Browser-Speicher, wenn sich nur das Spiel ändert
      output: { manualChunks: (id) => (id.includes('rapier3d') ? 'rapier' : id.includes('node_modules/three') ? 'three' : undefined) },
      input: {
        main: resolve(__dirname, 'index.html'),
        pruefung: resolve(__dirname, 'pruefung.html'),
        werkstatt: resolve(__dirname, 'werkstatt.html'),
      },
    },
  },
});
