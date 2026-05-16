import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './src/tests/smoke',
  testMatch: /g[123]-.*\.test\.ts$/,
  timeout: 30000,
  retries: 1,
  use: {
    headless: true,
    viewport: { width: 1280, height: 720 },
    bypassCSP: true,
  },
});
