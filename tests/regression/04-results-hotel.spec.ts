import { test, expect, isoDate } from '../../fixtures';
import { tc, visit, knownBug, blocked, manual } from './tc';
import { SearchResultsPage } from '../../pages/SearchResultsPage';
import type { Page } from '@playwright/test';
import type { HomePage } from '../../pages/HomePage';

const RESULTS_BUG = 'Search results never finish loading ("Searching hotels..." 60s+), see TC-049';

async function openResults(r: SearchResultsPage, nights = 1) {
  await r.open(SearchResultsPage.cityUrl({ checkin: isoDate(30), checkout: isoDate(30 + nights) }));
  await r.waitForPageShell();
}
/** Tests that need hotel cards are marked Blocked while the results page never finishes loading. */
async function requireResults(r: SearchResultsPage) {
  const loaded = await r.loading.waitFor({ state: 'hidden', timeout: 45_000 }).then(() => true, () => false);
  if (!loaded) blocked(RESULTS_BUG);
}

test.describe('Search Results', () => {
  test(tc(49), async ({ resultsPage: r }) => {
    knownBug(RESULTS_BUG);
    await openResults(r);
    await expect(r.loading).toBeHidden({ timeout: 60_000 });
    await expect(r.sortButton).toBeEnabled();
  });

  for (const n of [50, 51, 52, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 69]) {
    test(tc(n), async ({ resultsPage: r }) => {
      await openResults(r);
      await requireResults(r);
      // Never report a weak check as Passed: the hotel list could not be reached while writing these tests.
      manual('Results now load — write the full assertions for this case (hotel list was unreachable when authored)');
    });
  }

  test(tc(53), async ({ resultsPage: r }) => {
    await openResults(r);
    const max = r.page.getByRole('slider', { name: 'Maximum price' });
    const before = await max.getAttribute('aria-valuenow');
    await max.focus();
    for (let i = 0; i < 5; i++) await r.page.keyboard.press('ArrowLeft');
    await expect.poll(() => max.getAttribute('aria-valuenow')).not.toBe(before);
    const now = Number(await max.getAttribute('aria-valuenow'));
    await expect(r.page.getByRole('textbox', { name: 'Maximum price' })).toHaveValue(new RegExp(now.toLocaleString('en-US')));
  });

  test(tc(54), async ({ resultsPage: r }) => {
    await openResults(r);
    const minBox = r.page.getByRole('textbox', { name: 'Minimum price' });
    const minSlider = r.page.getByRole('slider', { name: 'Minimum price' });
    // the price range comes from the loaded hotels, so pick a value inside it (a fixed 200 gets clamped)
    const lo = Number(await minSlider.getAttribute('aria-valuemin'));
    const hi = Number(await r.page.getByRole('slider', { name: 'Maximum price' }).getAttribute('aria-valuemax'));
    const target = String(Math.round(lo + (hi - lo) / 4));
    await minBox.fill(target);
    await minBox.press('Enter');
    await expect(minSlider).toHaveAttribute('aria-valuenow', target);
  });

  test(tc(55), async ({ resultsPage: r }) => {
    await openResults(r, 3);
    await expect(r.priceTotalRadio).toBeChecked();
    await r.pricePerNightRadio.click();
    await expect(r.pricePerNightRadio).toBeChecked();
    await r.priceTotalRadio.click();
    await expect(r.priceTotalRadio).toBeChecked();
  });

  test(tc(67), async ({ page, resultsPage: r }) => {
    await openResults(r);
    await r.whereInput.fill('Riyadh');
    await page.getByRole('button', { name: /^Riyadh Riyadh,\s?Saudi Arabia/ }).first().click();
    await r.clickAndWaitForURL(r.searchBar.getByRole('button', { name: 'Search' }), /riyadh-hotels/);
    await r.waitForPageShell();
    await expect(r.whereInput).toHaveValue('Riyadh');
  });

  test(tc(68), async ({ page, resultsPage: r }) => {
    await openResults(r);
    await r.clickAndWaitForURL(page.getByRole('link', { name: 'MQ Prime membership offer' }), /\/en\/prime\?returnUrl=/);
    await expect(page.getByRole('heading', { name: 'Join Prime' })).toBeVisible();
  });
});

const HOTEL_PATH = '/en/SA/mecca/swissotel-makkah?data=' + encodeURIComponent(JSON.stringify({
  checkin_date: isoDate(30), checkout_date: isoDate(31), rooms: [{ id: 'r0', adults: 2, children: [] }],
}));
const HOTEL_DOWN = 'Hotel details page returns HTTP 500 "Unexpected error" (see TC-070)';

