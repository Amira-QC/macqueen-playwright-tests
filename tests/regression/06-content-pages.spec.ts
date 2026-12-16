import { test, expect } from '../../fixtures';
import { tc, visit, knownBug } from './tc';

test.describe('Offers', () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, '/en/offers');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Current offers');
  });

  test(tc(115), async ({ page, homePage: h }) => {
    const group = page.getByRole('group', { name: 'Offer categories' });
    await expect(group.getByRole('button', { name: 'All offers' })).toHaveAttribute('aria-pressed', 'true');
    const tab = group.getByRole('button', { name: 'Promo codes' });
    await h.clickAndAssert(tab, async () => { await expect(tab).toHaveAttribute('aria-pressed', 'true', { timeout: 3_000 }); });
  });

  test(tc(116), async ({ page, homePage: h }) => {
    knownBug('National Day offer card says "Stay 1 Oct – 15 Nov" but the details page says 1 Dec 2026 – 31 Jan 2027');
    const card = page.getByRole('link').filter({ hasText: /National Day/i }).first();
    const cardText = await card.innerText();
    const stay = cardText.match(/Stay ([^\n·]+)/)?.[1]?.trim() ?? '';
    await h.clickAndWaitForURL(card, /\/offers\/.+/);
    await expect(page.getByRole('main').first()).toContainText(stay.split('–')[0].trim(), { timeout: 10_000 });
  });
});

test.describe('Offer Details', () => {
  test(tc(117), async ({ page, homePage: h }) => {
    await visit(page, '/en/offers');
    await h.clickAndWaitForURL(page.getByRole('main').getByRole('link').filter({ hasText: /Book by|Stay/ }).first(), /\/offers\/.+/);
    await expect(page.getByRole('button', { name: /Copy code/i })).toBeVisible();
    await expect(page.getByText('Find hotels for this offer')).toBeVisible();
  });
});

test.describe('Loyalty', () => {
  test.beforeEach(async ({ page }) => { await visit(page, '/en/loyalty'); });

  test(tc(118), async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Your stays pay you back');
    await expect(page.getByRole('main').first().getByRole('heading', { level: 2 }).first()).toBeVisible();
  });

  test(tc(119), async ({ page, homePage: h }) => {
    await h.clickAndWaitForURL(page.getByRole('main').first().getByRole('link', { name: /sign in/i }).or(
      page.getByRole('main').first().getByRole('button', { name: /sign in/i })).first(), /\/login/);
  });

  test(tc(120), async ({ page, homePage: h }) => {
    await h.clickAndWaitForURL(page.getByRole('main').first().getByRole('link', { name: /find a hotel/i }).or(
      page.getByRole('main').first().getByRole('button', { name: /find a hotel/i })).first(), /\/en\/?($|\?|#)|hotels/);
  });
});

test.describe('Prime', () => {
  test.beforeEach(async ({ page }) => { await visit(page, '/en/prime'); });

  test(tc(121), async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Join Prime' }).or(page.getByRole('link', { name: 'Join Prime' })).first()).toBeVisible();
  });

  test(tc(122), async ({ page, homePage: h }) => {
    const tabs = page.getByRole('tablist', { name: 'Billing period' });
    const yearly = tabs.getByRole('tab', { name: 'Yearly' });
    const monthly = tabs.getByRole('tab', { name: 'Monthly' });
    await expect(yearly).toHaveAttribute('aria-selected', 'true');
    await h.clickAndAssert(monthly, async () => { await expect(monthly).toHaveAttribute('aria-selected', 'true', { timeout: 3_000 }); });
    await expect(yearly).toHaveAttribute('aria-selected', 'false');
  });

  test(tc(123), async ({ page }) => {
    knownBug('Prime page shows placeholder contacts (000000000, +966 00 000 0000, support@macqueen.com)');
    const text = await page.getByRole('main').first().innerText();
    expect(text).not.toMatch(/000000000|00 000 0000/);
  });
});

test.describe('City Landing', () => {
  const URL = '/en/destinations/cities/Dubai?cityId=212101';

  test(tc(124), async ({ page }) => {
    await visit(page, URL);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Dubai');
    await expect(page.getByText(/\d[\d,]* Suggestions? found/)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'Map View' })).toBeVisible();
  });

  test(tc(125), async ({ page, homePage: h }) => {
    await visit(page, URL);
    await expect(page.getByText(/\d[\d,]* Suggestions? found/)).toBeVisible({ timeout: 30_000 });
    // stars filter on the city page opens the results page for that city
    await h.clickAndWaitForURL(page.getByRole('button', { name: '5', exact: true }).first(), /\/dubai-hotels\?data=/);
    expect(decodeURIComponent(page.url()), 'results keep the city id').toContain('212101');
  });
});
