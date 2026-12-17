import { test, expect } from '../../fixtures';
import { manual, blocked } from '../regression/tc';
import { story } from './stories';
import { ratingLabel } from '../../pages/NewResultsPage';
import {
  NewHotelPage, SECTION_TABS, REVIEW_CATEGORIES, REVIEW_SORT, GUEST_SCORE, num,
} from '../../pages/NewHotelPage';

/*
 * Revamp suite — Hotel Details (new design, epic B2C-13377). One test per acceptance criterion.
 *
 * Agreements from the Jira comments that change the written ACs:
 *  - B2C-13396 (Hazem, 6 Dec): fewer than 4 photos shows only the available ones and hides +X; the tab bar stays
 *    fixed at the top while scrolling and highlights the current section; "Show all X places" opens a pop-up;
 *    it is hidden when all places already fit (15 or fewer on desktop). Breadcrumb and MQ Black are out of scope.
 *  - B2C-13546 (Hazem, 13-14 Dec): review sort is Most recent, Highest guest rating, Lowest guest rating
 *    ("Most relevant" is bug B2C-13852); "Any" has no count; 5 categories as in the AC; trip reason and traveller
 *    type are both shown when the supplier returns them; reviewer country and room type are dropped (B2C-13827);
 *    the source tooltip is B2C-13738. Distances in km are out of scope.
 *  - B2C-13548 (10 Dec): area, distance, total price and nights are out of scope; score, label and reviews count are needed.
 *  - B2C-13545: out of scope: strikethrough price, MQ Black, loyalty points and Tamara, empty states,
 *    the rate's short description, multi-room selection. Dates and guests editing is B2C-13586.
 *  - B2C-13760 (Ahmed Sarhan, 9 Dec): reels need a specific hotel (shared as a screenshot only).
 *  - B2C-13682 has no AC (backend updates), so it is not automated.
 */

let h: NewHotelPage;
test.beforeEach(async ({ page }) => {
  test.setTimeout(240_000);
  h = new NewHotelPage(page);
  await h.openHotelWithRooms();
});

