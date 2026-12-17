import { test, expect } from '../../fixtures';
import { Locator, Page } from '@playwright/test';
import { manual } from '../regression/tc';
import { story } from './stories';
import { SearchResultsPage } from '../../pages/SearchResultsPage';
import {
  NewResultsPage, isOnTop, FILTER_SECTIONS, GUEST_RATING_OPTIONS, SORT_OPTIONS, ratingLabel, stayDates, DETAILS_URL,
} from '../../pages/NewResultsPage';

/*
 * Revamp suite — Search Results (new design). One test per acceptance criterion, titled with its Jira story key.
 *
 * Agreements from the Jira comments that change the written ACs:
 *  - B2C-13383: "Show more" and "Available properties you recently viewed" are out of scope (30 Nov).
 *    Tax and VAT label is pending design (26 Nov). Tablet is a separate ticket. Sort and filters belong to B2C-13430.
 *  - B2C-13430: guest rating options are the card scale with 6 levels, multi-select, no "Any" (B2C-13683).
 *    Sort options and order come from B2C-13670. Property-name suggestions are not added; "no results after
 *    filters" waits for a design (14 Dec). The price histogram behaviour is still being defined (16 Dec).
 *  - B2C-13534: card labels 9.5+ Exceptional, 9+ Excellent, 8+ Very good, 7+ Good, 5+ Fair, below 5 Poor (29 Nov).
 *    SAR prices show the Saudi Riyal symbol, not the text "SAR" (6 Dec). Results show after the full response (8 Dec).
 *  - B2C-13533: next available dates and "Change dates" are removed (30 Nov); the listing has one photo,
 *    so no gallery dots until Fehris returns more images (6 Dec).
 *  - B2C-13431: keeping the map after a reload is B2C-13721 (not tested here).
 */

const { checkin, checkout } = stayDates(30, 2);
const URL_DUBAI = SearchResultsPage.cityUrl({ checkin, checkout });
const SEARCH_RE = new RegExp(`checkin_date%22%3A%22${checkin}.*checkout_date%22%3A%22${checkout}`);

let r: NewResultsPage;
test.beforeEach(async ({ page }) => { r = new NewResultsPage(page); });

/** Clicks something that opens the hotel details page (same tab or a new one) and returns that page. */
async function openDetails(page: Page, target: Locator) {
  const popup = page.context().waitForEvent('page', { timeout: 30_000 }).catch(() => null);
  await target.click();
  const opened = await Promise.race([
    popup,
    page.waitForURL(DETAILS_URL, { timeout: 30_000 }).then(() => page).catch(() => null),
  ]);
  const details = opened ?? page;
  await details.waitForURL(DETAILS_URL, { timeout: 30_000 });
  return details;
}

