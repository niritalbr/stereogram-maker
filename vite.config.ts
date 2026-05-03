import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? '/',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          'three-jsm': ['three/examples/jsm/loaders/GLTFLoader'],
          'hf-transformers': ['@huggingface/transformers'],
        },
      },
    },
  },
});