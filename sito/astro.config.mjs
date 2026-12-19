// @ts-check
import { defineConfig } from 'astro/config';

// Dominio di produzione: usato per URL canonici, sitemap e anteprime social.
export default defineConfig({
  site: 'https://www.brservicenardo.it',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  output: 'static',
  devToolbar: { enabled: false },
  image: { responsiveStyles: false },
  server: { port: 4321, host: '127.0.0.1' },
});
