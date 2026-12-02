import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Unit tests get their own config so they do not load vite.config.js, whose Laravel plugin refuses
// to start in CI ("You should not run the Vite HMR server in CI environments").
export default defineConfig({
    resolve: { alias: { '@': path.resolve(import.meta.dirname, 'resources/js') } },
    test: { include: ['resources/js/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'] },
});
