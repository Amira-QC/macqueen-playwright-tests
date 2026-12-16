import { test, expect } from '../../fixtures';
import { tc, visit, knownBug, blocked } from './tc';
import type { Browser } from '@playwright/test';

const HOTEL_URL = /\/en\/[A-Z]{2}\/[^/]+\/[^/?]+\?data=/;

/** A context WITHOUT the popup-suppression flags, to test the popups themselves. */
async function freshPage(browser: Browser) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await visit(page, '/en');
  return { ctx, page };
}

test.describe('Home', () => {
  test.beforeEach(async ({ homePage }) => { await homePage.goto(); });

  test(tc(19), async ({ page, homePage: h }) => {
    await expect(h.heroHeading).toContainText('Hotels worldwide');
    await expect(h.heroHeading).toContainText('The better deal, already found');
    await expect(page.getByText('Four- and five-star hotels worldwide, at the best price we can guarantee.')).toBeVisible();
  });

  test(tc(20), async ({ homePage: h }) => {
    const cards = h.featuredHotels.getByRole('button').filter({ hasText: /\d\.\d/ });
    await expect(cards.first()).toHaveAccessibleName(/(Excellent|Very Good|Good|Exceptional) \d\.\d .+/);
    const img = h.featuredHotels.getByRole('img').first();
    const before = await img.getAttribute('alt');
    await h.clickAndAssert(h.featuredHotels.getByRole('button', { name: 'Next' }), async () => {
      expect(await img.getAttribute('alt')).not.toBe(before);
    });
  });

  test(tc(21), async ({ page, homePage: h }) => {
    const card = h.featuredHotels.getByRole('button').filter({ hasText: /\d\.\d/ }).first();
    const name = (await card.innerText()).split('\n').find(l => l && !/^\d|Excellent|Very Good|Good|Exceptional/.test(l)) ?? '';
    await h.clickAndWaitForURL(card, HOTEL_URL);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(name.trim());
  });

  test(tc(22), async ({ homePage: h }) => {
    const list = h.popularSaudi.getByRole('region', { name: 'Popular hotels in Saudi Arabia' });
    const before = await list.innerText();
    const riyadh = h.popularSaudi.getByRole('button', { name: 'Riyadh', exact: true });
    await riyadh.click();
    await expect(riyadh).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => list.innerText(), { message: 'hotel list should change' }).not.toBe(before);
  });

  test(tc(23), async ({ homePage: h }) => {
    const prev = h.popularSaudi.getByRole('button', { name: 'Previous' });
    const next = h.popularSaudi.getByRole('button', { name: 'Next' });
    await expect(prev).toBeDisabled();
    await h.clickAndAssert(next, async () => { await expect(prev).toBeEnabled({ timeout: 2_000 }); });
    await prev.click();
    await expect(prev).toBeDisabled();
  });

  test(tc(24), async ({ page, homePage: h }) => {
    const card = h.popularSaudi.getByRole('region').getByRole('button').first();
    await h.clickAndWaitForURL(card, HOTEL_URL);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test(tc(25), async ({ page, homePage: h }) => {
    const region = page.getByRole('region', { name: 'Trending destinations' }).first();
    const card = region.getByRole('button').filter({ hasText: /hotels/ }).first();
    await expect(card).toContainText(/\d+\+ hotels/);
    await h.clickAndWaitForURL(card, /\/hotels\/|\/destinations\//);
  });

  test(tc(26), async ({ page }) => {
    const region = page.getByRole('region', { name: 'Stays for every kind of trip' }).first();
    const beach = region.getByRole('button', { name: 'Beach', exact: true });
    await beach.click();
    await expect(beach).toHaveAttribute('aria-pressed', 'true');
    await expect(region.getByRole('button', { name: 'Family getaways' })).toHaveAttribute('aria-pressed', 'false');
  });

  test(tc(27), async ({ page }) => {
    knownBug('A "Popular hotels worldwide" tab is labelled "New Contenet" (typo)');
    const region = page.getByRole('region', { name: 'Popular hotels worldwide' }).first();
    const gcc = region.getByRole('button', { name: 'GCC', exact: true });
    await gcc.click();
    await expect(gcc).toHaveAttribute('aria-pressed', 'true');
    await expect(region.getByRole('button', { name: /Contenet/ })).toHaveCount(0);
  });

  test(tc(28), async ({ homePage: h }) => {
    const w = h.whyBook;
    for (const t of ['Fixed Prices', 'Exclusive Offers', 'Luxury Stay']) await expect(w.getByRole('heading', { name: t })).toBeVisible();
    await expect(w).toContainText(/Free cancellation\s*on every booking/);
    for (const v of ['3M+', '6M+', '24/7', '4–5']) await expect(w.getByRole('definition').filter({ hasText: v })).toBeVisible();
  });

  test(tc(29), async ({ page }) => {
    const hrefs = await page.locator('a[href*="apps.apple.com"], a[href*="play.google.com"]')
      .evaluateAll(as => as.map(a => (a as HTMLAnchorElement).href));
    expect(hrefs.some(h => h.includes('apps.apple.com') && h.includes('id1495088277'))).toBe(true);
    expect(hrefs.some(h => h.includes('play.google.com') && h.includes('com.zeidex.macqueen'))).toBe(true);
  });

  test(tc(30), async ({ browser }) => {
    const { ctx, page } = await freshPage(browser);
    await page.getByRole('button', { name: 'Later', exact: true }).click({ timeout: 20_000 }).catch(() => {});
    await expect(page.getByText('Share the Joy & Earn 100 SAR')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Maybe later' }).click();
    await expect(page.getByText('Share the Joy & Earn 100 SAR')).toBeHidden();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(8_000); // the popup appears after a delay; make sure it does not come back
    await expect(page.getByText('Share the Joy & Earn 100 SAR')).toBeHidden();
    await ctx.close();
  });

  test(tc(31), async ({ browser }) => {
    const { ctx, page } = await freshPage(browser);
    await page.getByRole('button', { name: 'Later', exact: true }).click({ timeout: 20_000 }).catch(() => {});
    await page.getByRole('button', { name: 'Share & Earn' }).click({ timeout: 20_000 });
    // a guest must be asked to sign in (login dialog) before getting a referral link
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Access to your account' })).toBeVisible({ timeout: 15_000 });
    await ctx.close();
  });

  test(tc(32), async ({ browser }) => {
    const { ctx, page } = await freshPage(browser);
    await expect(page.getByRole('heading', { name: /Enable notifications/ })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Later', exact: true }).click();
    await expect(page.getByRole('heading', { name: /Enable notifications/ })).toBeHidden();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(8_000);
    await expect(page.getByRole('heading', { name: /Enable notifications/ })).toBeHidden();
    await ctx.close();
  });

  test(tc(33), async ({ page }) => {
    const holder = page.locator('.woot-widget-holder');
    await expect(holder).toBeAttached({ timeout: 30_000 });
    if (await holder.evaluate(e => e.classList.contains('woot--hide')) && !(await page.locator('.woot-widget-bubble').count())) {
      blocked('Chat widget (Chatwoot) loads hidden with no launcher button on the page; confirm with dev how chat should be opened');
    }
    // Chatwoot live-chat widget: bubble opens the chat iframe
    const bubble = page.locator('.woot-widget-bubble, .woot--bubble-holder button').first();
    await expect(bubble).toBeVisible({ timeout: 30_000 });
    await bubble.click();
    await expect(page.locator('#chatwoot_live_chat_widget')).toBeVisible({ timeout: 15_000 });
  });
});
