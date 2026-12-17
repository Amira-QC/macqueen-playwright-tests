import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/**
 * Revamp suite: new-design (UI Redesign) user stories, separate from the regression suite.
 *   npm run revamp              run it (desktop + responsive)
 *   npm run revamp:compare      what changed since the previous run
 * Report: reports/revamp/revamp-report.html (+ .csv, .pdf); every run is saved in reports/revamp/history/.
 */
export default defineConfig({
  ...base,
  testDir: './tests/revamp',
  testIgnore: [],
  outputDir: 'test-results-revamp',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-revamp' }], ['./reporters/story-report.ts']],
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chromium', viewport: { width: 1440, height: 900 } }, grepInvert: /@responsive/ },
    { name: 'responsive', use: { ...devices['Pixel 7'], channel: 'chromium' }, grep: /@responsive/ },
  ],
});
