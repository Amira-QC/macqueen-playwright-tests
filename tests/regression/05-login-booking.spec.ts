import { test, expect } from '../../fixtures';
import { tc, visit, creds, needsLogin, needsCard, manual, blocked, knownBug } from './tc';
import type { Page } from '@playwright/test';

/*
 * Login / checkout / payment / my-booking.
 * Credentials and card data are read ONLY from the local .env file (see .env.example) — never hard-code them.
 * NOTE: the checkout and payment screens could not be reached while these tests were written
 * (no rooms were available and no test account was used), so their selectors are role/text based
 * best guesses. Run them locally with .env and send back the report to tune them.
 */

/**
 * Email + password login. `startUrl` lets a test keep query params such as ?redirect=.
 * SITE BUG (Dec 2026): if Continue is clicked before the page has its push device token,
 * POST /api/v2/verify/send goes out with an empty device_token and returns 422
 * ("hash code field is required when agent type is mobile"); the page shows no error and stays
 * on the e-mail step. We retry Continue (max 3 tries) and record it as a SITE-BUG note,
 * which the report shows next to the test case.
 */
async function emailLogin(page: Page, email: string, password: string, startUrl = '/en/login') {
  await visit(page, startUrl);
  await page.getByRole('button', { name: 'E-mail' }).click();
  await page.getByRole('textbox', { name: /e-?mail/i }).fill(email);
  const pwd = page.locator('input[type="password"]').first();
  for (let attempt = 1; !(await pwd.isVisible().catch(() => false)); attempt++) {
    const sent = page.waitForResponse(r => r.url().includes('/api/v2/verify/send') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Continue' }).click();
    const res = await sent;
    if (res.ok()) break;
    const body = (await res.text().catch(() => '')).slice(0, 150);
    test.info().annotations.push({
      type: 'issue',
      description: `SITE-BUG: login Continue failed silently, verify/send returned ${res.status()} ${body} (try ${attempt}, retried)`,
    });
    if (attempt >= 3) throw new Error(`Login blocked: verify/send returned ${res.status()} on 3 tries: ${body}`);
    await page.waitForTimeout(3_000); // give the page time to get its device token
  }
  await pwd.fill(password);
  await page.getByRole('button', { name: /continue|log ?in|sign ?in/i }).last().click();
}
const loggedIn = (page: Page) => expect(page.getByRole('banner').getByRole('button', { name: 'Sign in' })).toBeHidden({ timeout: 20_000 });

/** Logs in, opens the test hotel 60 days ahead and selects the first available room. */
async function reachCheckout(page: Page) {
  await emailLogin(page, creds.email, creds.password);
  await loggedIn(page);
  await visit(page, '/en');
  await page.getByRole('button', { name: /Swissotel Makkah Mecca/ }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const rooms = page.getByRole('main').filter({ has: page.getByRole('heading', { name: 'Choose your room' }) }).last();
  // isVisible() does not wait, so wait for either a room button or the "No rooms available" heading
  const roomButton = rooms.getByRole('button', { name: /select|reserve|book/i }).first();
  const noRooms = rooms.getByRole('heading', { name: /No rooms available/ });
  await expect(roomButton.or(noRooms).first()).toBeVisible({ timeout: 30_000 });
  if (await noRooms.isVisible()) {
    blocked('No rooms available on the test hotel — choose other dates/hotel in reachCheckout()');
  }
  await rooms.getByRole('button', { name: /select|reserve|book/i }).first().click();
  await expect(page).toHaveURL(/checkout|booking|passenger|payment/i, { timeout: 30_000 });
}

async function payWith(page: Page, number: string, exp: string, cvv: string) {
  // card fields are often inside a payment-provider iframe
  const scope = page.frameLocator('iframe[name*="card" i], iframe[src*="pay" i]').first();
  const field = async (re: RegExp, v: string) => {
    const inPage = page.getByRole('textbox', { name: re });
    if (await inPage.count()) await inPage.first().fill(v); else await scope.getByRole('textbox', { name: re }).first().fill(v);
  };
  await field(/card number/i, number);
  await field(/expir|mm ?\/ ?yy/i, exp);
  await field(/cvv|cvc|security code/i, cvv);
  await page.getByRole('button', { name: /pay|complete|confirm/i }).last().click();
}

test.describe('Login', () => {
  test.beforeEach(async ({ loginPage }) => { await loginPage.goto(); });

  test(tc(78), async ({ page, loginPage: l }) => {
    await expect(l.heading).toBeVisible();
    for (const el of [l.mobileTab, l.emailTab, l.phoneInput, l.continueButton, l.facebookButton, l.gmailButton]) await expect(el).toBeVisible();
    await expect(page.getByRole('button', { name: /\+966/ })).toBeVisible();
  });

  test(tc(79), async ({ page, loginPage: l }) => {
    await l.emailTab.click();
    await expect(page.getByRole('textbox', { name: /e-?mail/i })).toBeVisible();
    await expect(l.phoneInput).toBeHidden();
    await l.mobileTab.click();
    await expect(l.phoneInput).toBeVisible();
  });

  test(tc(80), async ({ page }) => {
    needsLogin();
    await emailLogin(page, creds.email, creds.password);
    await loggedIn(page);
  });

  test(tc(81), async ({ page }) => {
    needsLogin();
    await emailLogin(page, creds.email, `${creds.password}-wrong`);
    await expect(page.getByText(/incorrect|invalid|wrong/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/\/login/);
  });

  test(tc(82), async () => { manual('Continue with a new email starts sign-up/OTP email; run on a test environment'); });

  test(tc(83), async ({ page, loginPage: l }) => {
    await l.emailTab.click();
    const email = page.getByRole('textbox', { name: 'E-mail' });
    await email.fill('abc@');
    await expect(l.continueButton, 'Continue stays disabled for an invalid email').toBeDisabled();
    await email.fill('qa.user@example.com');
    await expect(l.continueButton).toBeEnabled();
  });

  test(tc(84), async ({ page, loginPage: l }) => {
    await l.continueButton.click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/required|enter (a|your)|invalid/i).first(), 'an empty submit should show a validation message').toBeVisible({ timeout: 10_000 });
  });

  test(tc(85), async () => { manual('Needs a real OTP sent by SMS to a test phone number'); });

  test(tc(86), async ({ page, loginPage: l }) => {
    await l.phoneInput.fill('12');
    await expect(l.continueButton, 'Continue stays disabled for an invalid mobile number').toBeDisabled();
  });

  test(tc(87), async () => { manual('Needs a real OTP flow on a test phone number'); });

  test(tc(88), async ({ page, loginPage: l }) => {
    await page.getByRole('button', { name: /\+966/ }).click();
    const search = page.getByRole('textbox', { name: /search/i }).or(page.getByPlaceholder(/search/i)).first();
    if (await search.isVisible().catch(() => false)) await search.fill('United Arab Emirates');
    await page.getByText(/United Arab Emirates|\+971/).first().click();
    await expect(page.getByRole('button', { name: /\+971/ })).toBeVisible();
    await expect(l.phoneInput).toBeVisible();
  });

  test(tc(89), async ({ loginPage: l }) => {
    knownBug('The "Connect with Gmail" button uses the Facebook icon (img alt "fb")');
    await expect(l.facebookButton).toBeVisible();
    await expect(l.gmailButton).toBeVisible();
    await expect(l.gmailButton.getByRole('img')).not.toHaveAttribute('alt', 'fb');
  });

  test(tc(90), async ({ page }) => {
    needsLogin();
    await emailLogin(page, creds.email, creds.password, '/en/login?redirect=/loyalty');
    await expect(page).toHaveURL(/\/loyalty/, { timeout: 20_000 });
  });

  test(tc(91), async ({ page }) => {
    needsLogin();
    await emailLogin(page, creds.email, creds.password);
    await loggedIn(page);
    await page.getByRole('banner').getByRole('button').last().click();
    await page.getByRole('menuitem', { name: /log ?out|sign ?out/i }).or(page.getByRole('button', { name: /log ?out|sign ?out/i })).first().click();
    await expect(page.getByRole('banner').getByRole('button', { name: 'Sign in' })).toBeVisible({ timeout: 15_000 });
  });
});

test.describe('Checkout', () => {
  test(tc(92), async ({ page }) => {
    needsLogin();
    await reachCheckout(page);
    await expect(page.getByText('Swissotel Makkah').first()).toBeVisible();
    await expect(page.getByText(/total/i).first()).toBeVisible();
    await expect(page.getByText(/tax/i).first()).toBeVisible();
  });

  test(tc(93), async ({ page }) => {
    needsLogin();
    await reachCheckout(page);
    await page.getByRole('button', { name: /continue|next|proceed/i }).first().click();
    await expect(page.getByText(/payment|card number/i).first()).toBeVisible({ timeout: 20_000 });
  });

  test(tc(94), async ({ page }) => {
    needsLogin();
    test.skip(!process.env.MQ_COUPON, 'NEEDS-TEST-DATA: set MQ_COUPON (a coupon valid for the test hotel) in .env');
    await reachCheckout(page);
    await page.getByRole('textbox', { name: /coupon|promo/i }).fill(process.env.MQ_COUPON!);
    await page.getByRole('button', { name: /apply/i }).click();
    await expect(page.getByText(/discount|coupon applied/i).first()).toBeVisible({ timeout: 15_000 });
  });

  test(tc(95), async ({ page }) => {
    needsLogin();
    await reachCheckout(page);
    await page.getByRole('textbox', { name: /coupon|promo/i }).fill('INVALID-QA-123');
    await page.getByRole('button', { name: /apply/i }).click();
    await expect(page.getByText(/invalid|not valid|expired|not found/i).first()).toBeVisible({ timeout: 15_000 });
  });

  test(tc(96), async ({ page }) => {
    needsLogin();
    test.skip(!process.env.MQ_COUPON, 'NEEDS-TEST-DATA: set MQ_COUPON in .env');
    await reachCheckout(page);
    await page.getByRole('textbox', { name: /coupon|promo/i }).fill(process.env.MQ_COUPON!);
    await page.getByRole('button', { name: /apply/i }).click();
    await page.getByRole('button', { name: /remove/i }).first().click();
    await expect(page.getByText(/discount/i)).toHaveCount(0, { timeout: 15_000 });
  });

  test(tc(97), async ({ page }) => {
    needsLogin();
    manual('Price on results cannot be read while the results page does not load (TC-049); compare hotel details vs checkout manually');
  });
});

test.describe('Payment & booking (creates and cancels a real test booking)', () => {
  test.describe.configure({ mode: 'serial' });
  let confirmationUrl = '';

  test(tc(98), async ({ page }) => {
    needsLogin();
    await reachCheckout(page);
    await page.getByRole('button', { name: /continue|next|proceed/i }).first().click();
    for (const m of [/visa|card/i, /mada/i]) await expect(page.getByText(m).first()).toBeVisible({ timeout: 20_000 });
  });

  test(tc(99), async ({ page }) => {
    needsCard();
    await reachCheckout(page);
    await page.getByRole('button', { name: /continue|next|proceed/i }).first().click();
    await payWith(page, creds.card, creds.cardExp, creds.cardCvv);
    await expect(page.getByText(/confirmed|booking (number|reference)|thank you/i).first()).toBeVisible({ timeout: 60_000 });
    confirmationUrl = page.url();
  });

  test(tc(108), async ({ page }) => {
    needsCard();
    test.skip(!confirmationUrl, 'BLOCKED: TC-099 did not create a booking');
    await emailLogin(page, creds.email, creds.password);
    await visit(page, confirmationUrl);
    for (const m of [/booking (number|reference|id)/i, /Swissotel Makkah/, /total|paid/i]) await expect(page.getByText(m).first()).toBeVisible();
  });

  test(tc(110), async ({ page }) => {
    needsLogin();
    await emailLogin(page, creds.email, creds.password);
    await loggedIn(page);
    await page.getByRole('button', { name: 'My booking' }).click();
    await expect(page.getByText(/Swissotel|booking/i).first()).toBeVisible({ timeout: 20_000 });
  });

  test(tc(111), async ({ page }) => {
    needsLogin();
    await emailLogin(page, creds.email, creds.password);
    await loggedIn(page);
    await page.getByRole('button', { name: 'My booking' }).click();
    await page.getByRole('link').filter({ hasText: /Swissotel|booking/i }).first().click();
    await expect(page.getByText(/booking (number|reference|id)/i).first()).toBeVisible({ timeout: 20_000 });
  });

  test(tc(112), async ({ page }) => {
    needsCard();
    test.skip(!confirmationUrl, 'BLOCKED: TC-099 did not create a booking to cancel');
    await emailLogin(page, creds.email, creds.password);
    await visit(page, confirmationUrl);
    await page.getByRole('button', { name: /cancel/i }).first().click();
    await page.getByRole('button', { name: /confirm|yes/i }).last().click();
    await expect(page.getByText(/cancell?ed/i).first()).toBeVisible({ timeout: 30_000 });
  });

  test(tc(100), async ({ page }) => {
    needsCard();
    test.skip(!process.env.MQ_DECLINE_CARD, 'NEEDS-TEST-DATA: set MQ_DECLINE_CARD (provider decline test card) in .env');
    await reachCheckout(page);
    await page.getByRole('button', { name: /continue|next|proceed/i }).first().click();
    await payWith(page, process.env.MQ_DECLINE_CARD!, creds.cardExp, creds.cardCvv);
    await expect(page.getByText(/declined|failed|unsuccessful/i).first()).toBeVisible({ timeout: 60_000 });
  });

  for (const [n, number, exp, cvv, msg] of [
    [101, '4242424242424241', null, null, /invalid|card number/i],
    [102, null, '01/20', null, /expired|invalid|expiry/i],
    [103, null, null, '1', /invalid|cvv|cvc|security/i],
  ] as const) {
    test(tc(n), async ({ page }) => {
      needsCard();
      await reachCheckout(page);
      await page.getByRole('button', { name: /continue|next|proceed/i }).first().click();
      await payWith(page, number ?? creds.card, exp ?? creds.cardExp, cvv ?? creds.cardCvv);
      await expect(page.getByText(msg).first()).toBeVisible({ timeout: 20_000 });
      await expect(page.getByText(/confirmed|thank you/i)).toHaveCount(0);
    });
  }

  test(tc(104), async () => { manual('3-D Secure challenge needs the provider test page/OTP'); });
  test(tc(105), async () => { manual('3-D Secure cancellation needs the provider test page'); });
  test(tc(106), async () => { manual('Double-submit creates real charges; verify once manually with the provider dashboard'); });
  test(tc(107), async () => { manual('Refresh during processing needs manual timing and a provider dashboard check'); });
  test(tc(109), async () => { manual('Needs access to the test account mailbox'); });
  test(tc(113), async () => { manual('Needs an existing non-refundable booking on the test account'); });
  test(tc(114), async () => { manual('Needs a second test account with no bookings'); });
});
