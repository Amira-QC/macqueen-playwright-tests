import { test, expect } from '../fixtures';

test.describe('Mobile layout', () => {
  test('home search form is usable on mobile @mobile @mobile-only', async ({ homePage, page }) => {
    await homePage.goto();
    await expect(homePage.searchButton).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, 'no horizontal scroll').toBeLessThanOrEqual(1);
  });
});
