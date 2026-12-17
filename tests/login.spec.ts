import { test, expect, waitForAppReady, trackAppRequests } from '../fixtures';

// UI checks only — no real OTP is requested.
test.describe('Login page', () => {
  test.beforeEach(async ({ loginPage }) => { await loginPage.goto(); });

  test('renders login options @smoke @mobile', async ({ page, loginPage }) => {
    await expect(page).toHaveTitle(/Login/);
    await expect(loginPage.heading).toBeVisible();
    await expect(loginPage.mobileTab).toBeVisible();
    await expect(loginPage.emailTab).toBeVisible();
    await expect(loginPage.phoneInput).toBeVisible();
    await expect(loginPage.facebookButton).toBeVisible();
    await expect(loginPage.gmailButton).toBeVisible();
  });

  test('E-mail tab shows an email field', async ({ page, loginPage }) => {
    await loginPage.emailTab.click();
    await expect(page.getByRole('textbox', { name: /mail/i })).toBeVisible();
  });

  test('Continue with empty phone does not leave the page', async ({ page, loginPage }) => {
    await loginPage.continueButton.click();
    await expect(page).toHaveURL(/\/en\/login/);
  });

  test('"Connect with Apple" is offered on macOS', async ({ browser }) => {
    const ctx = await browser.newContext({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
    const page = await ctx.newPage();
    trackAppRequests(page); // this page is not the fixture page, so start tracking here
    await page.goto('/en/login', { waitUntil: 'domcontentloaded' });
    await waitForAppReady(page);
    await expect(page.getByRole('button', { name: 'Connect with Apple' })).toBeVisible();
    await ctx.close();
  });

  test('copyright year is current', async ({ page }) => {
    test.fail(true, 'KNOWN BUG: login page footer still says © 2025 (site footer says 2026)');
    await expect(page.getByText(/Copyright ©/)).toContainText(String(new Date().getFullYear()));
  });
});