// ───────────────────────────────── B2C-13383 Listing ─────────────────────────────────
test.describe('B2C-13383 Search Results - Listing', () => {
  test(story('B2C-13383', 'Layout', 'desktop: map with View on Map and the filters on the left, title and sort on the right'), async () => {
    await r.openUrl(URL_DUBAI);
    await expect(r.viewOnMap).toBeVisible();
    await expect(r.filters).toBeVisible();
    await expect(r.title).toHaveText(/^[\d,]+ hotels? in Dubai$/);
    await expect(r.sortButton).toBeVisible();
    const left = (await r.filters.boundingBox())!;
    const map = (await r.viewOnMap.boundingBox())!;
    const right = (await r.results.boundingBox())!;
    expect(map.y, 'View on Map is above the filters').toBeLessThan(left.y + 120);
    expect(left.x + left.width, 'filters are left of the results').toBeLessThanOrEqual(right.x + 1);
  });

  test(story('B2C-13383', 'Layout', 'responsive: Map, Filters and Sort buttons above the results, hotel count under them', '@responsive'), async ({ page }) => {
    await r.openUrl(URL_DUBAI);
    const buttons = ['Map', 'Filters', 'Sort'].map(n => page.getByRole('button', { name: n, exact: true }));
    for (const b of buttons) await expect(b).toBeVisible();
    const lowest = Math.max(...await Promise.all(buttons.map(async b => (await b.boundingBox())!.y)));
    expect((await r.title.boundingBox())!.y, 'hotel count is under the buttons').toBeGreaterThan(lowest);
  });

  test(story('B2C-13383', 'Hotel card', 'shows image, heart, name, stars, location, distance, rating, room, nights and guests, price and View rooms'), async ({ page }) => {
    await r.openUrl(URL_DUBAI);
    const cards = r.availableCards;
    const n = Math.min(await cards.count(), 5);
    expect(n, 'available hotels in the first results').toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const card = cards.nth(i);
      const name = await card.getByRole('heading', { level: 3 }).innerText();
      const text = await card.innerText();
      await expect(card.getByRole('img', { name }).first(), `${name}: image`).toBeVisible();
      await expect(card.getByRole('button', { name: 'Save to a list' }), `${name}: heart`).toBeVisible();
      expect(text, `${name}: star rating`).toMatch(/[1-5]-star hotel/);
      expect(text, `${name}: location`).toMatch(/Dubai, United Arab Emirates/);
      expect(text, `${name}: distance`).toMatch(/[\d.]+ km from center/);
      expect(text, `${name}: review label and count`).toMatch(/(Exceptional|Excellent|Very good|Good|Fair|Poor)\s+[\d,]+ reviews?/);
      expect(text, `${name}: nights and guests`).toMatch(/2 nights, 2 adults/);
      expect(await NewResultsPage.finalPrice(card), `${name}: price`).toBeGreaterThan(0);
      await expect(card.getByRole('button', { name: 'View rooms' })).toBeVisible();
      await expect(card.getByRole('paragraph').first(), `${name}: room name`).not.toBeEmpty();
    }
    void page;
  });

  test(story('B2C-13383', 'Hotel card', 'shows max 4 amenity icons'), async () => {
    await r.openUrl(URL_DUBAI);
    const n = await r.cards.count();
    for (let i = 0; i < n; i++) {
      const card = r.cards.nth(i);
      const icons = await card.getByRole('list').first().getByRole('listitem').count();
      expect(icons, `${await card.getByRole('heading', { level: 3 }).innerText()}: amenity icons`).toBeLessThanOrEqual(4);
    }
  });

  test(story('B2C-13383', 'Hotel card', 'View rooms opens the hotel details page with the same search'), async ({ page }) => {
    await r.openUrl(URL_DUBAI);
    const details = await openDetails(page, r.availableCards.first().getByRole('button', { name: 'View rooms' }));
    expect(details.url()).toMatch(SEARCH_RE);
  });

  test(story('B2C-13383', 'Hotel card', 'clicking the card opens the hotel details page with the same search'), async ({ page }) => {
    await r.openUrl(URL_DUBAI);
    const details = await openDetails(page, r.availableCards.first().getByRole('heading', { level: 3 }));
    expect(details.url()).toMatch(SEARCH_RE);
  });

  test(story('B2C-13383', 'Discount', 'a discounted hotel shows the before price struck through, the after price and the percentage'), async () => {
    await r.openUrl(URL_DUBAI);
    const discounted = r.availableCards.filter({ has: r.page.locator('s, del, [class*=line-through]') });
    expect(await discounted.count(), 'a discounted hotel in the first results').toBeGreaterThan(0);
    const card = discounted.first();
    const [before, after] = await NewResultsPage.prices(card);
    expect(before, 'struck price is higher than the final price').toBeGreaterThan(after);
    const pct = Math.round((1 - after / before) * 100);
    // B2C-13534: "-20%", rounded to a whole number
    await expect(card, `discount percentage -${pct}% (from ${before} to ${after})`).toContainText(new RegExp(`[-−–]\\s?${pct}\\s?%`));
  });

  test(story('B2C-13383', 'Search by hotel name', 'the searched hotel is first, with "Here\'s the hotel you searched for"'), async ({ page }) => {
    await r.openUrl(URL_DUBAI);
    const where = r.searchBar.getByRole('textbox', { name: 'Where' });
    await where.fill('Swissotel Makkah');
    await page.getByRole('button', { name: 'Swissotel Makkah Mecca', exact: true }).first().click();
    await r.clickAndWaitForURL(r.searchBar.getByRole('button', { name: 'Search' }), /swissotel|mecca|makkah/i);
    await expect(r.cards.first()).toBeVisible({ timeout: 120_000 });
    await expect(r.cards.first().getByRole('heading', { level: 3 })).toHaveText('Swissotel Makkah');
    await expect(page.getByText("Here's the hotel you searched for")).toBeVisible();
  });
});

