import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the build works when hosted in a subfolder or iframe
  // (itch.io, GameDistribution, Cloudflare Pages previews).
  base: './',
  build: {
    chunkSizeWarningLimit: 1600,
  },
});