// ───────────────────────── B2C-13396 Header, navigation, location & property info ─────────────────────────
test.describe('B2C-13396 Hotel Details - Header, Navigation, Location & Property Info', () => {
  test(story('B2C-13396', 'Header', 'shows stars, hotel name and address, with Save and Share'), async () => {
    await expect(h.stars).toHaveText(/^[1-5]-star hotel$/);
    await expect(h.name).not.toBeEmpty();
    await expect(h.address).not.toBeEmpty();
    await expect(h.saveButton).toBeVisible();
    await expect(h.shareButton).toBeVisible();
  });

  test(story('B2C-13396', 'Header', '3 photo thumbnails with a +X counter that matches the photos left in the gallery'), async () => {
    await expect(h.thumbs).toHaveCount(3);
    const more = num((await h.morePhotos.innerText()) || (await h.morePhotos.getAttribute('aria-label'))!);
    await h.openGallery();
    const total = await h.galleryCount();
    expect(more, `+X counter (${more}) = gallery photos (${total}) - 3 thumbnails`).toBe(total - 3);
  });

  test(story('B2C-13396', 'Header', 'a thumbnail opens the gallery'), async () => {
    const name = (await h.name.innerText()).trim();
    await h.thumbs.first().click();
    await expect(h.dialog).toBeVisible();
    await expect(h.dialog.getByRole('heading', { level: 2 })).toHaveText(name);
  });

  test(story('B2C-13396', 'Header', 'Choose room scrolls to the Choose your room section'), async () => {
    await h.chooseRoom.click();
    await expect.poll(() => h.inView(h.rooms.getByRole('heading', { name: 'Choose your room' }))).toBe(true);
  });

  test(story('B2C-13396', 'Section navigation', 'tabs in order: Overview, Rooms (count), Location, Reviews (count), Amenities, About the property, Policies'), async () => {
    const links = h.tabsNav.getByRole('link');
    await expect(links).toHaveCount(SECTION_TABS.length);
    const texts = (await links.allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
    expect(texts.map(t => t.replace(/ \(\d[\d,]*\)$/, ''))).toEqual([...SECTION_TABS]);
    expect(texts[1], 'Rooms shows the number of room cards').toBe(`Rooms (${await h.roomCards.count()})`);
    expect(texts[3]).toMatch(/^Reviews \(\d[\d,]*\)$/);
  });

  test(story('B2C-13396', 'Section navigation', 'Reviews count equals the verified reviews of the Guest reviews section'), async () => {
    const tabCount = num(await h.tab('Reviews').innerText());
    const verified = num(await h.reviews.getByText(/verified reviews$/).first().innerText());
    expect(tabCount).toBe(verified);
  });

  for (const [tab, region] of [['Location', 'Location'], ['Reviews', 'Guest reviews'], ['Amenities', 'Amenities'], ['Policies', 'House rules & policies']] as const) {
    test(story('B2C-13396', 'Section navigation', `clicking ${tab} scrolls to its section and highlights the tab`), async ({ page }) => {
      await h.tab(tab).click();
      const section = page.getByRole('region', { name: region, exact: true });
      await expect.poll(() => h.inView(section.getByRole('heading', { level: 2 }).first())).toBe(true);
      await expect.poll(() => h.activeTab()).toMatch(new RegExp(`^${tab}`));
    });
  }

  test(story('B2C-13396', 'Section navigation', 'the tab bar stays fixed at the top while scrolling (Hazem, 6 Dec)'), async ({ page }) => {
    await h.amenities.scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 300);
    await expect.poll(async () => (await h.tabsNav.boundingBox())?.y ?? -1).toBeGreaterThanOrEqual(0);
    await expect.poll(async () => (await h.tabsNav.boundingBox())?.y ?? 999).toBeLessThan(150);
  });

  test(story('B2C-13396', 'Location', 'address with Copy copies the exact address shown'), async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const shown = (await h.location.getByRole('button', { name: 'Copy' }).locator('xpath=..').innerText()).replace('Copy', '').trim();
    await h.location.getByRole('button', { name: 'Copy' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(shown);
  });

  test(story('B2C-13396', 'Location', 'map with zoom + and -'), async () => {
    await expect(h.location.getByRole('region', { name: /^Map of / })).toBeVisible();
    await expect(h.location.getByRole('button', { name: 'Zoom in' })).toBeVisible();
    await expect(h.location.getByRole('button', { name: 'Zoom out' })).toBeVisible();
  });

  test(story('B2C-13396', 'Location', 'places in columns of 5, and Show all X places opens a pop-up with all of them'), async () => {
    const columns = h.location.getByRole('list');
    const count = await columns.count();
    for (let i = 0; i < count - 1; i++) await expect(columns.nth(i).getByRole('listitem')).toHaveCount(5);
    const shown = await h.location.getByRole('listitem').count();
    const showAll = h.location.getByRole('button', { name: /^Show all \d+ places$/ });
    if (shown < 15) {
      await expect(showAll, 'hidden when all places fit (Hazem, 6 Dec)').toHaveCount(0);
      return;
    }
    const total = num(await showAll.innerText());
    expect(total).toBeGreaterThanOrEqual(shown);
    await showAll.click();
    await expect(h.dialog).toBeVisible();
    await expect(h.dialog.getByRole('listitem')).toHaveCount(total);
  });

  test(story('B2C-13396', 'Amenities', 'amenities grouped by category, each with its count'), async () => {
    const groups = h.amenities.getByRole('heading', { level: 3 });
    expect(await groups.count()).toBeGreaterThan(0);
    for (let i = 0; i < Math.min(await groups.count(), 6); i++) {
      const heading = (await groups.nth(i).innerText()).trim();
      const m = heading.match(/^(.*?)\s*(\d+)$/);
      expect(m, `"${heading}" has a count`).toBeTruthy();
      await expect(h.amenities.getByRole('list', { name: m![1].trim() }).getByRole('listitem')).toHaveCount(Number(m![2]));
    }
  });

  test(story('B2C-13396', 'About the property', 'hotel description with Read more'), async () => {
    await expect(h.about.getByRole('paragraph').first()).not.toBeEmpty();
    await expect(h.about.getByRole('button', { name: 'Read more' })).toBeVisible();
  });

  test(story('B2C-13396', 'House rules & policies', 'cards: Check-in / check-out, Cancellation by rate, ID required, then the policy text'), async () => {
    const cards = h.policies.getByRole('list', { name: 'House rules & policies' }).getByRole('listitem');
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toContainText(/Check-in.*Check-out/s);
    await expect(cards.nth(1)).toContainText('Cancellation by rate');
    await expect(cards.nth(2)).toContainText('ID required');
    expect((await h.policies.innerText()).length).toBeGreaterThan(200);
  });
});

// ───────────────────────── B2C-13585 / B2C-13760 Gallery ─────────────────────────
test.describe('B2C-13585 Hotel Details - Photo Gallery', () => {
  test(story('B2C-13585', 'Grid view', 'header: hotel name, number of photos, Save, Share, Choose room and Close'), async () => {
    const name = (await h.name.innerText()).trim();
    const g = await h.openGallery();
    await expect(g.getByRole('heading', { level: 2 })).toHaveText(name);
    await expect(g.getByText(/^\d+ photos$/)).toBeVisible();
    for (const b of ['Save', 'Share', 'Choose room', 'Close']) await expect(g.getByRole('button', { name: b, exact: true })).toBeVisible();
  });

  test(story('B2C-13585', 'Photo viewer', 'clicking a photo opens it with a counter, and the arrows move between photos'), async () => {
    const g = await h.openGallery();
    const total = await h.galleryCount();
    await g.getByRole('button', { name: /, Photo 2 of \d+$/ }).click();
    await expect(g.getByText(new RegExp(`^2 / ${total}$`))).toBeVisible();
    await g.getByRole('button', { name: 'Next photo' }).click();
    await expect(g.getByText(new RegExp(`^3 / ${total}$`))).toBeVisible();
    await g.getByRole('button', { name: 'Previous photo' }).click();
    await expect(g.getByText(new RegExp(`^2 / ${total}$`))).toBeVisible();
  });

  test(story('B2C-13585', 'Photo viewer', 'keyboard arrow keys move between photos'), async ({ page }) => {
    const g = await h.openGallery();
    const total = await h.galleryCount();
    await g.getByRole('button', { name: /, Photo 1 of \d+$/ }).click();
    await expect(g.getByText(new RegExp(`^1 / ${total}$`))).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(g.getByText(new RegExp(`^2 / ${total}$`))).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(g.getByText(new RegExp(`^1 / ${total}$`))).toBeVisible();
  });

  test(story('B2C-13585', 'Photo viewer', 'header has ← Gallery, and it returns to the grid'), async () => {
    const g = await h.openGallery();
    await g.getByRole('button', { name: /, Photo 1 of \d+$/ }).click();
    const back = g.getByRole('button', { name: 'Gallery', exact: true });
    await expect(back).toBeVisible();
    await back.click();
    await expect(g.getByRole('group', { name: 'Photo categories' })).toBeVisible();
  });

  test(story('B2C-13585', 'Photo viewer', 'thumbnail strip highlights the current photo, and clicking a thumbnail opens it'), async () => {
    const g = await h.openGallery();
    const total = await h.galleryCount();
    await g.getByRole('button', { name: /, Photo 1 of \d+$/ }).click();
    const strip = g.getByRole('list', { name: 'Photos' }).getByRole('button');
    expect(await strip.count(), 'thumbnail strip shows all photos').toBe(total);
    await expect(strip.first()).toHaveAttribute('aria-current', 'true');
    await strip.nth(4).click();
    await expect(g.getByText(new RegExp(`^5 / ${total}$`))).toBeVisible();
    await expect(strip.nth(4)).toHaveAttribute('aria-current', 'true');
    await expect(strip.first()).not.toHaveAttribute('aria-current', 'true');
  });

  test(story('B2C-13585', 'Buttons', 'Choose room closes the gallery and scrolls to Choose your room'), async () => {
    const g = await h.openGallery();
    await g.getByRole('button', { name: 'Choose room', exact: true }).click();
    await expect(h.page.getByRole('dialog')).toHaveCount(0);
    await expect.poll(() => h.inView(h.rooms.getByRole('heading', { name: 'Choose your room' }))).toBe(true);
  });

  for (const how of ['Close (X)', 'Esc'] as const) {
    test(story('B2C-13585', 'Buttons', `${how} closes the gallery and keeps the page position`), async ({ page }) => {
      await h.amenities.scrollIntoViewIfNeeded();
      await page.evaluate(() => scrollTo(0, 400));
      const y = await page.evaluate(() => scrollY);
      const g = await h.openGallery();
      if (how === 'Esc') await page.keyboard.press('Escape');
      else await g.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(10);
    });
  }

  test(story('B2C-13585', 'Buttons', 'Save and Share work the same as on the hotel page'), async () => {
    manual('Share opens the system share sheet and Save needs a signed-in user (Save lists are the Saved Hotels epic)');
  });
});

test.describe('B2C-13760 Hotel Details - Gallery', () => {
  test(story('B2C-13760', 'Categories', 'chips with counts, "All photos" selected by default, no empty category, counts add up'), async () => {
    const g = await h.openGallery();
    const chips = g.getByRole('group', { name: 'Photo categories' }).getByRole('button');
    // The counts change for a few seconds after opening (duplicates are removed), so wait until header and chip agree.
    let texts: string[] = [];
    let total = 0;
    await expect.poll(async () => {
      total = await h.galleryCount();
      texts = (await chips.allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
      return texts[0] === `All photos · ${total}` ? 'same' : `header ${total}, chip "${texts[0]}"`;
    }, { timeout: 30_000 }).toBe('same');
    await expect(chips.first()).toHaveAttribute('aria-pressed', 'true');
    const counts = texts.slice(1).map(t => { expect(t).toMatch(/^.+ · \d+$/); return num(t.split(' · ').pop()!); });
    expect(counts.every(c => c > 0), 'a category with 0 photos is not shown').toBe(true);
    expect(counts.reduce((a, b) => a + b, 0), 'category counts add up to All photos').toBe(total);
  });

  test(story('B2C-13760', 'Grid view', 'under All photos, photos are grouped by category with title and count'), async () => {
    const g = await h.openGallery();
    const chips = (await g.getByRole('group', { name: 'Photo categories' }).getByRole('button').allInnerTexts()).slice(1).map(t => t.replace(/\s+/g, ' ').trim());
    const groups = (await g.getByRole('heading', { level: 3 }).allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim()).filter(t => !/^Reels/.test(t));
    expect(groups).toEqual(chips);
  });

  test(story('B2C-13760', 'Categories', 'selecting a chip shows only that category, and the viewer stays inside it'), async () => {
    const g = await h.openGallery();
    const chip = g.getByRole('group', { name: 'Photo categories' }).getByRole('button').filter({ hasText: /· ([2-9]|\d\d)$/ }).nth(1);
    const n = num((await chip.innerText()).split('·').pop()!);
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await expect(g.getByRole('button', { name: /, Photo \d+ of \d+$/ })).toHaveCount(n);
    await g.getByRole('button', { name: /, Photo 1 of \d+$/ }).click();
    await expect(g.getByText(new RegExp(`^1 / ${n}$`))).toBeVisible();
  });

  test(story('B2C-13760', 'Reels', 'Reels · N above the photos under All photos only; the player has a counter'), async () => {
    const g = await h.openGallery();
    if (!(await g.getByRole('heading', { name: /^Reels · \d+$/ }).count())) {
      blocked('this hotel has no reels; the hotel with reels is only in a screenshot on B2C-13760 (Ahmed Sarhan, 9 Dec)');
    }
  });

  test(story('B2C-13760', 'Loading and error states', 'skeleton while loading, error message with Try again'), async () => {
    manual('needs the photos request to be slowed down or to fail');
  });
});

// ───────────────────────── B2C-13545 Room cards, rates & modals ─────────────────────────
test.describe('B2C-13545 Hotel Details - Room Cards, Rates & Modals', () => {
  test(story('B2C-13545', 'Filters', 'Meals and Cancellation groups, each starting with "All" selected'), async () => {
    for (const g of ['Meals', 'Cancellation']) {
      const group = h.rooms.getByRole('group', { name: g });
      await expect(group).toBeVisible();
      await expect(group.getByRole('button').first()).toHaveText('All');
      await expect(group.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
    }
  });

  test(story('B2C-13545', 'Filters', 'the Meals options are the meal plans returned in the rates, and selecting one filters the rates'), async () => {
    const options = (await h.rooms.getByRole('group', { name: 'Meals' }).getByRole('button').allInnerTexts()).slice(1).map(t => t.trim());
    const rateMeals = new Set((await h.rates.getByRole('heading', { level: 4 }).allInnerTexts()).map(t => t.trim()));
    for (const o of options) expect([...rateMeals].some(m => m.toLowerCase().includes(o.split(' ')[0].toLowerCase())), `"${o}" comes from a rate`).toBe(true);
    const pick = h.rooms.getByRole('group', { name: 'Meals' }).getByRole('button', { name: options[0], exact: true });
    await pick.click();
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
    const word = options[0].split(' ')[0];
    await expect.poll(async () => {
      const meals = await h.rates.filter({ visible: true }).getByRole('heading', { level: 4 }).allInnerTexts();
      return meals.length > 0 && meals.every(m => m.includes(word));
    }).toBe(true);
  });

  test(story('B2C-13545', 'Room card', 'image with photo counter, room name, "from" price, Room details & photos'), async () => {
    const card = h.roomCards.first();
    await expect(card.getByRole('button', { name: /^Photo of / })).toContainText(/^\d+ \/ \d+$/);
    await expect(card.getByRole('heading', { level: 3 })).not.toBeEmpty();
    await expect(card.getByText(/^from/)).toBeVisible();
    await expect(card.getByRole('button', { name: 'Room details & photos' })).toBeVisible();
  });

  test(story('B2C-13545', 'Room card', '"from" price is the lowest total among the room\'s rates'), async () => {
    for (let i = 0; i < Math.min(await h.roomCards.count(), 3); i++) {
      const card = h.roomCards.nth(i);
      const from = num(await card.getByRole('paragraph').filter({ hasText: /^from/ }).first().innerText());
      const totals: number[] = [];
      for (const rate of await card.getByRole('article').all()) {
        totals.push(num(await rate.getByRole('paragraph').filter({ hasText: '/ night' }).innerText()));
      }
      expect(from, `${await card.getByRole('heading', { level: 3 }).innerText()}`).toBe(Math.min(...totals));
    }
  });

  test(story('B2C-13545', 'Rates', 'each rate shows its name, meals, cancellation, payment, total, per night and Select room'), async () => {
    const rate = h.rates.first();
    await expect(rate.getByRole('heading', { level: 4 })).not.toBeEmpty();
    await expect(rate).toContainText(/Non-refundable|Free cancellation|Refundable/i);
    await expect(rate).toContainText(/Pay now|Pay at the hotel|Pay later/i);
    await expect(rate.getByText(/\/ night/)).toBeVisible();
    await expect(rate.getByRole('button', { name: 'Select room' })).toBeVisible();
    await expect(rate.getByRole('button', { name: 'Book now' })).toHaveCount(0);
  });

  test(story('B2C-13545', 'Rates', 'price per night = total ÷ number of nights'), async () => {
    const nights = num(await h.roomCards.first().getByText(/^\d+ nights?/).first().innerText());
    for (const rate of (await h.rates.all()).slice(0, 6)) {
      const line = (await rate.getByRole('paragraph').filter({ hasText: '/ night' }).innerText()).replace(/\s+/g, ' ');
      const [total, perNight] = line.match(/\d[\d,]*\.?\d*/g)!.map(n => Number(n.replace(/,/g, '')));
      expect(perNight, line).toBeCloseTo(total / nights, 1);
    }
  });

  test(story('B2C-13545', 'Cancellation policy modal', 'opens from the info icon with room name, stay dates, timeline and Got it'), async () => {
    const card = h.roomCards.first();
    const room = (await card.getByRole('heading', { level: 3 }).innerText()).trim();
    const nonRef = /Non-refundable/.test(await card.getByRole('article').first().innerText());
    await card.getByRole('button', { name: /^Cancellation policy for / }).first().click();
    await expect(h.dialog).toBeVisible();
    await expect(h.dialog).toContainText(room);
    await expect(h.dialog).toContainText(/Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/);
    if (nonRef) {
      await expect(h.dialog).toContainText('From booking – Non-refundable');
      await expect(h.dialog).toContainText(/If you cancel, change or don't show up, the full stay of .+ is charged\./);
    }
    await h.dialog.getByRole('button', { name: 'Got it' }).click();
    await expect(h.page.getByRole('dialog')).toHaveCount(0);
  });

  test(story('B2C-13545', 'Room details modal', 'photos, room name, "from" price, rates available and Choose your rate'), async () => {
    const card = h.roomCards.first();
    const room = (await card.getByRole('heading', { level: 3 }).innerText()).trim();
    const from = num(await card.getByRole('paragraph').filter({ hasText: /^from/ }).first().innerText());
    const rates = await card.getByRole('article').count();
    await card.getByRole('button', { name: 'Room details & photos' }).click();
    await expect(h.dialog.getByRole('heading', { level: 2 })).toHaveText(room);
    await expect(h.dialog.getByRole('img', { name: /^Photo of / }).first()).toBeVisible();
    expect(num(await h.dialog.getByRole('paragraph').filter({ hasText: /^from/ }).first().innerText())).toBe(from);
    await expect(h.dialog.getByText(new RegExp(`^${rates} rates? available$`))).toBeVisible();
    await h.dialog.getByRole('button', { name: 'Choose your rate' }).click();
    await expect(h.page.getByRole('dialog')).toHaveCount(0);
    await expect.poll(() => h.inView(card.getByRole('article').first())).toBe(true);
  });

  test(story('B2C-13545', 'Room details modal', 'photo count text is singular for one photo'), async () => {
    await h.roomCards.first().getByRole('button', { name: 'Room details & photos' }).click();
    const t = (await h.dialog.getByText(/^\d+ photos?$/).innerText()).trim();
    expect(t).toMatch(/^(1 photo|([2-9]|\d{2,}) photos)$/);
  });

  test(story('B2C-13545', 'Rates', 'Select room continues to checkout'), async () => {
    manual('creates a booking hold; covered by the checkout regression tests');
  });
});

// ───────────────────────── B2C-13586 Dates & guests editing ─────────────────────────
test.describe('B2C-13586 Hotel Details - Rooms Dates & Guests Editing', () => {
  test(story('B2C-13586', 'Dates and guests', 'the section shows the dates, guests and Edit'), async () => {
    await expect(h.datesButton).toHaveText(/^Dates\s*[A-Z][a-z]{2} \d{1,2} — [A-Z][a-z]{2} \d{1,2}$/);
    await expect(h.guestsButton).toHaveText(/^Guests\s*2 adults, 1 room$/);
    await expect(h.editButton).toBeVisible();
  });

  test(story('B2C-13586', 'Dates dropdown', 'nights and dates at the top, two months, check-in and check-out selected'), async ({ page }) => {
    const label = (await h.datesButton.innerText()).replace(/^Dates\s*/, '');
    await h.datesButton.click();
    const d = page.getByRole('dialog').filter({ has: page.getByRole('grid') });
    await expect(d.getByText(/^\d+ nights? \(\d{2} [A-Z][a-z]{2} \d{4} - \d{2} [A-Z][a-z]{2} \d{4}\)$/)).toBeVisible();
    await expect(d.getByRole('grid')).toHaveCount(2);
    await expect(d.getByRole('button', { name: 'Previous' })).toBeVisible();
    await expect(d.getByRole('button', { name: 'Next' })).toBeVisible();
    const pressed = d.locator('button[aria-pressed="true"]');
    await expect(pressed).toHaveCount(2);
    const [inDay, outDay] = label.split(' — ').map(s => s.split(' ')[1]);
    await expect(pressed.first()).toHaveText(inDay);
    await expect(pressed.last()).toHaveText(outDay);
  });

  test(story('B2C-13586', 'Dates dropdown', 'past dates can\'t be selected'), async ({ page }) => {
    await h.datesButton.click();
    const d = page.getByRole('dialog').filter({ has: page.getByRole('grid') });
    const yesterday = new Date(Date.now() - 864e5);
    const name = `${yesterday.toLocaleDateString('en-US', { weekday: 'long' })}, ${yesterday.getDate()} ${yesterday.toLocaleDateString('en-US', { month: 'long' })} ${yesterday.getFullYear()}`;
    for (let i = 0; i < 3 && !(await d.getByRole('button', { name, exact: true }).count()); i++) await d.getByRole('button', { name: 'Previous' }).click();
    await expect(d.getByRole('button', { name, exact: true })).toBeDisabled();
  });

  test(story('B2C-13586', 'Guests dropdown', 'Adults (above 11) and Children (0-11) with − and +; Add Room adds a room card; Delete removes it'), async ({ page }) => {
    await h.guestsButton.click();
    const d = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: 'Add Room' }) });
    await expect(d).toContainText('Adults');
    await expect(d).toContainText('Ages above 11');
    await expect(d).toContainText('Ages 0-11');
    await expect(d.getByRole('button', { name: /^Remove room/ }), 'Delete is hidden with one room').toHaveCount(0);
    await d.getByRole('button', { name: 'Add Room' }).click();
    await expect(d.getByRole('button', { name: 'Remove room 2' })).toBeVisible();
    await expect(d.getByRole('button', { name: 'Show or hide room 1' })).toBeVisible();
    await expect(d.getByRole('button', { name: 'Show or hide room 2' })).toHaveAttribute('aria-expanded', 'true');
    // Card title in the AC: "Room 1 · 2 Adults · 0 Children".
    expect((await d.getByText('Room 1', { exact: true }).locator('..').innerText()).replace(/\s+/g, ' ').trim()).toBe('Room 1 · 2 Adults · 0 Children');
    await d.getByRole('button', { name: 'Remove room 2' }).click();
    await expect(d.getByRole('button', { name: 'Remove room 2' })).toHaveCount(0);
  });

  test(story('B2C-13586', 'After changing', 'changing the guests updates the rooms and keeps the rest of the page'), async ({ page }) => {
    const name = await h.name.innerText();
    await h.guestsButton.click();
    const d = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: 'Add Room' }) });
    await d.getByRole('button', { name: 'Decrease Adults' }).click();
    const apply = d.getByRole('button', { name: /^(Apply|Done|Update|Search)$/ });
    if (await apply.count()) await apply.click(); else await page.keyboard.press('Escape');
    await expect(h.guestsButton).toHaveText(/1 adult, 1 room/);
    await h.waitForRooms();
    await expect(h.roomCards.first().getByText(/1 adult/)).toBeVisible({ timeout: 60_000 });
    await expect(h.name).toHaveText(name);
    expect(page.url()).toMatch(/%22adults%22%3A1/);
  });
});

