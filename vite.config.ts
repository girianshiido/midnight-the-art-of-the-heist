import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { target: ['safari16', 'chrome107', 'firefox104'] },
});
