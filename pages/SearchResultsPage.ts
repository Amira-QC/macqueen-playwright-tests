import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export class SearchResultsPage extends BasePage {
  readonly searchBar: Locator;
  readonly whereInput: Locator;
  readonly filters: Locator;
  readonly propertyNameSearch: Locator;
  readonly priceTotalRadio: Locator;
  readonly pricePerNightRadio: Locator;
  readonly loading: Locator;
  readonly resultsHeading: Locator;
  readonly sortButton: Locator;

  constructor(page: Page) {
    super(page);
    this.searchBar = page.getByRole('search', { name: 'Your search' });
    this.whereInput = this.searchBar.getByRole('textbox', { name: 'Where' });
    this.filters = page.getByRole('complementary').filter({ has: page.getByRole('heading', { name: 'Filters' }) });
    this.propertyNameSearch = page.getByRole('searchbox', { name: 'Search by property name' });
    this.priceTotalRadio = page.getByRole('radio', { name: 'Total for stay' });
    this.pricePerNightRadio = page.getByRole('radio', { name: 'Per night' });
    this.loading = page.getByRole('status', { name: 'Loading hotels' });
    this.resultsHeading = page.getByRole('main').getByRole('heading', { level: 2 }).filter({ hasText: /hotels? in/i });
    this.sortButton = page.getByRole('button', { name: /^Sort by/ });
  }

  /** The page first paints a grey skeleton; the search bar can take a while to replace it on a slow server. */
  async waitForPageShell() {
    await expect(this.searchBar, 'results page should replace its loading skeleton').toBeVisible({ timeout: 45_000 });
  }

  /** Direct URL for a city search (same shape the site itself builds). */
  static cityUrl(opts: { checkin: string; checkout: string; adults?: number }) {
    const data = {
      indexName: 'Dubai,United Arab Emirates', destinationId: 212101, lat: '25.27062988', lon: '55.30036926',
      rooms: [{ id: 0, adults: opts.adults ?? 2, children: [] }], guests: `${opts.adults ?? 2} adults - 1 room`,
      name: 'Dubai', checkin_date: opts.checkin, checkout_date: opts.checkout, type: 'city', countryCode: 'AE',
      typeName: 'City', cityIndexName: 'Dubai,United Arab Emirates', countryName: 'United Arab Emirates', radius: '70km',
    };
    return `/en/hotels/united-arab-emirates-hotels/dubai-hotels?data=${encodeURIComponent(JSON.stringify(data))}`;
  }
}
