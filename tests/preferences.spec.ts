import { test, expect } from '../fixtures';

test.describe('Language, currency & theme', () => {
  test.beforeEach(async ({ homePage }) => { await homePage.goto(); });

  test('switching to Arabic flips layout to RTL @smoke', async ({ page, homePage }) => {
    await homePage.langAr.click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(homePage.heroHeading).toContainText('فنادق حول العالم');
  });

  test('switching back to English restores LTR', async ({ page, homePage }) => {
    await homePage.langAr.click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await homePage.langEn.click();
    await expect(page).toHaveURL(/\/en/);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  });

  test('currency menu lists supported currencies', async ({ page, homePage }) => {
    await homePage.currencyButton.click();
    const menu = page.getByRole('menu');
    for (const c of ['SAR', 'AED', 'QAR', 'BHD', 'KWD', 'OMR', 'GBP', 'EUR', 'USD']) {
      await expect(menu.getByRole('menuitem', { name: new RegExp(`${c}$`) })).toBeVisible();
    }
  });

  test('changing currency updates header', async ({ homePage }) => {
    await homePage.switchCurrency('USD');
    await expect(homePage.currencyButton).toContainText('USD');
  });

  test('dark theme toggle applies dark color scheme', async ({ page, homePage }) => {
    test.fail(true, 'KNOWN BUG: clicking "Dark" keeps "Light" checked and color-scheme stays light');
    await homePage.themeDark.click();
    await expect(homePage.themeDark).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('html')).toHaveAttribute('style', /color-scheme:\s*dark/);
  });
});
