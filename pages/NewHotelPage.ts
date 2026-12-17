import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { SearchResultsPage } from './SearchResultsPage';
import { NewResultsPage, stayDates, DETAILS_URL } from './NewResultsPage';

/** Section tabs in the B2C-13396 order. */
export const SECTION_TABS = ['Overview', 'Rooms', 'Location', 'Reviews', 'Amenities', 'About the property', 'Policies'] as const;
/** Review categories agreed in B2C-13546 (Hazem, 13 Dec: follow the AC, not the 9 in Figma). */
export const REVIEW_CATEGORIES = ['Comfort', 'Service', 'Amenities', 'Condition', 'Cleanliness'];
/** Review sort options agreed in B2C-13546 (Hazem, 13 Dec). "Most relevant" is bug B2C-13852. */
export const REVIEW_SORT = ['Most recent', 'Highest guest rating', 'Lowest guest rating'];
export const GUEST_SCORE = ['Any', 'Exceptional 9+', 'Very good 8+', 'Good 7+', 'Pleasant 6+'];

/** First number in a text, e.g. "SAR 1,209.06" -> 1209.06. */
export const num = (s: string) => Number((s.match(/\d[\d,]*(\.\d+)?/) ?? ['NaN'])[0].replace(/,/g, ''));

// One hotel with rooms per worker: found once through the Dubai results, then opened by URL.
let hotelUrl: string | undefined;

/** Hotel details page in the new design. */
export class NewHotelPage extends BasePage {
  readonly main: Locator;
  readonly saveButton: Locator;
  readonly shareButton: Locator;
  readonly stars: Locator;
  readonly name: Locator;
  readonly address: Locator;
  readonly thumbs: Locator;
  readonly morePhotos: Locator;
  readonly chooseRoom: Locator;
  readonly tabsNav: Locator;
  readonly overview: Locator;
  readonly rooms: Locator;
  readonly roomCards: Locator;
  readonly rates: Locator;
  readonly datesButton: Locator;
  readonly guestsButton: Locator;
  readonly editButton: Locator;
  readonly location: Locator;
  readonly reviews: Locator;
  readonly amenities: Locator;
  readonly about: Locator;
  readonly policies: Locator;
  readonly ymal: Locator;
  readonly dialog: Locator;

  constructor(page: Page) {
    super(page);
    this.main = page.getByRole('main').first();
    this.saveButton = this.main.getByRole('button', { name: 'Save', exact: true }).first();
    this.shareButton = this.main.getByRole('button', { name: 'Share', exact: true }).first();
    this.stars = this.main.getByText(/^\d-star hotel$/).first();
    this.name = this.main.getByRole('heading', { level: 1 });
    this.address = this.name.locator('xpath=following::p[1]');
    this.thumbs = this.main.getByRole('button', { name: /^Photo \d+$/ });
    this.morePhotos = this.main.getByRole('button', { name: /^\d+ more photos?$/ });
    this.chooseRoom = this.main.getByRole('button', { name: 'Choose room', exact: true });
    this.tabsNav = page.getByRole('navigation', { name: 'Hotel sections' });
    this.overview = page.getByRole('region', { name: 'Overview' });
    this.rooms = this.main.getByRole('main').filter({ has: page.getByRole('heading', { name: 'Choose your room' }) });
    this.roomCards = this.rooms.getByRole('region');
    this.rates = this.rooms.getByRole('article');
    this.datesButton = this.rooms.getByRole('button', { name: /^Dates / });
    this.guestsButton = this.rooms.getByRole('button', { name: /^Guests / });
    this.editButton = this.rooms.getByRole('button', { name: 'Edit', exact: true });
    this.location = page.getByRole('region', { name: 'Location', exact: true });
    this.reviews = page.getByRole('region', { name: 'Guest reviews', exact: true });
    this.amenities = page.getByRole('region', { name: 'Amenities', exact: true });
    this.about = page.getByRole('region', { name: 'About the property', exact: true });
    this.policies = page.getByRole('region', { name: 'House rules & policies', exact: true });
    this.ymal = page.getByRole('region', { name: 'You might also like' }).first();
    this.dialog = page.getByRole('dialog').filter({ visible: true }).last();
  }

  tab(name: string) {
    return this.tabsNav.getByRole('link', { name: new RegExp(`^${name}( \\(\\d+\\))?$`) });
  }

  /** Waits until the rooms (or the "No rooms available" state) are shown. */
  async waitForRooms() {
    await expect(this.name).toBeVisible({ timeout: 120_000 });
    await expect(this.rates.first().or(this.rooms.getByRole('heading', { name: /^No rooms available/ })))
      .toBeVisible({ timeout: 120_000 });
  }

  /** Opens a Dubai hotel that has rooms for the default stay (30 days ahead, 2 nights, 2 adults). */
  async openHotelWithRooms() {
    if (!hotelUrl) {
      const r = new NewResultsPage(this.page);
      await r.openUrl(SearchResultsPage.cityUrl(stayDates(30, 2)));
      for (let i = 0; i < 8 && !hotelUrl; i++) {
        const href = await r.availableCards.nth(i).getByRole('link').first().getAttribute('href').catch(() => null);
        let url: string;
        if (href && DETAILS_URL.test(new URL(href, this.page.url()).toString())) {
          url = new URL(href, this.page.url()).toString();
        } else {
          const popup = this.page.context().waitForEvent('page', { timeout: 30_000 }).catch(() => null);
          await r.availableCards.nth(i).getByRole('heading', { level: 3 }).click();
          const opened = await Promise.race([popup, this.page.waitForURL(DETAILS_URL).then(() => this.page)]);
          const p = opened ?? this.page;
          await p.waitForURL(DETAILS_URL);
          url = p.url();
          if (p !== this.page) await p.close(); else await this.page.goBack();
        }
        await this.page.goto(url);
        await this.waitForRooms();
        if (await this.rates.count()) hotelUrl = url;
        else await r.openUrl(SearchResultsPage.cityUrl(stayDates(30, 2)));
      }
      if (!hotelUrl) throw new Error('No Dubai hotel with rooms in the first 8 results');
      return;
    }
    await this.page.goto(hotelUrl);
    await this.waitForRooms();
  }

  /** Opens the gallery from the "+X more photos" counter. */
  async openGallery() {
    await this.morePhotos.click();
    await expect(this.dialog.getByRole('group', { name: 'Photo categories' })).toBeVisible();
    return this.dialog;
  }

  /** Total photos in the open gallery header ("92 photos"). */
  async galleryCount() {
    // The count first includes duplicates and settles after ~2 s (e.g. 95 -> 92), so wait until it is stable.
    const read = async () => num(await this.dialog.getByText(/^\d+ photos?$/).first().innerText());
    let last = -1;
    for (let i = 0; i < 10; i++) {
      const n = await read();
      if (n === last) return n;
      last = n;
      await this.page.waitForTimeout(1500);
    }
    return last;
  }

  /** Is the element's top inside the viewport (and below a sticky header)? */
  async inView(l: Locator) {
    return l.evaluate(el => { const r = el.getBoundingClientRect(); return r.top >= -5 && r.top < innerHeight - 60; });
  }

  /** The active section tab has the brand underline. */
  async activeTab() {
    for (const l of await this.tabsNav.getByRole('link').all()) {
      if (/border-ds-brand/.test((await l.getAttribute('class')) ?? '')) return (await l.innerText()).trim();
    }
    return '';
  }
}
