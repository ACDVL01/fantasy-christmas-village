import { defineConfig } from 'vite';
import { localWishes } from './server/vite-wishes.js';

export default defineConfig({
  base: './',
  plugins: [localWishes()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@sparkjsdev/spark/')) return 'spark';
          if (id.includes('/node_modules/three/')) return 'three';
        },
      },
    },
  },
});
