import { test, expect } from '../../fixtures';
import { tc, knownBug, blocked } from './tc';
import { SearchResultsPage } from '../../pages/SearchResultsPage';
import { isoDate } from '../../fixtures';

test.describe('Header', () => {
  test.beforeEach(async ({ homePage }) => { await homePage.goto(); });

  test(tc(1), async ({ homePage: h }) => {
    for (const el of [h.logo, h.offersLink, h.loyaltyLink, h.myBookingButton, h.signInButton,
      h.themeLight, h.themeDark, h.currencyButton, h.langEn, h.langAr]) {
      await expect(el).toBeVisible();
    }
    await expect(h.header.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Black' })).toBeVisible();
    await expect(h.currencyButton).toContainText('SAR');
  });

  test(tc(2), async ({ page, homePage: h }) => {
    await h.clickAndWaitForURL(h.offersLink, /\/en\/offers$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Current offers');
  });

  test(tc(3), async ({ page, homePage: h }) => {
    await h.clickAndWaitForURL(h.loyaltyLink, /\/en\/loyalty$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Your stays pay you back');
  });

  test(tc(4), async ({ page, homePage: h }) => {
    knownBug('Black does not open a Black page (/en/black redirects to home)');
    await h.header.getByRole('button', { name: 'Black' }).click();
    await expect(page).toHaveURL(/black/i, { timeout: 10_000 });
  });

  test(tc(5), async ({ homePage: h }) => {
    await h.clickAndWaitForURL(h.myBookingButton, /\/en\/login/);
  });

  test(tc(6), async ({ page, homePage: h }) => {
    await h.clickAndWaitForURL(h.signInButton, /\/en\/login/);
    await expect(page.getByRole('heading', { name: 'Access to your account' })).toBeVisible();
  });

  test(tc(7), async ({ homePage: h }) => {
    await h.clickAndWaitForURL(h.offersLink, /\/en\/offers$/);
    await h.clickAndWaitForURL(h.logo, /\/en\/?$/);
    await expect(h.heroHeading).toBeVisible();
  });

  test(tc(8), async ({ page, homePage: h }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.reload();
    await expect(h.logo).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, 'no horizontal scroll on mobile').toBeLessThanOrEqual(1);
  });
});

test.describe('Language', () => {
  test.beforeEach(async ({ homePage }) => { await homePage.goto(); });

  test(tc(9), async ({ page, homePage: h }) => {
    await h.langAr.click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(h.heroHeading).toContainText('فنادق حول العالم');
    expect(new URL(page.url()).pathname).not.toMatch(/^\/en/);
  });

  test(tc(10), async ({ page, homePage: h }) => {
    await h.langAr.click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await h.langEn.click();
    await expect(page).toHaveURL(/\/en/);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(h.heroHeading).toContainText('Hotels worldwide');
  });

  test(tc(11), async ({ page, homePage: h }) => {
    await h.langAr.click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  });

  test(tc(12), async ({ page, homePage: h }) => {
    await h.clickAndWaitForURL(h.offersLink, /\/en\/offers$/);
    await h.langAr.click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page).toHaveURL(/\/offers/);
  });
});

test.describe('Currency', () => {
  test.beforeEach(async ({ homePage }) => { await homePage.goto(); });

  test(tc(13), async ({ page, homePage: h }) => {
    await h.currencyButton.click();
    const menu = page.getByRole('menu');
    for (const c of ['SAR', 'AED', 'QAR', 'BHD', 'KWD', 'OMR', 'GBP', 'EUR', 'USD']) {
      await expect(menu.getByRole('menuitem', { name: new RegExp(`${c}$`) })).toBeVisible();
    }
    await expect(menu.getByRole('menuitem')).toHaveCount(9);
  });

  test(tc(14), async ({ homePage: h, resultsPage: r }) => {
    await h.switchCurrency('USD');
    await expect(h.currencyButton).toContainText('USD');
    // price filter on the results page is shown in the selected currency
    await r.open(SearchResultsPage.cityUrl({ checkin: isoDate(30), checkout: isoDate(31) }));
    await r.waitForPageShell();
    await expect(r.page.getByRole('textbox', { name: 'Minimum price' })).toHaveValue(/USD/);
  });

  test(tc(15), async ({ page, homePage: h }) => {
    await h.switchCurrency('AED');
    await expect(h.currencyButton).toContainText('AED');
    await page.reload();
    await expect(h.currencyButton).toContainText('AED');
    await h.clickAndWaitForURL(h.offersLink, /\/en\/offers$/);
    await expect(h.currencyButton).toContainText('AED');
  });
});

test.describe('Theme', () => {
  test.beforeEach(async ({ homePage }) => { await homePage.goto(); });

  test(tc(16), async ({ page, homePage: h }) => {
    knownBug('Clicking Dark keeps Light selected; color-scheme stays light');
    await h.themeDark.click();
    await expect(h.themeDark).toHaveAttribute('aria-checked', 'true', { timeout: 5_000 });
    await expect(page.locator('html')).toHaveAttribute('style', /color-scheme:\s*dark/, { timeout: 5_000 });
  });

  test(tc(17), async () => {
    blocked('Depends on Dark theme working (TC-016 known bug)');
  });

  test(tc(18), async ({ page, homePage: h }) => {
    knownBug('Dark theme cannot be selected, so it cannot persist (TC-016)');
    await h.themeDark.click();
    await page.reload();
    await expect(h.themeDark).toHaveAttribute('aria-checked', 'true', { timeout: 5_000 });
  });
});
