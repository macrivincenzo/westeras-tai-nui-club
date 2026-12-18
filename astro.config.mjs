import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://www.kungfu.nu',
  output: 'static',
  integrations: [
    {
      // Cookie-ruta och Google Analytics på alla sidor.
      name: 'statistik',
      hooks: {
        'astro:config:setup': ({ injectScript }) => injectScript('page', "import '/src/scripts/statistik.js';"),
      },
    },
  ],
  build: {
    inlineStylesheets: 'auto',
    assets: '_assets'
  },
  vite: {
    build: {
      cssMinify: true,
      minify: 'esbuild',
      rollupOptions: {
        output: {
          manualChunks: undefined
        }
      }
    }
  }
});
