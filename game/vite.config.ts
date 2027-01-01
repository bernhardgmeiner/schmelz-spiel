import { defineConfig } from 'vite';
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { physikDatei, zwischenspeicher } from './tools/bau.mjs';

// base './' damit das Spiel auf GitHub Pages in einem Unterordner läuft
export default defineConfig({
  base: './',
  plugins: [physikDatei(), zwischenspeicher()],
  // eigener Zwischenspeicher je Arbeitsordner, Schriften auch über verknüpfte node_modules
  cacheDir: '.vite',
  server: { fs: { allow: ['.', realpathSync('node_modules')] } },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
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