// ─────────────────────────── B2C-13534 Rating, price, page states ───────────────────────────
test.describe('B2C-13534 Rating, Price and Page States', () => {
  test(story('B2C-13534', 'Hotel rating', 'the label matches the score (agreed scale) and the score has one decimal'), async () => {
    await r.openUrl(URL_DUBAI);
    const n = await r.cards.count();
    for (let i = 0; i < n; i++) {
      const card = r.cards.nth(i);
      const name = await card.getByRole('heading', { level: 3 }).innerText();
      const text = await card.innerText();
      if (/No reviews yet/.test(text)) { expect(text, `${name}: "New" badge`).toMatch(/\bNew\b/); continue; }
      const score = await NewResultsPage.score(card);
      expect(score, `${name}: score with one decimal`).not.toBeNaN();
      expect(text, `${name}: label for ${score}`).toMatch(new RegExp(`\\b${ratingLabel(score)}\\b`));
    }
  });

  test(story('B2C-13534', 'Hotel rating', 'responsive: the card shows the label and number of reviews with the score', '@responsive'), async () => {
    await r.openUrl(URL_DUBAI);
    const card = r.availableCards.first();
    const name = await card.getByRole('heading', { level: 3 }).innerText();
    expect(await card.innerText(), `${name}: review label and count`).toMatch(/(Exceptional|Excellent|Very good|Good|Fair|Poor)\s+[\d,]+ reviews?/);
  });

  test(story('B2C-13534', 'Price', 'SAR prices show the Saudi Riyal symbol, not the text "SAR"'), async () => {
    await r.openUrl(URL_DUBAI);
    const card = r.availableCards.first();
    await expect(card.getByRole('img', { name: 'SAR' }).first()).toBeVisible();
    expect(await card.innerText()).not.toMatch(/SAR\s*[\d,]/);
  });

  test(story('B2C-13534', 'Loading', 'while loading: "Searching hotels in Dubai...", skeleton cards, search bar and filters stay visible'), async ({ page }) => {
    await page.goto(URL_DUBAI, { waitUntil: 'domcontentloaded' });
    await expect(r.loadingTitle).toHaveText('Searching hotels in Dubai...', { timeout: 60_000 });
    await expect(page.getByRole('status', { name: 'Loading hotels' })).toBeVisible();
    await expect(r.searchBar).toBeVisible();
    await expect(r.filters).toBeVisible();
    await r.waitForResults();
  });

  test(story('B2C-13534', 'Error and offline states', '"We couldn\'t load hotels", "No internet connection" and "Search results expired"'), async () => {
    manual('The results come over a socket after the page loads; the error, offline and expired states can\'t be triggered reliably on production');
  });
});

