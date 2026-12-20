import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The browser calls /api/...; Vite forwards it to the billing API, so no CORS setup is needed.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: process.env.API_URL ?? 'http://localhost:3000',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
