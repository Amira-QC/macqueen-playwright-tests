import { test, expect, waitForAppReady } from '../fixtures';
import { HomePage } from '../pages/HomePage';

const pages = [
  { path: '/en/offers', h1: /Current offers/ },
  { path: '/en/loyalty', h1: /Your stays pay you back/ },
  { path: '/en/contact-us', h1: /Contact Us Anytime/ },
  { path: '/en/about-us', h1: /About Us/ },
  { path: '/en/destinations', h1: /Hotel Destinations Worldwide/ },
  { path: '/en/careers', h1: /.+/ },
  { path: '/en/terms', h1: /.+/ },
  { path: '/en/privacy', h1: /.+/ },
];

test.describe('Navigation & static pages', () => {
  for (const { path, h1 } of pages) {
    test(`${path} responds 200 and renders H1 @smoke`, async ({ page }) => {
      const res = await page.goto(path, { waitUntil: 'domcontentloaded' });
      expect(res?.status(), `${path} status`).toBe(200);
      await waitForAppReady(page);
      await expect(page.getByRole('heading', { level: 1 }).first()).toHaveText(h1);
      await expect(page).toHaveTitle(/MacQueen/);
    });
  }

  test('header links work', async ({ page }) => {
    const home = new HomePage(page);
    await home.goto();
    await home.clickAndWaitForURL(home.offersLink, /\/en\/offers$/);
    await home.clickAndWaitForURL(home.loyaltyLink, /\/en\/loyalty$/);
    await home.clickAndWaitForURL(home.logo, /\/en\/?$/);
  });

  test('Sign in goes to login page', async ({ page, homePage }) => {
    await homePage.goto();
    await homePage.clickAndWaitForURL(homePage.signInButton, /\/en\/login/);
  });

  test('footer has contact info and legal links', async ({ homePage }) => {
    await homePage.goto();
    const f = homePage.footer;
    await expect(f.getByRole('link', { name: 'support@macqueen.co' })).toHaveAttribute('href', 'mailto:support@macqueen.co');
    await expect(f.getByRole('link', { name: '+966504650365' })).toHaveAttribute('href', /wa\.me\/966504650365/);
    await expect(f.getByRole('link', { name: 'Terms & Conditions' })).toHaveAttribute('href', '/en/terms');
    await expect(f.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/en/privacy');
    await expect(f.getByText(/Copyright © \d{4} MacQueen/)).toBeVisible();
  });

  test('footer social links point to real profiles', async ({ homePage }) => {
    test.fail(true, 'KNOWN BUG: Twitter/X link is a placeholder (https://x.com/)');
    await homePage.goto();
    const social = homePage.footer.getByRole('list', { name: 'MacQueen on social media' }).getByRole('link');
    const hrefs = await social.evaluateAll(els => els.map(e => (e as HTMLAnchorElement).href));
    for (const href of hrefs) {
      expect(new URL(href).pathname.length, `social link should point to a profile: ${href}`).toBeGreaterThan(1);
    }
  });

  test('unknown page returns 404', async ({ page }) => {
    test.fail(true, 'KNOWN BUG (SEO): unknown URLs redirect to the home page with HTTP 200 (soft 404)');
    const res = await page.goto('/en/this-page-does-not-exist-123');
    expect(res?.status()).toBe(404);
  });
});
