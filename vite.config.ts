import { defineConfig } from 'vite';
import { metadata } from './src/copy/uiText.ts';

export default defineConfig({
  plugins: [{
    name: 'site-metadata',
    transformIndexHtml(html) {
      return html.replace('%SITE_DESCRIPTION%', metadata.description).replace('%SITE_TITLE%', metadata.title);
    },
  }],
  build: {
    modulePreload: { polyfill: false },
  },
});
