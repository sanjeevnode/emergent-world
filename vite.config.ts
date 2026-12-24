import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [svelte()],
  // The page is one file of about 660 kB, most of it the three.js library that draws the island.
  // That is fine for a program that runs on your own computer, so the size warning is moved up.
  build: { chunkSizeWarningLimit: 800 },
});
