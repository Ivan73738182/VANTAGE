import { defineConfig } from 'vite';

// base './' keeps asset paths relative, so the same build works in a browser,
// on GitHub Pages and later inside a Capacitor Android WebView.
export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5173,
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
  },
});
