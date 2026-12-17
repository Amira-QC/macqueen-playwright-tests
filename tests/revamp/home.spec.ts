import { test, expect } from '../../fixtures';
import { knownBug, manual } from '../regression/tc';
import { story } from './stories';
import { NewHomePage, HOTEL_CARD, DESTINATION_CARD, HOTEL_DETAILS_URL, LISTING_URL } from '../../pages/NewHomePage';

/*
 * Agreements from the Jira comments that change the written ACs (B2C-13417 unless noted):
 *  - Figma is the source of truth (30 Nov): "You recently visited" shows 3 cards and no review count.
 *  - Popular hotels worldwide: region filters come from the admin panel, not a fixed list (30 Nov).
 *  - Continue exploring format (30 Nov): same month "Makkah · 12–14 Dec, 2 adults, 1 child";
 *    different months "Jeddah · 29 Dec – 2 Jan, 2 adults" (no rooms).
 *  - Hero location is city and country, not area and city (15 Dec).
 *  - Trending: number of hotels is dynamic (15 Dec). Stays max 5 x 10 can't be set up in admin (B2C-13857).
 *  - Prototype behaviours, header responsive and tablet are separate tickets (10 Dec / 17 Nov).
 *  - B2C-13424: "24/7" and "4–5" statistics stay static (24 Nov). B2C-13420: social links are Strapi data.
 *
 * Revamp suite — Home page (new design). One test per acceptance criterion, titled with its Jira story key.
 * Stories: B2C-13417 Home Screen, B2C-13419 Header, B2C-13420 Footer, B2C-13421 Find hotels by destination,
 * B2C-13424 Why book & App banner, B2C-13778 Our latest offers, B2C-13727 "Popular in Saudi Arabia".
 */

let h: NewHomePage;
test.beforeEach(async ({ page }) => {
  h = new NewHomePage(page);
  await h.goto();
});

