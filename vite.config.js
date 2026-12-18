import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5190,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:3010',
    },
  },
  preview: {
    port: 4190,
    strictPort: true,
  },
});
