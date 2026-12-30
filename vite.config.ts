import { defineConfig } from 'vite';

// base './' : çıktı hem web sunucusunda hem Capacitor WebView'da aynı şekilde açılsın.
export default defineConfig({
  base: './',
  build: {
    target: 'es2021',
    assetsInlineLimit: 100_000, // yazı tipleri CSS'e gömülür, ek istek olmaz
    chunkSizeWarningLimit: 2000,
    rollupOptions: { output: { manualChunks: { phaser: ['phaser'] } } },
  },
});
