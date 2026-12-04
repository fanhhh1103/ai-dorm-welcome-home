import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5179,
    host: '127.0.0.1',
  },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
  },
});
