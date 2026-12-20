import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The browser calls /api/...; Vite forwards it to the billing API, so no CORS setup is needed.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 4711,
    strictPort: true,
    proxy: {
      '/api': {
        target: process.env.API_URL ?? 'http://localhost:4710',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