// ───────────────────────────── B2C-13533 Sold-out card ─────────────────────────────
test.describe('B2C-13533 Sold-out Hotel Card', () => {
  test(story('B2C-13533', 'Card content', 'shows "All rooms are booked" instead of the price, with the hotel details and no Change dates'), async () => {
    await r.openUrl(URL_DUBAI);
    expect(await r.soldOutCards.count(), 'a sold-out hotel in the first results').toBeGreaterThan(0);
    const card = r.soldOutCards.first();
    const name = await card.getByRole('heading', { level: 3 }).innerText();
    const text = await card.innerText();
    expect(text, `${name}: stars`).toMatch(/[1-5]-star hotel/);
    expect(text, `${name}: location`).toMatch(/Dubai, United Arab Emirates/);
    expect(text, `${name}: review label, count and score`).toMatch(/(Exceptional|Excellent|Very good|Good|Fair|Poor)\s+[\d,]+ reviews?\s+\d{1,2}\.\d/);
    await expect(card.getByRole('button', { name: 'Save to a list' })).toBeVisible();
    await expect(card.getByRole('button', { name: 'View rooms' })).toHaveCount(0);
    expect(await NewResultsPage.prices(card), `${name}: no price`).toEqual([]);
    expect(text, 'available dates were removed (30 Nov)').not.toMatch(/Change dates|Available \d/);
  });

  for (const responsive of [false, true]) {
    test(story('B2C-13533', 'Actions', `${responsive ? 'responsive: ' : ''}shows Notify me and Help me book this`, ...(responsive ? ['@responsive'] : [])), async () => {
      await r.openUrl(URL_DUBAI);
      const card = r.soldOutCards.first();
      for (const name of ['Notify me', 'Help me book this']) {
        const button = card.getByRole('button', { name });
        await expect(button).toHaveCount(1);
        expect(await isOnTop(button), `"${name}" is shown and can be clicked (not hidden or covered)`).toBe(true);
      }
    });
  }
});