test.describe('B2C-13417 Home Screen', () => {
  test(story('B2C-13417', 'Search', 'the search bar shows Where, When, Who and Search'), async () => {
    await expect(h.search.getByRole('textbox', { name: 'Where' })).toBeVisible();
    await expect(h.search.getByRole('button', { name: /^When/ })).toBeVisible();
    await expect(h.search.getByRole('button', { name: /^Who/ })).toBeVisible();
    await expect(h.search.getByRole('button', { name: 'Search', exact: true })).toBeVisible();
  });

  test(story('B2C-13417', 'Hero banner', 'each featured hotel shows its name, city and country and review score with label'), async () => {
    const slides = h.featured.getByRole('button').filter({ hasNotText: /^$/ }).filter({ hasText: /\d\.\d/ });
    expect(await slides.count(), 'at least one featured hotel').toBeGreaterThan(0);
    for (const label of await slides.allInnerTexts()) {
      // e.g. "Excellent 9.0 Address Jabal Omar Makkah Mecca, Saudi Arabia"
      expect(label.replace(/\s+/g, ' ').trim()).toMatch(/^[A-Za-z ]+ \d+(\.\d)? .+ .+, .+$/);
    }
    await expect(h.featured.getByRole('img').first()).toBeVisible();
  });

  test(story('B2C-13417', 'Hero banner', 'the Next arrow moves to the next hotel'), async () => {
    const image = h.featured.getByRole('img').first();
    const before = await image.getAttribute('alt');
    await h.clickAndAssert(h.featured.getByRole('button', { name: 'Next' }), async () => {
      await expect(image).not.toHaveAttribute('alt', before ?? '', { timeout: 3_000 });
    });
  });

  test(story('B2C-13417', 'Hero banner', 'clicking a hotel opens its details page with the predefined search'), async ({ page }) => {
    const slide = h.featured.getByRole('button').filter({ hasText: /\d\.\d/ }).first();
    await h.clickAndWaitForURL(slide, HOTEL_DETAILS_URL);
  });

  test(story('B2C-13417', 'Continue exploring', 'is hidden when the user has no recent searches'), async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Continue exploring', exact: true })).toHaveCount(0);
  });

  test(story('B2C-13417', 'Continue exploring', 'a search is added as the first chip in the agreed format'), async ({ page }) => {
    await h.clickAndWaitForURL(h.cards(h.trending).filter({ hasText: /Dubai/ }).first(), LISTING_URL);
    await h.goto();
    await expect(page.getByRole('heading', { name: 'Continue exploring', exact: true })).toBeVisible();
    const first = h.continueExploring.getByRole('button').or(h.continueExploring.getByRole('link')).first();
    const text = (await first.innerText()).replace(/\s+/g, ' ').trim();
    expect(text).toContain('Dubai');
    // agreed format: "12–14 Dec" (same month) or "29 Dec – 2 Jan" (different months), then "2 adults[, 1 child]", no rooms
    expect(text, `chip: ${text}`).toMatch(/(\d{1,2}–\d{1,2} [A-Z][a-z]{2}|\d{1,2} [A-Z][a-z]{2} – \d{1,2} [A-Z][a-z]{2})/);
    expect(text, `chip: ${text}`).toMatch(/\d+ adults?(, \d+ child(ren)?)?/);
    expect(text, 'no number of rooms in the chip').not.toMatch(/room/i);
  });

  test(story('B2C-13417', 'Continue exploring', 'shows at most 3 recent searches'), async ({ page }) => {
    for (const city of ['Dubai', 'Cairo', 'Mecca', 'Riyadh']) {
      const card = h.cards(h.trending).or(h.cards(h.stays)).or(h.cards(h.popularSaudi)).filter({ hasText: city }).first();
      if (!(await card.count())) continue;
      await h.clickAndWaitForURL(card, /\?data=/);
      await h.goto();
    }
    await expect(page.getByRole('heading', { name: 'Continue exploring', exact: true })).toBeVisible();
    const chips = h.continueExploring.getByRole('button').or(h.continueExploring.getByRole('link'));
    expect(await chips.count(), 'max 3 chips').toBeLessThanOrEqual(3);
  });

  test(story('B2C-13417', 'You recently visited', 'shows the visited hotel, max 3 cards, no review count (agreed: Figma)'), async ({ page }) => {
    const slide = h.featured.getByRole('button').filter({ hasText: /\d\.\d/ }).first();
    await h.clickAndWaitForURL(slide, HOTEL_DETAILS_URL);
    await h.goto();
    await expect(page.getByRole('heading', { name: 'You recently visited', exact: true })).toBeVisible();
    const cards = h.recentlyVisited.getByRole('button').or(h.recentlyVisited.getByRole('link')).filter({ hasText: /\d\.\d/ });
    const n = await cards.count();
    expect(n).toBeGreaterThan(0);
    expect(n, 'max 3 cards').toBeLessThanOrEqual(3);
    for (const t of await cards.allInnerTexts()) expect(t, 'no review count on the card').not.toMatch(/\breviews?\b/i);
  });

  test(story('B2C-13417', 'Popular in Saudi Arabia', 'shows up to 10 city tabs with the first one selected'), async () => {
    const tabs = h.tabs(h.popularSaudi);
    const n = await tabs.count();
    expect(n).toBeGreaterThan(0);
    expect(n, 'max 10 cities').toBeLessThanOrEqual(10);
    await expect(tabs.first()).toHaveAttribute('aria-pressed', 'true');
  });

  test(story('B2C-13417', 'Popular in Saudi Arabia', 'selecting a city shows up to 10 hotel cards with stars, score label and reviews'), async () => {
    const tabs = h.tabs(h.popularSaudi);
    const second = tabs.nth(1);
    const before = await h.cards(h.popularSaudi).first().innerText();
    await h.clickAndAssert(second, async () => { await expect(second).toHaveAttribute('aria-pressed', 'true', { timeout: 3_000 }); });
    await expect(h.cards(h.popularSaudi).first()).not.toHaveText(before);
    const labels = await h.cards(h.popularSaudi).evaluateAll(els => els.map(e => e.getAttribute('aria-label') || (e as HTMLElement).innerText));
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.length, 'max 10 hotels per city').toBeLessThanOrEqual(10);
    for (const l of labels) expect(l.replace(/\s+/g, ' ').trim()).toMatch(HOTEL_CARD);
  });

  test(story('B2C-13417', 'Popular in Saudi Arabia', 'clicking a hotel opens its details page with the predefined search'), async () => {
    await h.clickAndWaitForURL(h.cards(h.popularSaudi).first(), HOTEL_DETAILS_URL);
  });

  test(story('B2C-13417', 'Trending destinations', 'each card shows the number of hotels, city and country'), async () => {
    const labels = await h.cards(h.trending).evaluateAll(els => els.map(e => e.getAttribute('aria-label') || (e as HTMLElement).innerText));
    expect(labels.length).toBeGreaterThan(0);
    for (const l of labels) expect(l.replace(/\s+/g, ' ').trim()).toMatch(DESTINATION_CARD);
  });

  test(story('B2C-13417', 'Trending destinations', 'clicking a destination opens its listing with the predefined search'), async () => {
    await h.clickAndWaitForURL(h.cards(h.trending).first(), LISTING_URL);
  });

  test(story('B2C-13417', 'Stays for every kind of trip', 'shows up to 5 categories with the first one selected'), async () => {
    const tabs = h.tabs(h.stays);
    const n = await tabs.count();
    expect(n).toBeGreaterThan(0);
    expect(n, 'max 5 categories').toBeLessThanOrEqual(5);
    await expect(tabs.first()).toHaveAttribute('aria-pressed', 'true');
  });

  test(story('B2C-13417', 'Stays for every kind of trip', 'selecting a category shows its city cards (max 10)'), async () => {
    const tabs = h.tabs(h.stays);
    test.skip((await tabs.count()) < 2, 'BLOCKED: only one category is configured in the admin panel');
    await h.clickAndAssert(tabs.nth(1), async () => { await expect(tabs.nth(1)).toHaveAttribute('aria-pressed', 'true', { timeout: 3_000 }); });
    await expect.poll(() => h.cards(h.stays).count(), { message: 'city cards of the selected category', timeout: 15_000 }).toBeGreaterThan(0);
    const labels = await h.cards(h.stays).evaluateAll(els => els.map(e => e.getAttribute('aria-label') || (e as HTMLElement).innerText));
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.length, 'max 10 cities per category').toBeLessThanOrEqual(10);
    for (const l of labels) expect(l.replace(/\s+/g, ' ').trim()).toMatch(DESTINATION_CARD);
  });

  test(story('B2C-13417', 'Stays for every kind of trip', 'clicking a city opens its listing with the predefined search'), async () => {
    await h.clickAndWaitForURL(h.cards(h.stays).first(), LISTING_URL);
  });

  test(story('B2C-13417', 'Popular hotels worldwide', '"All" is first and selected; every admin region filter shows max 10 hotels'), async () => {
    // agreed 30 Nov: the filters after "All" come from the admin panel, so no fixed list is checked here
    const tabs = h.tabs(h.worldwide);
    await expect(tabs.first()).toHaveText('All');
    await expect(tabs.first()).toHaveAttribute('aria-pressed', 'true');
    for (let i = 1; i < await tabs.count(); i++) {
      const tab = tabs.nth(i);
      await h.clickAndAssert(tab, async () => { await expect(tab).toHaveAttribute('aria-pressed', 'true', { timeout: 3_000 }); });
      const name = await tab.innerText();
      await expect.poll(() => h.cards(h.worldwide).count(), { message: `hotels under "${name}"`, timeout: 15_000 }).toBeGreaterThan(0);
      const n = await h.cards(h.worldwide).count();
      expect(n, `max 10 hotels under "${name}"`).toBeLessThanOrEqual(10);
    }
  });

  test(story('B2C-13417', 'Popular hotels worldwide', 'cards show country tag, name, stars, score label and reviews (max 10)'), async () => {
    const labels = await h.cards(h.worldwide).evaluateAll(els => els.map(e => e.getAttribute('aria-label') || (e as HTMLElement).innerText));
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.length, 'max 10 hotels').toBeLessThanOrEqual(10);
    for (const l of labels) {
      const m = l.replace(/\s+/g, ' ').trim().match(HOTEL_CARD);
      expect(m, `card label: ${l}`).not.toBeNull();
      expect(m!.groups!.prefix, `country tag + name in: ${l}`).toMatch(/\S+ .+/);
    }
  });

  test(story('B2C-13417', 'Popular hotels worldwide', 'clicking a hotel opens its details page with the predefined search'), async () => {
    await h.clickAndWaitForURL(h.cards(h.worldwide).first(), HOTEL_DETAILS_URL);
  });
});

