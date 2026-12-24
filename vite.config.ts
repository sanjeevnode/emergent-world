import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [svelte()],
  // The page is one file of about 660 kB, most of it the three.js library that draws the island.
  // That is fine for a program that runs on your own computer, so the size warning is moved up.
  build: { chunkSizeWarningLimit: 800 },
  // Some tests run a whole world for 2,000 ticks. On a busy computer that takes longer than the usual 5 seconds.
  test: { testTimeout: 30_000 },
});