// ───────────────────────────── B2C-13430 Filters & Sort ─────────────────────────────
test.describe('B2C-13430 Filters & Sort', () => {
  test.beforeEach(async () => { await r.openUrl(URL_DUBAI); });

  test(story('B2C-13430', 'Filters', 'the sections are in the agreed order'), async () => {
    const shown = await r.filters.getByRole('region').evaluateAll(els => els.map(e => e.getAttribute('aria-label') ?? e.querySelector('h3')?.textContent?.trim()));
    expect(shown).toEqual([...FILTER_SECTIONS]);
  });

  test(story('B2C-13430', 'Filters', 'each option shows its number of hotels'), async () => {
    for (const name of FILTER_SECTIONS.slice(2)) {
      for (const item of await r.section(name).getByRole('listitem').allInnerTexts()) {
        expect(item.trim(), `${name}: "${item.trim()}"`).toMatch(/\s\d[\d,]*$/);
      }
    }
  });

  test(story('B2C-13430', 'Price', 'Total for stay is the default; Per night shows the price per night (total ÷ nights)'), async () => {
    const price = r.section('Price');
    await expect(price.getByRole('radio', { name: 'Total for stay' })).toBeChecked();
    const value = async (n: 'Minimum price' | 'Maximum price') => Number((await price.getByRole('textbox', { name: n }).inputValue()).replace(/[^\d.]/g, ''));
    const totalMax = await value('Maximum price');
    await price.getByRole('radio', { name: 'Per night' }).click();
    await expect(price.getByRole('radio', { name: 'Per night' })).toBeChecked();
    await expect.poll(() => value('Maximum price'), { message: `per-night max = ${totalMax} ÷ 2` }).toBeLessThan(totalMax);
    expect(Math.abs(await value('Maximum price') - totalMax / 2), `per-night max ≈ ${totalMax / 2}`).toBeLessThanOrEqual(1);
  });

  test(story('B2C-13430', 'Guest rating', 'shows the 6 levels of B2C-13683 and allows more than one'), async () => {
    const section = r.section('Guest rating');
    const names = await section.getByRole('checkbox').evaluateAll(els => els.map(e => e.getAttribute('aria-label') ?? (e as HTMLInputElement).labels?.[0]?.textContent?.trim()));
    expect(names).toEqual(GUEST_RATING_OPTIONS);
    await r.toggle('Guest rating', GUEST_RATING_OPTIONS[1]);
    await r.toggle('Guest rating', GUEST_RATING_OPTIONS[2]);
    await expect(section.getByRole('checkbox', { checked: true })).toHaveCount(2);
  });

  test(story('B2C-13430', 'Star rating', 'shows the note "Official classification, not the guest score"'), async () => {
    await expect(r.section('Star rating').getByText('Official classification, not the guest score', { exact: true })).toBeVisible();
  });

  test(story('B2C-13430', 'Popular filters', 'Swimming pool and 5 stars; selecting one selects the same option in its section'), async () => {
    const popular = r.section('Popular filters');
    await expect(popular.getByRole('checkbox')).toHaveCount(2);
    await expect(popular.getByRole('checkbox', { name: 'Swimming pool' })).toBeVisible();
    await r.toggle('Popular filters', '5 stars');
    await expect(r.section('Star rating').getByRole('checkbox', { name: '5 stars' })).toBeChecked();
    await r.toggle('Star rating', '5 stars');
    await expect(popular.getByRole('checkbox', { name: '5 stars' })).not.toBeChecked();
  });

  test(story('B2C-13430', 'Reset', 'Reset shows only on a section with a selection and clears it'), async () => {
    const section = r.section('Property type');
    const reset = section.getByRole('button', { name: /^Reset/ });
    await expect(reset).toHaveCount(0);
    const option = (await section.getByRole('checkbox').first().getAttribute('aria-label')) ?? 'Hotel';
    await r.toggle('Property type', option);
    await expect(reset).toBeVisible();
    await reset.click();
    await expect(section.getByRole('checkbox', { checked: true })).toHaveCount(0);
    await expect(reset).toHaveCount(0);
  });

  test(story('B2C-13430', 'Reset all', 'Reset all (X) shows the number of applied filters, clears them and hides'), async () => {
    await expect(r.resetAll).toHaveCount(0);
    await r.toggle('Star rating', '4 stars');
    await r.toggle('Guest rating', GUEST_RATING_OPTIONS[2]);
    await expect(r.resetAll).toHaveText('Reset all (2)');
    await r.resetAll.click();
    await r.waitForResults();
    await expect(r.filters.getByRole('checkbox', { checked: true })).toHaveCount(0);
    await expect(r.resetAll).toHaveCount(0);
  });

  test(story('B2C-13430', 'Long sections', 'show "Show all X [section]"'), async () => {
    for (const [name, word] of [['District', 'districts'], ['Amenities', 'amenities'], ['Hotel chain', 'chains']] as const) {
      await expect(r.section(name).getByRole('button', { name: new RegExp(`^Show all \\d+ ${word}$`) }), name).toBeVisible();
    }
  });

  test(story('B2C-13430', 'Applied filters', 'each filter shows as a chip in the order applied, then Clear all; the count updates'), async ({ page }) => {
    const before = await r.count();
    await r.toggle('Star rating', '5 stars');
    await r.toggle('Guest rating', GUEST_RATING_OPTIONS[2]);
    expect(await r.count(), 'fewer hotels after filtering').toBeLessThan(before);
    const chips = r.chips.getByRole('button', { name: /^Remove / });
    expect(await chips.evaluateAll(els => els.map(e => e.getAttribute('aria-label')))).toEqual(['Remove 5 stars', `Remove ${GUEST_RATING_OPTIONS[2]}`]);
    // Clear all comes right after the last chip, under the title and sort row
    const last = (await chips.last().boundingBox())!;
    const clear = (await r.clearAll.boundingBox())!;
    expect(clear.y, 'Clear all is on the last chip row').toBeLessThan(last.y + last.height);
    expect(clear.x, 'Clear all is after the last chip').toBeGreaterThan(last.x);
    expect((await r.title.boundingBox())!.y, 'title above the chips').toBeLessThan(last.y);
    void page;
  });

  test(story('B2C-13430', 'Applied filters', '× removes one filter and Clear all removes all and hides the chips'), async () => {
    await r.toggle('Star rating', '5 stars');
    await r.toggle('Star rating', '4 stars');
    await r.chips.getByRole('button', { name: 'Remove 5 stars' }).click();
    await r.waitForResults();
    await expect(r.section('Star rating').getByRole('checkbox', { name: '5 stars' })).not.toBeChecked();
    await expect(r.chips.getByRole('button', { name: /^Remove / })).toHaveCount(1);
    await r.clearAll.click();
    await r.waitForResults();
    await expect(r.chips).toHaveCount(0);
    await expect(r.filters.getByRole('checkbox', { checked: true })).toHaveCount(0);
  });

  test(story('B2C-13430', 'Sort', 'the dropdown has the B2C-13670 options in order, Recommended selected by default'), async ({ page }) => {
    await expect(r.sortButton).toHaveText(/Recommended/);
    await r.clickAndAssert(r.sortButton, async () => { await expect(page.getByRole('menu')).toBeVisible({ timeout: 3_000 }); });
    const items = page.getByRole('menu').getByRole('menuitemradio');
    expect((await items.allInnerTexts()).map(t => t.trim())).toEqual(SORT_OPTIONS);
    await expect(items.filter({ hasText: 'Recommended' })).toBeChecked();
  });

  test(story('B2C-13430', 'Sort', 'Price: Low to High sorts the prices, shows its name and keeps the filters'), async ({ page }) => {
    await r.toggle('Star rating', '5 stars');
    await r.clickAndAssert(r.sortButton, async () => { await expect(page.getByRole('menu')).toBeVisible({ timeout: 3_000 }); });
    await page.getByRole('menuitemradio', { name: 'Price: Low to High' }).click();
    await expect(page.getByRole('menu')).toBeHidden();
    await expect(r.sortButton).toHaveText(/Price: Low to High/);
    await r.waitForResults();
    await expect(r.section('Star rating').getByRole('checkbox', { name: '5 stars' }), 'sort keeps the filters').toBeChecked();
    const prices: number[] = [];
    for (const card of (await r.availableCards.all()).slice(0, 8)) prices.push(await NewResultsPage.finalPrice(card));
    expect(prices, 'prices go up').toEqual([...prices].sort((a, b) => a - b));
  });

  test(story('B2C-13430', 'Sort', 'a filter keeps the selected sort'), async ({ page }) => {
    await r.clickAndAssert(r.sortButton, async () => { await expect(page.getByRole('menu')).toBeVisible({ timeout: 3_000 }); });
    await page.getByRole('menuitemradio', { name: 'Top rating' }).click();
    await r.waitForResults();
    await r.toggle('Star rating', '4 stars');
    await expect(r.sortButton).toHaveText(/Top rating/);
  });

  test(story('B2C-13430', 'Sort', 'Esc closes the dropdown without changing the sort'), async ({ page }) => {
    await r.clickAndAssert(r.sortButton, async () => { await expect(page.getByRole('menu')).toBeVisible({ timeout: 3_000 }); });
    await page.getByRole('menuitemradio', { name: 'Top rating' }).hover();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toBeHidden();
    await expect(r.sortButton).toHaveText(/Recommended/);
  });

  test(story('B2C-13430', 'Filters', 'responsive: Filters opens the filters screen; Show X hotels applies and the button shows the count', '@responsive'), async ({ page }) => {
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    const screen = page.getByRole('dialog');
    await expect(screen).toBeVisible();
    await screen.getByRole('checkbox', { name: '5 stars' }).last().check();
    const show = screen.getByRole('button', { name: /^Show [\d,]+ hotels?$/ });
    await expect(show).toBeVisible();
    const shown = Number((await show.innerText()).match(/[\d,]+/)![0].replace(/,/g, ''));
    await show.click();
    await expect(screen).toBeHidden();
    await r.waitForResults();
    expect(await r.count()).toBe(shown);
    await expect(page.getByRole('button', { name: /^Filters\s*·?\s*1$/ })).toBeVisible();
  });

  test(story('B2C-13430', 'Filters', 'responsive: closing the filters screen without Show X hotels discards the changes', '@responsive'), async ({ page }) => {
    const before = await r.count();
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    const screen = page.getByRole('dialog');
    await screen.getByRole('checkbox', { name: '5 stars' }).last().check();
    await screen.getByRole('button', { name: /close|back/i }).first().click();
    await expect(screen).toBeHidden();
    expect(await r.count()).toBe(before);
    await expect(r.chips).toHaveCount(0);
  });
});

