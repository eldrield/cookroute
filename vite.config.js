import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En développement, le front (5173) relaie /api vers l'API Express (3901) :
// même origine qu'en production sur Vercel, donc le cookie de session fonctionne pareil.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3901',
    },
  },
  test: {
    environment: 'node',
    include: ['server/**/*.test.js'],
    setupFiles: ['server/test/setup.js'],
    fileParallelism: false,
  },
});
