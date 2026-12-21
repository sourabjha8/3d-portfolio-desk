import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    tailwindcss(),
    {
      name: 'case-study-routes',
      configureServer(server) {
        // Vite's SPA fallback otherwise serves the cinematic homepage for
        // directory URLs under public during development.
        server.middlewares.use((request, _response, next) => {
          const url = request.url ?? '';
          const match = url.match(/^\/(vitto|calmify)\/?(\?.*)?$/);
          if (match) request.url = `/${match[1]}/index.html${match[2] ?? ''}`;
          next();
        });
      },
    },
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    watch: {
      ignored: ['**/.tmp/**', '**/blender/**', '**/references/**', '**/docs/**'],
    },
    fs: {
      allow: ['.'],
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          gsap: ['gsap'],
        },
      },
    },
  },
});
