import { defineConfig, devices } from '@playwright/test';

// Local secrets for login/payment tests (file is git-ignored). Missing file is fine.
try { process.loadEnvFile('.env'); } catch { /* no .env */ }

export default defineConfig({
  testDir: './tests',
  // the new-design suite runs on its own: npm run revamp (playwright.revamp.config.ts)
  testIgnore: '**/revamp/**',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  workers: process.env.CI ? 2 : 4,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }], ['./reporters/tc-report.ts']],
  use: {
    baseURL: process.env.BASE_URL ?? 'https://v5.macqueen.co',
    locale: 'en-US',
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], channel: 'chromium' }, grepInvert: /@mobile-only/ },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: 'chromium' }, grep: /@mobile/ },
  ],
});
