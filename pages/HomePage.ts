import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export class HomePage extends BasePage {
  readonly heroHeading: Locator;
  readonly searchForm: Locator;
  readonly whereInput: Locator;
  readonly whenButton: Locator;
  readonly whoButton: Locator;
  readonly searchButton: Locator;
  readonly searchError: Locator;
  readonly featuredHotels: Locator;
  readonly latestOffers: Locator;
  readonly popularSaudi: Locator;
  readonly whyBook: Locator;

  constructor(page: Page) {
    super(page);
    this.heroHeading = page.getByRole('heading', { level: 1 });
    this.searchForm = page.getByRole('search');
    this.whereInput = this.searchForm.getByRole('textbox', { name: /Where/ });
    this.whenButton = this.searchForm.getByRole('button', { name: /^When/ });
    this.whoButton = this.searchForm.getByRole('button', { name: /^Who/ });
    this.searchButton = this.searchForm.getByRole('button', { name: 'Search', exact: true });
    this.searchError = this.searchForm.getByRole('alert');
    this.featuredHotels = page.getByRole('region', { name: 'Featured hotels' });
    this.latestOffers = page.getByRole('region', { name: 'Our latest offers' });
    this.popularSaudi = page.getByRole('region', { name: 'Popular hotels in Saudi Arabia' }).first();
    this.whyBook = page.getByRole('region', { name: 'Why book with MacQueen' });
  }

  async goto() {
    await this.open('/en');
    await expect(this.heroHeading).toBeVisible();
  }

  /** Types a destination and picks the matching suggestion, e.g. ("Dubai", "Dubai Dubai,United Arab Emirates"). */
  async chooseDestination(query: string, suggestion: string | RegExp) {
    await this.whereInput.fill(query);
    await this.page.getByRole('button', { name: suggestion }).first().click();
  }

  async openGuests() {
    await this.whoButton.click();
    return this.page.getByRole('dialog');
  }

  async openCalendar() {
    await this.whenButton.click();
    return this.page.getByRole('dialog');
  }
}
