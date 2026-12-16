import { Page, Locator, expect } from '@playwright/test';

/** Shared header/footer + auto-dismissal of the marketing popups that appear at random times. */
export class BasePage {
  readonly page: Page;
  readonly header: Locator;
  readonly footer: Locator;
  readonly logo: Locator;
  readonly offersLink: Locator;
  readonly loyaltyLink: Locator;
  readonly myBookingButton: Locator;
  readonly signInButton: Locator;
  readonly currencyButton: Locator;
  readonly langEn: Locator;
  readonly langAr: Locator;
  readonly themeLight: Locator;
  readonly themeDark: Locator;

  constructor(page: Page) {
    this.page = page;
    this.header = page.getByRole('banner');
    this.footer = page.getByRole('contentinfo');
    this.logo = this.header.getByRole('link', { name: 'MacQueen' });
    const nav = this.header.getByRole('navigation', { name: 'Main' });
    this.offersLink = nav.getByRole('link', { name: 'Offers' });
    this.loyaltyLink = nav.getByRole('link', { name: 'Loyalty' });
    this.myBookingButton = nav.getByRole('button', { name: 'My booking' });
    this.signInButton = this.header.getByRole('button', { name: 'Sign in' });
    this.currencyButton = this.header.locator('button[aria-haspopup="menu"]').first();
    // radiogroup label is translated ("Language" / "اللغة"), the EN/AR labels are not
    this.langEn = this.header.getByRole('radio', { name: 'EN', exact: true });
    this.langAr = this.header.getByRole('radio', { name: 'AR', exact: true });
    const theme = this.header.getByRole('radiogroup', { name: 'Theme' });
    this.themeLight = theme.getByRole('radio', { name: 'Light' });
    this.themeDark = theme.getByRole('radio', { name: 'Dark' });
  }

  /** Popups ("Enable notifications?", "Share the Joy & Earn") can pop over any action — close them automatically. */
  async registerPopupHandlers() {
    await this.page.addLocatorHandler(
      this.page.getByRole('heading', { name: /Enable notifications/ }),
      async () => { await this.page.getByRole('button', { name: 'Later', exact: true }).click(); },
      { noWaitAfter: true },
    );
    await this.page.addLocatorHandler(
      this.page.getByText('Share the Joy & Earn 100 SAR'),
      async () => { await this.page.getByRole('button', { name: 'Maybe later' }).click(); },
      { noWaitAfter: true },
    );
  }

  async open(path: string) {
    await this.registerPopupHandlers();
    // 'load' can hang on slow third-party scripts; the app itself is ready after DOMContentLoaded + hydration
    await this.page.goto(path, { waitUntil: 'domcontentloaded' });
    // wait for hydration ('load'), but don't fail if a slow third-party script delays it
    await this.page.waitForLoadState('load', { timeout: 30_000 }).catch(() => {});
  }

  /**
   * Next.js paints the page before its buttons are hydrated, so an early click can be lost.
   * Click, check the URL changed, and click again if it didn't.
   */
  async clickAndWaitForURL(target: Locator, url: RegExp) {
    await expect(async () => {
      // short click timeout: if the click already started navigation the old element detaches,
      // and we only need to check the URL
      if (!url.test(this.page.url())) await target.click({ timeout: 5_000 }).catch(() => {});
      await expect(this.page).toHaveURL(url, { timeout: 5_000 });
    }, `clicking should navigate to ${url}`).toPass({ timeout: 45_000 });
  }

  /** Same idea as clickAndWaitForURL for in-page effects: click, run the check, re-click if the first click was lost. */
  async clickAndAssert(target: Locator, check: () => Promise<void>) {
    let clicked = false;
    await expect(async () => {
      if (clicked) { try { await check(); return; } catch { /* re-click below */ } }
      await target.click({ timeout: 5_000 });
      clicked = true;
      await check();
    }).toPass({ timeout: 30_000 });
  }

  async switchCurrency(code: string) {
    await this.currencyButton.click();
    await this.page.getByRole('menuitem', { name: new RegExp(`${code}$`) }).click();
  }
}
