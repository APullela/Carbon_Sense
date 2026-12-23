import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { include: ['packages/**/*.test.ts', 'apps/web/**/*.test.ts'], testTimeout: 60000 },
});
