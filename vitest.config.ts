import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/tests/**/*.test.ts'],
    exclude: ['src/tests/smoke/g1-smoke.test.ts', 'src/tests/smoke/g2-hd2d.test.ts', 'src/tests/smoke/g1-demo-check.test.ts', 'src/tests/smoke/g1-demo-deep.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/engine/**/*.ts'],
      exclude: ['src/engine/**/index.ts'],
    },
  },
});
