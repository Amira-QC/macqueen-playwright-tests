import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

/** Home page in the new design (UI Redesign epics). Sections are ARIA regions named after their headings. */
export class NewHomePage extends BasePage {
  readonly search: Locator;
  readonly featured: Locator;
  readonly latestOffers: Locator;
  readonly popularSaudi: Locator;
  readonly trending: Locator;
  readonly stays: Locator;
  readonly worldwide: Locator;
  readonly whyBook: Locator;
  readonly appBanner: Locator;
  readonly findByDestination: Locator;
  readonly continueExploring: Locator;
  readonly recentlyVisited: Locator;

  constructor(page: Page) {
    super(page);
    const region = (name: string) => page.getByRole('region', { name, exact: true }).first();
    this.search = page.getByRole('search');
    this.featured = region('Featured hotels');
    this.latestOffers = region('Our latest offers');
    this.popularSaudi = region('Popular hotels in Saudi Arabia');
    this.trending = region('Trending destinations');
    this.stays = region('Stays for every kind of trip');
    this.worldwide = region('Popular hotels worldwide');
    this.whyBook = region('Why book with MacQueen');
    this.appBanner = region('Your trip, always in your pocket');
    this.findByDestination = region('Find hotels by destination');
    // these two are not always ARIA regions: find the closest container of their heading
    const byHeading = (name: string) =>
      page.locator('section, [role="region"], div').filter({ has: page.getByRole('heading', { name, exact: true }) }).last();
    this.continueExploring = byHeading('Continue exploring');
    this.recentlyVisited = byHeading('You recently visited');
  }

  async goto(lang: 'en' | 'ar' = 'en') {
    await this.open(`/${lang}`);
    await expect(this.page.getByRole('heading', { level: 1 })).toBeVisible();
  }

  /** The tab buttons of a section (city/category/region/country tabs), i.e. buttons that have aria-pressed. */
  tabs(section: Locator) {
    // some sections also render a hidden (mobile) copy of the tabs
    return section.locator('button[aria-pressed]').filter({ visible: true });
  }

  /** Card buttons inside a section's inner carousel region. */
  cards(section: Locator) {
    return section.getByRole('region').getByRole('button').filter({ visible: true });
  }
}

/** Hotel card label, e.g. "Swissotel Makkah 5-star hotel 9.2 Excellent - 1,189 reviews" (country tag optional in front). */
export const HOTEL_CARD = /^(?<prefix>.*?)\s*(?<stars>[1-5])-star hotel (?<score>\d+(\.\d)?) (?<label>[A-Za-z ]+) - (?<reviews>[\d,]+) reviews?$/;
/** Destination card label, e.g. "975+ hotels Cairo Egypt". */
export const DESTINATION_CARD = /^\d[\d,]*\+? hotels? \S.*$/;
/** Hotel details URL with a predefined search, e.g. /en/SA/mecca/swissotel-makkah?data={...checkin_date...}. */
export const HOTEL_DETAILS_URL = /\/en\/[A-Z]{2}\/[^/?]+\/[^/?]+\?data=.*checkin_date.*checkout_date/;
/** Hotel listing URL with a predefined search, e.g. /en/hotels/united-arab-emirates-hotels/dubai-hotels?data={...}. */
export const LISTING_URL = /\/en\/hotels\/[^?]+\?data=.*checkin_date.*checkout_date/;
