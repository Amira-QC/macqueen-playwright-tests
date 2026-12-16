import { test, expect, isoDate } from '../fixtures';
import { SearchResultsPage } from '../pages/SearchResultsPage';

test.describe('Hotel search', () => {
  test('search without picking a destination shows validation @smoke', async ({ homePage }) => {
    await homePage.goto();
    await homePage.searchButton.click();
    await expect(homePage.searchError).toHaveText('Type a direction to begin your search.');
    await expect(homePage.whereInput).toHaveAttribute('aria-invalid', 'true');
  });

  test('typing a city shows matching suggestions', async ({ page, homePage }) => {
    await homePage.goto();
    await homePage.whereInput.fill('Dubai');
    await expect(page.getByRole('button', { name: 'Dubai Dubai,United Arab Emirates' })).toBeVisible();
  });

  test('guests picker increases and decreases adults', async ({ homePage }) => {
    await homePage.goto();
    const dialog = await homePage.openGuests();
    await expect(dialog.getByRole('button', { name: 'Decrease Children' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Increase Adults' }).click();
    await expect(homePage.whoButton).toContainText('3 adults');
    await dialog.getByRole('button', { name: 'Decrease Adults' }).click();
    await expect(homePage.whoButton).toContainText('2 adults');
  });

  test('calendar opens and shows selected nights', async ({ homePage }) => {
    await homePage.goto();
    const dialog = await homePage.openCalendar();
    await expect(dialog.getByText(/\d+ nights? \(/)).toBeVisible();
    await expect(dialog.getByRole('grid').first()).toBeVisible();
    await expect(dialog.getByRole('button', { pressed: true }).first()).toBeVisible();
  });

  test('searching Dubai opens the results page @smoke', async ({ page, homePage, resultsPage }) => {
    await homePage.goto();
    await homePage.chooseDestination('Dubai', 'Dubai Dubai,United Arab Emirates');
    await homePage.clickAndWaitForURL(homePage.searchButton, /\/en\/hotels\/united-arab-emirates-hotels\/dubai-hotels\?data=/);
    await resultsPage.waitForPageShell();
    await expect(resultsPage.whereInput).toHaveValue('Dubai');
    await expect(resultsPage.filters).toBeVisible();
  });

  test('results finish loading and show hotels', async ({ page, resultsPage }) => {
    test.fail(true, 'KNOWN BUG: Dubai results stay on "Searching hotels..." for 60s+');
    await resultsPage.open(SearchResultsPage.cityUrl({ checkin: isoDate(30), checkout: isoDate(31) }));
    await expect(resultsPage.loading, 'hotels should load within 60s').toBeHidden({ timeout: 60_000 });
    await expect(resultsPage.sortButton).toBeEnabled();
    await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).not.toContainText('Searching');
  });

  test('price display toggles between total and per night', async ({ resultsPage }) => {
    await resultsPage.open(SearchResultsPage.cityUrl({ checkin: isoDate(30), checkout: isoDate(32) }));
    await resultsPage.waitForPageShell();
    await expect(resultsPage.priceTotalRadio).toBeChecked();
    await resultsPage.pricePerNightRadio.click();
    await expect(resultsPage.pricePerNightRadio).toBeChecked();
  });
});