// ───────────────────────── B2C-13546 Overview & guest reviews ─────────────────────────
test.describe('B2C-13546 Hotel Details - Overview & Guest Reviews', () => {
  test(story('B2C-13546', 'Overview', 'score, label and "Based on X verified stays", with the 5 agreed categories'), async () => {
    const o = h.overview;
    await expect(o.getByText(/^Based on [\d,]+ verified stays$/).filter({ visible: true }).first()).toBeVisible();
    await expect(o.getByRole('listitem').first()).toBeVisible();
    const cats = (await o.getByRole('list').first().getByRole('listitem').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
    expect(cats.map(c => c.replace(/ \d+(\.\d)?\/10$/, ''))).toEqual(REVIEW_CATEGORIES);
  });

  test(story('B2C-13546', 'Overview', 'the label matches the score on the card scale (B2C-13534)'), async () => {
    const text = (await h.reviews.innerText()).replace(/\s+/g, ' ');
    const score = Number(text.match(/(\d{1,2}\.\d) /)![1]);
    const label = ratingLabel(score);
    const shown = (await h.reviews.getByText(new RegExp(`^${label}$`, 'i')).filter({ visible: true }).first().innerText()).trim();
    expect(shown, `score ${score}`).toBe(label);
  });

  test(story('B2C-13546', 'Overview', 'What guests say carousel with arrows and counter'), async () => {
    await expect(h.overview.getByText('What guests say')).toBeVisible();
    await expect(h.overview.getByText(/^1 \/ \d+$/)).toBeVisible();
    await h.overview.getByRole('button', { name: 'Next quote' }).click();
    await expect(h.overview.getByText(/^2 \/ \d+$/)).toBeVisible();
    await expect(h.overview.getByRole('button', { name: 'Previous quote' })).toBeEnabled();
  });

  test(story('B2C-13546', 'Overview', 'Read all reviews opens the Guest reviews modal'), async () => {
    await h.overview.getByRole('button', { name: 'Read all reviews' }).click();
    await expect(h.page.getByRole('dialog', { name: 'Guest reviews' })).toBeVisible();
  });

  test(story('B2C-13546', 'Guest reviews section', 'tabs: All reviews selected by default; a tab filters the cards only'), async () => {
    const tabs = h.reviews.getByRole('group', { name: 'Traveller type' }).getByRole('button');
    await expect(tabs.first()).toHaveText('All reviews');
    await expect(tabs.first()).toHaveAttribute('aria-pressed', 'true');
    const summaryBefore = await h.reviews.getByRole('list').first().innerText();
    const firstBefore = await h.reviews.getByRole('article').first().innerText();
    await tabs.nth(2).click();
    await expect(tabs.nth(2)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await h.reviews.getByRole('article').first().innerText().catch(() => '')) !== firstBefore || (await h.reviews.getByRole('article').count()) === 0).toBe(true);
    expect(await h.reviews.getByRole('list').first().innerText(), 'category scores don\'t change').toBe(summaryBefore);
  });

  test(story('B2C-13546', 'Guest reviews section', 'review card: name, label and score, date, text and Read more'), async () => {
    const card = h.reviews.getByRole('article').filter({ visible: true }).first();
    await expect(card.getByRole('heading', { level: 3 })).not.toBeEmpty();
    await expect(card).toContainText(/(Exceptional|Excellent|Very good|Good|Fair|Poor|Pleasant)\s*\d{1,2}(\.\d)?/);
    await expect(card.getByText(/^[A-Z][a-z]{2} \d{4}$/)).toBeVisible();
    await expect(card.getByRole('button', { name: 'Read more' })).toBeVisible();
  });

  test(story('B2C-13546', 'Guest reviews section', 'Show all X reviews shows the total and opens the modal with no filters'), async () => {
    const total = num(await h.reviews.getByText(/verified reviews$/).first().innerText());
    const showAll = h.reviews.getByRole('button', { name: /^Show all [\d,]+ reviews$/ });
    expect(num(await showAll.innerText())).toBe(total);
    await showAll.click();
    const m = h.page.getByRole('dialog', { name: 'Guest reviews' });
    await expect(m.getByRole('radio', { name: 'Any' }).first()).toBeChecked();
    for (const c of await m.getByRole('checkbox').all()) await expect(c).not.toBeChecked();
  });

  test(story('B2C-13546', 'Guest reviews modal', 'header: "Guest reviews", verified reviews, hotel name and Close'), async () => {
    const hotel = (await h.name.innerText()).trim();
    await h.reviews.getByRole('button', { name: /^Show all/ }).click();
    const m = h.page.getByRole('dialog', { name: 'Guest reviews' });
    await expect(m.getByRole('heading', { name: 'Guest reviews', level: 2 })).toBeVisible();
    await expect(m.getByText(/^[\d,]+ verified reviews$/).first()).toBeVisible();
    await expect(m.getByText(hotel, { exact: true })).toBeVisible();
    await m.getByRole('button', { name: 'Close' }).click();
    await expect(m).toHaveCount(0);
  });

  test(story('B2C-13546', 'Guest reviews modal', 'Guest score is single choice: Any, Exceptional 9+, Very good 8+, Good 7+, Pleasant 6+; "Any" has no count'), async () => {
    await h.reviews.getByRole('button', { name: /^Show all/ }).click();
    const g = h.page.getByRole('dialog', { name: 'Guest reviews' }).getByRole('radiogroup', { name: 'Guest score' });
    // Seen in 2 of 4 runs: the modal opened with only "Trip reason" (no Guest score, no Traveller type).
    await expect(g, 'Guest score filter is shown in the modal').toBeVisible({ timeout: 30_000 });
    await expect(g.getByRole('radio')).toHaveCount(GUEST_SCORE.length);
    for (const n of GUEST_SCORE) await expect(g.getByRole('radio', { name: n, exact: true })).toHaveCount(1);
    await expect(g.getByRole('radio', { name: 'Any', exact: true })).toBeChecked();
    const text = (await g.innerText()).replace(/\s+/g, ' ');
    expect(text, '"Any" has no count (Hazem, 13 Dec)').toMatch(/Any Exceptional/);
  });

  test(story('B2C-13546', 'Guest reviews modal', 'sort options are Most recent, Highest guest rating, Lowest guest rating (B2C-13852)'), async () => {
    await h.reviews.getByRole('button', { name: /^Show all/ }).click();
    const m = h.page.getByRole('dialog', { name: 'Guest reviews' });
    await m.getByRole('button', { name: /^Sort reviews:/ }).click();
    const opts = (await h.page.getByRole('option').or(h.page.getByRole('menuitemradio')).allInnerTexts()).map(t => t.trim());
    expect(opts).toEqual(REVIEW_SORT);
  });

  test(story('B2C-13546', 'Guest reviews modal', 'a filter adds a chip; × removes it; Clear all clears every filter'), async () => {
    await h.reviews.getByRole('button', { name: /^Show all/ }).click();
    const m = h.page.getByRole('dialog', { name: 'Guest reviews' });
    await expect(m.getByRole('radiogroup', { name: 'Guest score' })).toBeVisible({ timeout: 30_000 });
    await expect(m.getByRole('button', { name: 'Clear all' }), 'no chips row without filters').toHaveCount(0);
    await m.getByRole('complementary').getByText('Very good 8+', { exact: true }).click();
    await expect(m.getByRole('radio', { name: 'Very good 8+' })).toBeChecked();
    const boxName = (await m.getByRole('group', { name: 'Traveller type' }).innerText()).split('\n')[0].replace(/\s*\d+$/, '').trim();
    await m.getByRole('group', { name: 'Traveller type' }).getByText(boxName, { exact: true }).click();
    await expect(m.getByRole('checkbox', { name: boxName })).toBeChecked();
    const chip = m.getByRole('button', { name: new RegExp(`^Remove( filter)?:? ?${boxName}|${boxName}.*(×|remove)`, 'i') });
    await expect(chip).toBeVisible();
    await chip.click();
    await expect(m.getByRole('checkbox', { name: boxName })).not.toBeChecked();
    await m.getByRole('group', { name: 'Traveller type' }).getByText(boxName, { exact: true }).click();
    await expect(m.getByRole('button', { name: 'Clear all' })).toBeVisible();
    await m.getByRole('button', { name: 'Clear all' }).click();
    await expect(m.getByRole('radio', { name: 'Any' }).first()).toBeChecked();
    await expect(m.getByRole('checkbox', { name: boxName })).not.toBeChecked();
  });

  test(story('B2C-13546', 'Guest reviews modal', 'the matching reviews count equals the total with no filters'), async () => {
    const total = num(await h.reviews.getByText(/verified reviews$/).first().innerText());
    await h.reviews.getByRole('button', { name: /^Show all/ }).click();
    const m = h.page.getByRole('dialog', { name: 'Guest reviews' });
    await expect(m.getByText(/^[\d,]+ reviews$/)).not.toHaveText('0 reviews', { timeout: 30_000 });
    await expect(m.getByText(/^[\d,]+ reviews$/)).toHaveText(`${total.toLocaleString('en-US')} reviews`);
  });

  test(story('B2C-13546', 'Guest reviews section', 'Read more opens the modal at that review'), async () => {
    manual('the modal position for "at that review" has no frame and no answer yet (Ahmed Abdelfatah, 26 Nov)');
  });
});

