import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/web',
  outputDir: './test-results',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: process.env.WEB_URL ?? 'http://localhost:3000',
    headless: true,
    viewport: { width: 1280, height: 900 },
    colorScheme: 'light',
    actionTimeout: 20_000,
    trace: 'retain-on-failure',
  },
});
