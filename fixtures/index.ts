import { test as base } from '@playwright/test';
import { HomePage } from '../pages/HomePage';
import { SearchResultsPage } from '../pages/SearchResultsPage';
import { ContactPage } from '../pages/ContactPage';
import { LoginPage } from '../pages/LoginPage';

type Pages = {
  homePage: HomePage;
  resultsPage: SearchResultsPage;
  contactPage: ContactPage;
  loginPage: LoginPage;
};

export const test = base.extend<Pages>({
  // Pre-mark the marketing popups as seen so they never cover the UI under test.
  context: async ({ context }, use) => {
    await context.addInitScript(() => {
      // init scripts also run in sandboxed iframes, where localStorage throws
      if (window !== window.top) return;
      try {
        localStorage.setItem('push_primer_dismissed', 'true');
        localStorage.setItem('referral_entry_modal_seen', 'true');
      } catch { /* storage unavailable: BasePage's popup handlers still cover it */ }
    });
    await use(context);
  },
  homePage: async ({ page }, use) => { await use(new HomePage(page)); },
  resultsPage: async ({ page }, use) => { await use(new SearchResultsPage(page)); },
  contactPage: async ({ page }, use) => { await use(new ContactPage(page)); },
  loginPage: async ({ page }, use) => { await use(new LoginPage(page)); },
});

export { expect } from '@playwright/test';

/** yyyy-mm-dd, N days from today. */
export const isoDate = (daysAhead: number) => {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
};
