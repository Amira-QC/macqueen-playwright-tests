import { test, expect, waitForAppReady } from '../fixtures';

test.describe('Home page', () => {
  test.beforeEach(async ({ homePage }) => { await homePage.goto(); });

  test('loads with correct title and hero @smoke @mobile', async ({ page, homePage }) => {
    await expect(page).toHaveTitle(/MacQueen/);
    await expect(homePage.heroHeading).toContainText('Hotels worldwide');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  });

  test('search form shows default values @smoke', async ({ homePage }) => {
    await expect(homePage.whereInput).toHaveAttribute('placeholder', 'Search destinations');
    await expect(homePage.whenButton).toContainText(/\d{1,2} \w{3} - \d{1,2} \w{3}/);
    await expect(homePage.whoButton).toContainText('2 adults - 1 room');
    await expect(homePage.searchButton).toBeEnabled();
  });

  test('main sections are rendered', async ({ homePage }) => {
    await expect(homePage.featuredHotels).toBeVisible();
    await expect(homePage.latestOffers.getByRole('heading', { name: 'Our latest offers' })).toBeVisible();
    await expect(homePage.popularSaudi.getByRole('heading', { name: 'Popular hotels in Saudi Arabia' })).toBeVisible();
    await expect(homePage.whyBook.getByRole('heading', { name: 'Fixed Prices' })).toBeVisible();
  });

  test('popular Saudi hotels tabs switch city', async ({ homePage }) => {
    const riyadh = homePage.popularSaudi.getByRole('button', { name: 'Riyadh', exact: true });
    await riyadh.click();
    await expect(riyadh).toHaveAttribute('aria-pressed', 'true');
    await expect(homePage.popularSaudi.getByRole('button', { name: 'Mecca', exact: true })).toHaveAttribute('aria-pressed', 'false');
  });

  test('"All offers" link goes to offers page', async ({ page, homePage }) => {
    await homePage.clickAndWaitForURL(homePage.latestOffers.getByRole('link', { name: 'All offers' }), /\/en\/offers$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Current offers');
  });

  test('no console errors on load', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForAppReady(page);
    expect(errors, `JS errors:\n${errors.join('\n')}`).toEqual([]);
  });
});
