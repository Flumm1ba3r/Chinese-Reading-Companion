/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  // GitHub Pages serves this project site from /<repository-name>/. A fork with a different name or a
  // custom domain can override it with VITE_BASE_PATH, in the shell or in a .env file (see .env.example).
  // The config is evaluated before Vite loads .env files, so read them explicitly here.
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const base = process.env.VITE_BASE_PATH ?? env.VITE_BASE_PATH ?? '/Chinese-Reading-Companion/';

  return {
    base,
    plugins: [react(), tailwindcss()],
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    },
  };
});
