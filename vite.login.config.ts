import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/',
  publicDir: false,
  build: {
    outDir: 'dist-login',
    assetsDir: 'login-assets',
    emptyOutDir: true,
    rollupOptions: {
      input: 'login.html',
    },
  },
});
