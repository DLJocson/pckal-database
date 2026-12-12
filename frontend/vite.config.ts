/*
    File: frontend/vite.config.ts
    Target Object(s): Vite dev server proxy for /api -> backend (http://localhost:4000)
    Description: Vite configuration. Proxies API requests to the backend during development and defines the production build output settings.
    Prerequisites: frontend/package.json dependencies (vite, @vitejs/plugin-react); backend running on PORT from backend/.env
*/

import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:4000';

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
  };
});