test.describe('B2C-13419 Header', () => {
  test(story('B2C-13419', 'Header', 'shows logo, Offers, Loyalty, Black, My booking, theme, currency and language'), async () => {
    for (const el of [h.logo, h.offersLink, h.loyaltyLink, h.myBookingButton, h.themeLight, h.themeDark, h.currencyButton, h.langEn, h.langAr]) {
      await expect(el).toBeVisible();
    }
    await expect(h.currencyButton).toContainText('SAR');
  });

  test(story('B2C-13419', 'Header', 'a guest sees Sign in'), async () => {
    await expect(h.signInButton).toBeVisible();
  });

  test(story('B2C-13419', 'Header', 'the logo goes back to the home page from another page'), async ({ page }) => {
    await h.open('/en/offers');
    await h.clickAndWaitForURL(h.logo, /\/en\/?$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  for (const path of ['/en/offers', '/en/login', '/en/contact-us', '/en/about-us']) {
    test(story('B2C-13419', 'Header', `is shown on ${path}`), async () => {
      await h.open(path);
      await expect(h.header).toBeVisible();
      await expect(h.logo).toBeVisible();
    });
  }
});

test.describe('B2C-13420 Footer', () => {
  test(story('B2C-13420', 'Contact', 'Call us, Email us, WhatsApp and Visit us use phone, mail, WhatsApp and maps links'), async () => {
    const contact = h.footer.getByRole('region', { name: 'Contact MacQueen' });
    const hrefs = await contact.getByRole('link').evaluateAll(els => els.map(e => e.getAttribute('href') ?? ''));
    expect(hrefs.some(x => x.startsWith('tel:')), 'Call us').toBe(true);
    expect(hrefs.some(x => x.startsWith('mailto:')), 'Email us').toBe(true);
    expect(hrefs.some(x => /wa\.me|whatsapp/.test(x)), 'WhatsApp').toBe(true);
    expect(hrefs.some(x => /maps\.google|goo\.gl\/maps|maps\.app/.test(x)), 'Visit us').toBe(true);
  });

  test(story('B2C-13420', 'Social icons', 'open in a new tab'), async () => {
    const social = h.footer.getByRole('list', { name: 'MacQueen on social media' }).getByRole('link');
    expect(await social.count()).toBeGreaterThan(0);
    const targets = await social.evaluateAll(els => els.map(e => e.getAttribute('target')));
    expect(targets.every(t => t === '_blank'), `targets: ${targets.join(',')}`).toBe(true);
  });

  test(story('B2C-13420', 'Social icons', 'link to real MacQueen profiles'), async () => {
    knownBug('The Twitter/X link is a placeholder "https://x.com/" (no profile) — social links are Strapi data entry');
    const hrefs = await h.footer.getByRole('list', { name: 'MacQueen on social media' }).getByRole('link')
      .evaluateAll(els => els.map(e => e.getAttribute('href') ?? ''));
    const bare = hrefs.filter(x => /^https?:\/\/(www\.)?[^/]+\/?$/.test(x));
    expect(bare, 'links without a profile path').toEqual([]);
  });

  test(story('B2C-13420', 'Links', 'Destinations, Offers, Black, Blog and Help centre are UI only (not links yet)'), async () => {
    for (const nav of ['Explore', 'Help']) await expect(h.footer.getByRole('navigation', { name: nav })).toBeVisible();
    const explore = h.footer.getByRole('navigation', { name: 'Explore' });
    await expect(explore).toContainText(/Destinations.*Offers.*Black.*Blog/);
    await expect(explore.getByRole('link')).toHaveCount(0);
    await expect(h.footer.getByRole('navigation', { name: 'Help' })).toContainText('Help centre & FAQ');
    await expect(h.footer.getByRole('navigation', { name: 'Help' }).getByRole('link', { name: /Help centre/ })).toHaveCount(0);
  });

  for (const [name, url] of [['Contact us', /\/en\/contact-us/], ['About', /\/en\/about-us/], ['Careers', /\/en\/careers/], ['Terms & Conditions', /\/en\/terms/], ['Privacy Policy', /\/en\/privacy/]] as const) {
    test(story('B2C-13420', 'Links', `${name} opens its page`), async ({ page }) => {
      await h.clickAndWaitForURL(h.footer.getByRole('link', { name, exact: true }), url);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    });
  }

  test(story('B2C-13420', 'Static content', 'shows payment methods, Ministry of Tourism logo and current copyright year'), async () => {
    const pay = h.footer.getByRole('list', { name: 'Accepted payment methods' });
    for (const m of ['American Express', 'mada', 'Visa', 'Mastercard', 'Apple Pay']) await expect(pay.getByRole('img', { name: m })).toBeVisible();
    await expect(h.footer.getByRole('img', { name: /Ministry of Tourism/ })).toBeVisible();
    await expect(h.footer).toContainText(`© ${new Date().getFullYear()}`);
  });

  // the login page has no footer: it is not in Figma yet (Jira comment, 22 Nov)
  for (const path of ['/en/offers', '/en/contact-us', '/en/about-us']) {
    test(story('B2C-13420', 'Footer', `is shown on ${path}`), async () => {
      await h.open(path);
      await expect(h.footer).toBeVisible();
    });
  }
});

test.describe('B2C-13421 Find hotels by destination', () => {
  test(story('B2C-13421', 'Country tabs', 'Saudi Arabia, UAE, Qatar, Bahrain, Kuwait in order, each with a flag, Saudi Arabia selected'), async () => {
    const tabs = h.tabs(h.findByDestination);
    expect((await tabs.allInnerTexts()).map(s => s.trim())).toEqual(['Saudi Arabia', 'UAE', 'Qatar', 'Bahrain', 'Kuwait']);
    await expect(tabs.first()).toHaveAttribute('aria-pressed', 'true');
    for (const t of await tabs.all()) expect(await t.locator('img').count(), 'flag').toBeGreaterThan(0);
  });

  test(story('B2C-13421', 'City links', 'selecting a country shows its "Hotels in [city]" links'), async () => {
    const uae = h.tabs(h.findByDestination).filter({ hasText: 'UAE' });
    await h.clickAndAssert(uae, async () => { await expect(uae).toHaveAttribute('aria-pressed', 'true', { timeout: 3_000 }); });
    const links = h.findByDestination.getByRole('listitem').getByRole('link');
    await expect(links.first()).toBeVisible();
    for (const t of await links.allInnerTexts()) expect(t.trim()).toMatch(/^Hotels in .+/);
    await expect(links.filter({ hasText: 'Hotels in Dubai' })).toHaveCount(1);
  });

  test(story('B2C-13421', 'Desktop', '"Show all destinations" is shown and opens the destinations page'), async () => {
    const all = h.findByDestination.getByRole('link', { name: 'Show all destinations' });
    await expect(all).toBeVisible();
    await expect(all).toHaveAttribute('href', /\/en\/destinations$/);
  });

  test(story('B2C-13421', 'Responsive', 'shows "View all", one column of city links and swipeable country tabs', '@responsive'), async () => {
    await expect(h.findByDestination.getByRole('link', { name: 'View all' })).toBeVisible();
    const lefts = await h.findByDestination.getByRole('list').evaluateAll(l => l.map(e => Math.round(e.getBoundingClientRect().left)));
    expect(new Set(lefts).size, 'one column').toBe(1);
    const tabsRow = h.tabs(h.findByDestination).first().locator('xpath=..');
    const overflow = await tabsRow.evaluate(e => getComputedStyle(e).overflowX);
    expect(['auto', 'scroll'], 'tabs row scrolls horizontally').toContain(overflow);
  });
});

test.describe('B2C-13424 Why book & App banner', () => {
  test(story('B2C-13424', 'Why book with MacQueen', 'shows the title and the 4 cards'), async () => {
    await expect(h.whyBook.getByRole('heading', { name: 'Why book with MacQueen' })).toBeVisible();
    for (const t of ['Fixed Prices', 'Exclusive Offers', 'Free cancellation', 'Luxury Stay']) await expect(h.whyBook.getByText(t).first()).toBeVisible();
  });

  test(story('B2C-13424', 'Statistics', 'the statistics row shows values and labels'), async () => {
    const terms = h.whyBook.getByRole('term');
    const values = h.whyBook.getByRole('definition');
    expect(await terms.count()).toBeGreaterThan(0);
    expect(await values.count()).toBe(await terms.count());
    for (const v of await values.allInnerTexts()) expect(v.trim()).not.toBe('');
  });

  test(story('B2C-13424', 'App banner', 'shows title, App Store rating and store links that open in a new tab'), async () => {
    await expect(h.appBanner.getByRole('heading', { name: 'Your trip, always in your pocket' })).toBeVisible();
    await expect(h.appBanner).toContainText(/\d\.\d\s*on the App Store/);
    const apple = h.appBanner.getByRole('link', { name: /App Store/ });
    const google = h.appBanner.getByRole('link', { name: /Google Play/ });
    await expect(apple).toHaveAttribute('href', /apps\.apple\.com\/.+macqueen/i);
    await expect(google).toHaveAttribute('href', /play\.google\.com\/store\/apps\/details\?id=com\.zeidex\.macqueen/);
    for (const l of [apple, google]) await expect(l).toHaveAttribute('target', '_blank');
  });

  test(story('B2C-13424', 'App banner', 'the QR code is shown on desktop'), async () => {
    await expect(h.appBanner.getByRole('img', { name: /QR code/ })).toBeVisible();
  });

  test(story('B2C-13424', 'App banner', 'the QR code is hidden on responsive', '@responsive'), async () => {
    await expect(h.appBanner.getByRole('img', { name: /QR code/ })).toBeHidden();
  });
});

test.describe('B2C-13778 Our latest offers', () => {
  test(story('B2C-13778', 'Section', 'shows the title and "All offers" opens the offers page'), async () => {
    await expect(h.latestOffers.getByRole('heading', { name: 'Our latest offers' })).toBeVisible();
    await h.clickAndWaitForURL(h.latestOffers.getByRole('link', { name: 'All offers' }), /\/en\/offers\/?$/);
  });

  test(story('B2C-13778', 'Offer card', 'the type tag is Promo code, Cashback or Loyalty Program'), async () => {
    const cards = h.latestOffers.getByRole('link').filter({ hasNot: h.page.getByText('All offers', { exact: true }) }).filter({ has: h.page.getByRole('img') });
    expect(await cards.count()).toBeGreaterThan(0);
    for (const text of await cards.allInnerTexts()) {
      const tag = text.trim().split('\n')[0].trim();
      expect(['Promo code', 'Cashback', 'Loyalty Program'], `tag "${tag}"`).toContain(tag);
    }
  });

  test(story('B2C-13778', 'Offer card', 'validity is a countdown, a "Valid till" date or nothing'), async () => {
    const cards = h.latestOffers.getByRole('link').filter({ has: h.page.getByRole('img') });
    for (const text of await cards.allInnerTexts()) {
      const t = text.replace(/\s+/g, ' ');
      if (/Ends in/.test(t)) expect(t).toMatch(/Ends in:? ?\d+ ?d \d{2} ?h \d{2} ?m/);
      else if (/Valid till/.test(t)) expect(t).toMatch(/Valid till:? ?\d{1,2} [A-Z][a-z]{2} \d{4}/);
    }
  });

  test(story('B2C-13778', 'Offer card', 'clicking a card opens the offer details page'), async ({ page }) => {
    const card = h.latestOffers.getByRole('link').filter({ has: h.page.getByRole('img') }).first();
    await h.clickAndWaitForURL(card, /\/en\/offers\/[^/?]+/);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  });

  test(story('B2C-13778', 'Arabic', 'the section is RTL with the Arabic title'), async ({ page }) => {
    // the site switches language with the header EN/AR switch (an /ar URL still renders English)
    await h.clickAndAssert(h.langAr, async () => { await expect(page.locator('html')).toHaveAttribute('dir', 'rtl', { timeout: 5_000 }); });
    const title = page.getByRole('heading', { name: 'أحدث العروض', exact: true });
    await expect(title, 'story: "أحدث العروض"').toBeVisible();
    expect(await title.evaluate(e => getComputedStyle(e).direction)).toBe('rtl');
  });
});

test.describe('B2C-13727 "Popular in Saudi Arabia"', () => {
  test(story('B2C-13727', 'Saved lists empty state', 'shows "Popular in Saudi Arabia" and opens the most booked Saudi city'), async () => {
    manual('Needs a logged-in test account with no saved lists; check it on the Saved Hotels page');
  });
});