// ───────────────────────────── B2C-13431 Map view ─────────────────────────────
test.describe('B2C-13431 Map View', () => {
  test(story('B2C-13431', 'Opening the map', 'View on Map opens the map with price pins and grouped pins'), async ({ page }) => {
    await r.openUrl(URL_DUBAI);
    await r.clickAndAssert(r.viewOnMap, async () => { await expect(page.getByRole('button', { name: 'Close map' })).toBeVisible({ timeout: 10_000 }); });
    // map markers sit in zero-size wrappers, so count them instead of asking Playwright if they are visible
    await expect.poll(() => page.getByRole('button', { name: /^SAR [\d,.]+$/ }).count(), { message: 'hotel pins with their price', timeout: 30_000 }).toBeGreaterThan(0);
    await expect.poll(() => page.getByRole('button', { name: /^\d+$/ }).count(), { message: 'grouped pins with the number of hotels' }).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
  });

  test(story('B2C-13431', 'Hotel list', 'shows the number of visible hotels and the sort; Hide filters and Hide hotels collapse the panels'), async ({ page }) => {
    await r.openUrl(URL_DUBAI);
    await r.clickAndAssert(r.viewOnMap, async () => { await expect(page.getByRole('button', { name: 'Close map' })).toBeVisible({ timeout: 10_000 }); });
    const list = page.getByRole('list', { name: 'Hotels on the map' });
    await expect(page.getByRole('heading', { level: 2, name: /^\d+ hotels?$/ })).toBeVisible({ timeout: 30_000 });
    await expect(r.sortButton).toBeVisible();
    await page.getByRole('button', { name: 'Hide hotels' }).click();
    await expect(list).toBeHidden();
    await page.getByRole('button', { name: 'Hide filters' }).click();
    await expect(page.getByRole('heading', { name: 'Filters', exact: true })).toBeHidden();
  });

  test(story('B2C-13431', 'Filters', 'filters applied in the listing are kept on the map and after Close map'), async ({ page }) => {
    await r.openUrl(URL_DUBAI);
    await r.toggle('Star rating', '5 stars');
    await r.clickAndAssert(r.viewOnMap, async () => { await expect(page.getByRole('button', { name: 'Close map' })).toBeVisible({ timeout: 10_000 }); });
    await expect(page.getByRole('region', { name: 'Star rating' }).getByRole('checkbox', { name: '5 stars' })).toBeChecked();
    await page.getByRole('button', { name: 'Close map' }).click();
    await r.waitForResults();
    await expect(r.chips.getByRole('button', { name: 'Remove 5 stars' })).toBeVisible();
  });

  test(story('B2C-13431', 'Pins, hover and carousel', 'grouping on zoom, hover highlight, responsive carousel'), async () => {
    manual('Map pin interactions (zoom grouping, hover highlight, the responsive carousel) need a visual check on the map canvas');
  });
});