/** Opens Swissotel Makkah directly. strict=true (TC-070) fails on a broken page; other tests are marked Blocked. */
async function openHotel(page: Page, _home?: HomePage, strict = false) {
  const res = await visit(page, HOTEL_PATH);
  const broken = (res?.status() ?? 500) >= 500 || await page.getByRole('heading', { name: 'Unexpected error' }).isVisible().catch(() => false);
  if (broken && !strict) blocked(HOTEL_DOWN);
  expect(res?.status(), 'hotel details page should load').toBeLessThan(400);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Swissotel Makkah');
}
const roomsSection = (page: Page) => page.getByRole('main').filter({ has: page.getByRole('heading', { name: 'Choose your room' }) }).last();

test.describe('Hotel Details', () => {
  test(tc(70), async ({ page, homePage }) => {
    await openHotel(page, homePage, true);
    const rooms = roomsSection(page);
    await expect(rooms.getByRole('heading', { name: /No rooms available for/ })).toBeVisible({ timeout: 30_000 });
    await expect(rooms.getByRole('button', { name: 'Change dates' })).toBeVisible();
  });

  test(tc(71), async ({ page, homePage }) => {
    await openHotel(page, homePage);
    const rooms = roomsSection(page);
    const datesBtn = rooms.getByRole('button', { name: /^Dates/ });
    const before = await datesBtn.innerText();
    await homePage.clickAndAssert(datesBtn, async () => { await expect(page.getByRole('dialog').last().getByRole('grid').first()).toBeVisible({ timeout: 3_000 }); });
    const dialog = page.getByRole('dialog').last();
    await dialog.getByRole('button', { name: 'Next' }).click();
    const cells = dialog.getByRole('button', { name: /, \d{1,2} \w+ \d{4}$/ }).filter({ hasNotText: /^$/ });
    await cells.nth(9).click();
    await cells.nth(11).click();
    await dialog.getByRole('button', { name: /apply|done|search|update/i }).click().catch(() => page.keyboard.press('Escape'));
    await expect(datesBtn).not.toHaveText(before, { timeout: 15_000 });
  });

  test(tc(72), async ({ page, homePage }) => {
    await openHotel(page, homePage);
    const rooms = roomsSection(page);
    const guestsBtn = rooms.getByRole('button', { name: /^Guests/ });
    await homePage.clickAndAssert(guestsBtn, async () => { await expect(page.getByRole('button', { name: 'Increase Adults' }).first()).toBeVisible({ timeout: 3_000 }); });
    await page.getByRole('button', { name: 'Increase Adults' }).first().click();
    await page.getByRole('button', { name: /apply|done|search|update/i }).last().click().catch(() => page.keyboard.press('Escape'));
    await expect(guestsBtn).toContainText('3 adults', { timeout: 15_000 });
  });

  for (const n of [73, 74]) {
    test(tc(n), async ({ page, homePage }) => {
      await openHotel(page, homePage);
      const none = roomsSection(page).getByRole('heading', { name: /No rooms available/ });
      if (await none.isVisible({ timeout: 20_000 }).catch(() => false)) blocked('No rooms available for the default dates on the test hotel');
      manual('Rooms are available now — write the full room-rate assertions (no room list was reachable when authored)');
    });
  }

  test(tc(75), async ({ page, homePage }) => {
    await openHotel(page, homePage);
    const group = page.getByRole('group', { name: 'Traveller type' });
    const families = group.getByRole('button', { name: 'Families' });
    await homePage.clickAndAssert(families, async () => { await expect(families).toHaveAttribute('aria-pressed', 'true', { timeout: 3_000 }); });
    await expect(group.getByRole('button', { name: 'All reviews' })).toHaveAttribute('aria-pressed', 'false');
  });

  test(tc(76), async ({ page, homePage }) => {
    await openHotel(page, homePage);
    const prev = page.getByRole('button', { name: 'Previous quote' });
    await expect(prev).toBeDisabled();
    await homePage.clickAndAssert(page.getByRole('button', { name: 'Next quote' }), async () => {
      await expect(page.getByText(/^2 \/ \d+$/)).toBeVisible({ timeout: 3_000 });
    });
    await expect(prev).toBeEnabled();
  });

  test(tc(77), async ({ page, homePage }) => {
    await openHotel(page, homePage);
    const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
    await homePage.clickAndWaitForURL(crumbs.getByRole('link', { name: 'Mecca' }), /mecca/i);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Mecca|Makkah/i);
  });
});