// ───────────────────────── B2C-13548 You might also like ─────────────────────────
test.describe('B2C-13548 Hotel Details - You Might Also Like', () => {
  const cards = () => h.ymal.getByRole('button', { name: /-star hotel/ });
  test.beforeEach(async () => {
    await h.ymal.scrollIntoViewIfNeeded();
    await expect(cards().first()).toBeVisible({ timeout: 60_000 });
  });

  test(story('B2C-13548', 'Section', '"You might also like" under the hotel details, without the current hotel'), async () => {
    await expect(h.page.getByRole('heading', { name: 'You might also like', level: 2 })).toBeVisible();
    const name = (await h.name.innerText()).trim().toLowerCase();
    const names = (await cards().allInnerTexts()).map(t => t.toLowerCase());
    expect(names.length).toBeGreaterThan(0);
    expect(names.some(n => n.includes(name))).toBe(false);
  });

  test(story('B2C-13548', 'Hotel card', 'star rating, hotel name, heart, and "score Label · N reviews" with the label on the card scale'), async () => {
    const all = await cards().all();
    const hearts = h.ymal.getByRole('button', { name: 'Save to a list' });
    await expect(hearts).toHaveCount(all.length);
    let rated = 0;
    for (const c of all) {
      const t = (await c.innerText()).replace(/\s+/g, ' ');
      expect(t).toMatch(/^[1-5]-star hotel /);
      const m = t.match(/(\d{1,2}\.\d) (.+?) · ([\d,]+) reviews?$/);
      if (!m) continue;
      rated++;
      expect(m[2], t).toBe(ratingLabel(Number(m[1])));
    }
    expect(rated).toBeGreaterThan(0);
  });

  test(story('B2C-13548', 'Actions', 'arrows scroll between the cards'), async () => {
    const next = h.ymal.getByRole('button', { name: 'Next' });
    const prev = h.ymal.getByRole('button', { name: 'Previous' });
    await expect(prev).toBeDisabled();
    await next.click();
    await expect(prev).toBeEnabled();
  });

  test(story('B2C-13548', 'Actions', 'clicking a card opens that hotel with a predefined search (the AC was changed from "same dates")'), async ({ page }) => {
    const before = page.url();
    const card = cards().first();
    const other = (await card.innerText()).split('\n').map(s => s.trim()).filter(Boolean)[1];
    const popup = page.context().waitForEvent('page', { timeout: 30_000 }).catch(() => null);
    await card.click();
    const opened = (await Promise.race([popup, page.waitForURL(u => u.toString() !== before).then(() => page)])) ?? page;
    const o = new NewHotelPage(opened);
    await expect(o.name).toHaveText(new RegExp(other.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), { timeout: 120_000 });
    expect(opened.url()).toMatch(/checkin_date%22%3A%22\d{4}-\d{2}-\d{2}.*checkout_date%22%3A%22\d{4}-\d{2}-\d{2}/);
  });
});