// ───────────────────────────── B2C-13679 Search section ─────────────────────────────
test.describe('B2C-13679 Search Section', () => {
  test(story('B2C-13679', 'Search bar', 'is filled in with the current destination, dates and guests'), async () => {
    await r.openUrl(URL_DUBAI);
    await expect(r.searchBar.getByRole('textbox', { name: 'Where' })).toHaveValue('Dubai');
    const fmt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    await expect(r.searchBar.getByRole('button', { name: `${fmt(checkin)} — ${fmt(checkout)}` })).toBeVisible();
    await expect(r.searchBar.getByRole('button', { name: '2 guests' })).toBeVisible();
  });

  test(story('B2C-13679', 'Search bar', 'a new destination updates the results on the same page'), async ({ page }) => {
    await r.openUrl(URL_DUBAI);
    await r.searchBar.getByRole('textbox', { name: 'Where' }).fill('Riyadh');
    await page.getByRole('button', { name: /^Riyadh Riyadh,\s?Saudi Arabia/ }).first().click();
    await r.clickAndWaitForURL(r.searchBar.getByRole('button', { name: 'Search' }), /riyadh-hotels/);
    await r.waitForResults();
    await expect(r.title).toHaveText(/ hotels? in Riyadh$/);
    expect(page.url(), 'same dates').toMatch(SEARCH_RE);
  });
});

