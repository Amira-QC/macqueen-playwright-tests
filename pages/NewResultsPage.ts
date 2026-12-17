import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

/** Filter sections in the order of B2C-13430 (desktop sidebar). */
export const FILTER_SECTIONS = [
  'Search by property name', 'Price', 'Popular filters', 'Guest rating', 'Star rating',
  'Property type', 'District', 'Amenities', 'Hotel chain',
] as const;

/** Guest rating options agreed in B2C-13683 (same scale as the hotel card labels). */
export const GUEST_RATING_OPTIONS = [
  'Exceptional (9.5–10)', 'Excellent (9.0–9.4)', 'Very good (8.0–8.9)', 'Good (7.0–7.9)', 'Fair (5.0–6.9)', 'Poor (below 5.0)',
];

/** Sort options in the B2C-13670 order. */
export const SORT_OPTIONS = ['Recommended', 'Top rating', 'Distance from center', 'Price: Low to High', 'Price: High to Low'];

/** Card label for a review score (decision in B2C-13534, 29 Nov). */
export function ratingLabel(score: number) {
  if (score >= 9.5) return 'Exceptional';
  if (score >= 9) return 'Excellent';
  if (score >= 8) return 'Very good';
  if (score >= 7) return 'Good';
  if (score >= 5) return 'Fair';
  return 'Poor';
}

/** Search results page in the new design (listing, filters, sort, map). */
export class NewResultsPage extends BasePage {
  readonly main: Locator;
  readonly searchBar: Locator;
  readonly filters: Locator;
  readonly title: Locator;
  readonly loadingTitle: Locator;
  readonly sortButton: Locator;
  readonly viewOnMap: Locator;
  readonly results: Locator;
  readonly cards: Locator;
  readonly availableCards: Locator;
  readonly soldOutCards: Locator;
  readonly chips: Locator;
  readonly clearAll: Locator;
  readonly resetAll: Locator;

  constructor(page: Page) {
    super(page);
    this.main = page.getByRole('main').first();
    this.searchBar = page.getByRole('search', { name: 'Your search' });
    this.filters = page.getByRole('complementary').filter({ has: page.getByRole('heading', { name: 'Filters', exact: true }) });
    this.title = this.main.getByRole('heading', { level: 2, name: /^[\d,]+ hotels? in / });
    this.loadingTitle = this.main.getByRole('heading', { level: 2, name: /^Searching hotels in / });
    this.sortButton = page.getByRole('button', { name: /^Sort by: / });
    this.viewOnMap = page.getByRole('button', { name: 'View on Map' });
    this.results = this.main.getByRole('list').filter({ has: page.getByRole('article') }).first();
    this.cards = this.results.getByRole('article');
    // on mobile the card has no View rooms button: available = not sold out
    this.availableCards = this.cards.filter({ hasNotText: 'All rooms are booked' });
    this.soldOutCards = this.cards.filter({ hasText: 'All rooms are booked' });
    this.chips = page.getByRole('list', { name: 'Applied filters' });
    this.clearAll = page.getByRole('button', { name: 'Clear all', exact: true });
    this.resetAll = this.filters.getByRole('button', { name: /^Reset all \(\d+\)$/ });
  }

  /** Opens a results URL and waits until the hotels arrived (they come over a socket, after the page is idle). */
  async openUrl(url: string) {
    await this.open(url);
    await this.waitForResults();
  }

  async waitForResults() {
    await expect(this.title, 'results should finish loading').toBeVisible({ timeout: 120_000 });
    await expect(this.cards.first()).toBeVisible();
  }

  section(name: (typeof FILTER_SECTIONS)[number]) {
    return this.filters.getByRole('region', { name, exact: true });
  }

  /** Number in the results title, e.g. 1000 for "1,000 hotels in Dubai". */
  async count() {
    return Number((await this.title.innerText()).match(/^([\d,]+)/)![1].replace(/,/g, ''));
  }

  /** Ticks a filter option and waits until the results were reloaded. */
  async toggle(section: (typeof FILTER_SECTIONS)[number], option: string) {
    const box = this.section(section).getByRole('checkbox', { name: option, exact: true });
    const checked = await box.isChecked();
    await box.click();
    await expect(box).toBeChecked({ checked: !checked });
    // the list reloads after each change: let the skeleton show up (if it does) before waiting for the results
    await this.page.getByRole('status', { name: 'Loading hotels' }).waitFor({ timeout: 3_000 }).catch(() => {});
    await this.waitForResults();
    await expect(this.page.getByRole('status', { name: 'Loading hotels' })).toHaveCount(0, { timeout: 60_000 });
  }

  /** Prices shown on a card, in order (struck "before" price first when there is a discount). */
  static async prices(card: Locator) {
    // a price line is the currency symbol (an icon-font glyph) and the amount, e.g. "\uE900 2,806.13"
    return (await card.innerText()).split('\n').filter(l => !/[A-Za-z]/.test(l)).map(l => l.replace(/[^\d.,]/g, ''))
      .filter(l => /^[\d,]+(\.\d+)?$/.test(l) && (l.includes(',') || Number(l) > 10))
      .map(l => Number(l.replace(/,/g, '')));
  }

  /** Final (bold) price of a card. */
  static async finalPrice(card: Locator) {
    const p = await NewResultsPage.prices(card);
    return p[p.length - 1];
  }

  /** Review score of a card, e.g. 8.8. */
  static async score(card: Locator) {
    const m = (await card.innerText()).match(/^\s*(\d{1,2}\.\d)\s*$/m);
    return m ? Number(m[1]) : NaN;
  }
}

/** True when the element is really on top at its centre (not covered by another element or clipped away). */
export async function isOnTop(target: Locator) {
  return target.evaluate(el => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    el.scrollIntoView({ block: 'center' });
    const b = el.getBoundingClientRect();
    const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    return !!hit && (el === hit || el.contains(hit));
  });
}

/** Dates N days from today, as the site writes them in the URL (yyyy-mm-dd). */
export function stayDates(fromToday = 30, nights = 2) {
  const d = new Date();
  d.setDate(d.getDate() + fromToday);
  const checkin = d.toISOString().slice(0, 10);
  d.setDate(d.getDate() + nights);
  return { checkin, checkout: d.toISOString().slice(0, 10) };
}

/** Hotel details URL that keeps the search: /en/AE/dubai/<hotel>?data={...checkin_date...}. */
export const DETAILS_URL = /\/en\/[A-Z]{2}\/[^/?]+\/[^/?]+\?data=/;