// ───────────────────────────── B2C-13744 Validation states ─────────────────────────────
test.describe('B2C-13744 Search Validation', () => {
  /** Home page search with its guests picker open. */
  async function openGuests(page: Page) {
    await page.goto('/en', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const search = page.getByRole('search').first();
    const dialog = page.getByRole('dialog').filter({ hasText: 'Adults' });
    await r.clickAndAssert(search.getByRole('button', { name: /^Who/ }), async () => { await expect(dialog).toBeVisible({ timeout: 3_000 }); });
    return dialog;
  }

  test(story('B2C-13744', 'Destination', 'Search without a destination shows the destination error'), async ({ page }) => {
    await page.goto('/en', { waitUntil: 'domcontentloaded' });
    const search = page.getByRole('search').first();
    const where = search.getByRole('textbox', { name: /^Where/ });
    await expect(search.getByRole('button', { name: 'Search' })).toBeEnabled({ timeout: 30_000 });
    await r.clickAndAssert(search.getByRole('button', { name: 'Search' }), async () => {
      await expect(where).toHaveAttribute('aria-invalid', 'true', { timeout: 3_000 });
    });
    // same text as the Figma frame ("direction", not "destination"): wording to be confirmed with product
    await expect(search.getByRole('alert')).toHaveText('Type a direction to begin your search.');
  });

  test(story('B2C-13744', 'Guests', 'with 1 adult the adults − button is disabled: "At least 1 adult per room"'), async ({ page }) => {
    const g = await openGuests(page);
    const minus = g.getByRole('button', { name: 'Decrease Adults' }).first();
    while (await minus.isEnabled()) await minus.click();
    await expect(g.getByText(/^1$/).first()).toBeVisible();
    await minus.hover({ force: true });
    await expect(page.getByRole('tooltip', { name: 'At least 1 adult per room' })).toBeVisible();
  });

  test(story('B2C-13744', 'Guests', 'a room allows max 8 guests: both + buttons disabled, "Maximum 8 guests per room"'), async ({ page }) => {
    const g = await openGuests(page);
    const addAdult = g.getByRole('button', { name: 'Increase Adults' }).first();
    const addChild = g.getByRole('button', { name: 'Increase Children' }).first();
    for (let i = 0; i < 3; i++) await addAdult.click(); // 2 → 5 adults
    for (let i = 0; i < 3; i++) await addChild.click(); // 3 children = 8 guests
    await expect(addAdult).toBeDisabled();
    await expect(addChild).toBeDisabled();
    await addAdult.hover({ force: true });
    await expect(page.getByRole('tooltip', { name: 'Maximum 8 guests per room' })).toBeVisible();
  });

  test(story('B2C-13744', 'Guests', 'each child has an age selector "Child N" with ages 0–11'), async ({ page }) => {
    const g = await openGuests(page);
    await g.getByRole('button', { name: 'Increase Children' }).first().click();
    await g.getByRole('button', { name: 'Increase Children' }).first().click();
    await expect(g.getByText('Child 1', { exact: true })).toBeVisible();
    await expect(g.getByText('Child 2', { exact: true })).toBeVisible();
    const age = g.getByRole('combobox').first();
    await age.click();
    const options = (await page.getByRole('option').allInnerTexts()).map(t => t.trim()).filter(t => /\d|Under/.test(t));
    expect(options.map(t => /^Under 1/.test(t) ? 0 : Number(t.match(/\d+/)![0]))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  test(story('B2C-13744', 'Guests', 'max 4 rooms: Add Room is disabled with "You can book up to 4 rooms per search"'), async ({ page }) => {
    const g = await openGuests(page);
    const add = g.getByRole('button', { name: 'Add Room' });
    for (let i = 0; i < 3; i++) await add.click();
    await expect(add).toBeDisabled();
    await add.hover({ force: true });
    await expect(page.getByRole('tooltip', { name: 'You can book up to 4 rooms per search' })).toBeVisible();
  });

  test(story('B2C-13744', 'Dates', 'max stay 27 nights and check-in up to 365 days ahead'), async () => {
    manual('Calendar banners need a check-in pick and a click on a disabled day; check "Maximum stay is 27 nights" and "Check-in is too far ahead" by hand');
  });
});
