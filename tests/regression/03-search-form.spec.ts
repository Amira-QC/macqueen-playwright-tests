import { test, expect } from '../../fixtures';
import { tc, manual } from './tc';
import type { Locator, Page } from '@playwright/test';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "February 2027" shown at the top of the first month in the calendar dialog. */
async function shownMonth(dialog: Locator) {
  const txt = await dialog.innerText();
  const m = txt.match(new RegExp(`(${MONTHS.join('|')}) (\\d{4})`));
  if (!m) throw new Error('No month label in calendar');
  return { month: m[1], year: Number(m[2]), label: m[0] };
}
const dayButton = (dialog: Locator, day: number, month: string, year: number) =>
  dialog.getByRole('button', { name: new RegExp(`, ${day} ${month} ${year}$`) });

async function openGuests(page: Page, who: Locator) {
  await who.click();
  const dialog = page.getByRole('dialog').last();
  await expect(dialog.getByRole('button', { name: 'Increase Adults' }).first()).toBeVisible();
  return dialog;
}

test.describe('Search Form', () => {
  test.beforeEach(async ({ homePage }) => { await homePage.goto(); });

  test(tc(34), async ({ page, homePage: h }) => {
    await h.searchButton.click();
    await expect(h.searchError).toHaveText('Type a direction to begin your search.');
    await expect(page).toHaveURL(/\/en\/?$/);
  });

  test(tc(35), async ({ page, homePage: h }) => {
    await h.whereInput.fill('Dubai');
    await h.searchButton.click();
    await expect(h.searchError).toBeVisible();
    await expect(page).toHaveURL(/\/en\/?$/);
  });

  test(tc(36), async ({ page, homePage: h }) => {
    await h.whereInput.fill('Dub');
    await expect(page.getByRole('button', { name: 'Dubai Dubai,United Arab Emirates' })).toBeVisible();
  });

  test(tc(37), async ({ page, homePage: h }) => {
    await h.whereInput.fill('qwertyxyz');
    await expect(page.getByText(/no (results|destinations|matches)|not found|couldn.t find/i).first(),
      'a "no results" message should be shown for an unknown destination').toBeVisible({ timeout: 10_000 });
  });

  test(tc(38), async ({ page, homePage: h }) => {
    await h.whereInput.fill('Swissotel Makkah');
    const suggestion = page.getByRole('button', { name: 'Swissotel Makkah Mecca', exact: true });
    await suggestion.click();
    if (/\/en\/?$/.test(page.url())) await h.clickAndWaitForURL(h.searchButton, /swissotel-makkah/);
    await expect(page).toHaveURL(/swissotel-makkah/);
    await expect(page.getByText('Swissotel Makkah').first()).toBeVisible();
  });

  test(tc(39), async ({ page, homePage: h }) => {
    await expect(h.whenButton).toContainText(/\d{1,2} \w{3} - \d{1,2} \w{3}/);
    await h.whenButton.click();
    await expect(page.getByRole('dialog').last().getByText(/^1 night \(/)).toBeVisible();
  });

  test(tc(40), async ({ page, homePage: h }) => {
    const today = new Date();
    const y = new Date(today); y.setDate(today.getDate() - 1);
    test.skip(y.getMonth() !== today.getMonth(), 'Yesterday is in the previous month; run on another day');
    await h.whenButton.click();
    const dialog = page.getByRole('dialog').last();
    const prev = dialog.getByRole('button', { name: 'Previous' });
    const target = dayButton(dialog, y.getDate(), MONTHS[y.getMonth()], y.getFullYear());
    for (let i = 0; i < 3 && !(await target.isVisible()); i++) {
      if (await prev.isDisabled()) break;
      await prev.click();
    }
    await expect(target, 'yesterday must not be selectable').toBeDisabled();
  });

  test(tc(41), async ({ page, homePage: h }) => {
    await h.whenButton.click();
    const dialog = page.getByRole('dialog').last();
    await dialog.getByRole('button', { name: 'Next' }).click();
    const { month, year } = await shownMonth(dialog);
    await dayButton(dialog, 10, month, year).click();
    await dayButton(dialog, 13, month, year).click();
    // after the check-out date the form moves on to the guests step
    await expect(h.whenButton).toContainText(`10 ${month.slice(0, 3)} - 13 ${month.slice(0, 3)}`);
  });

  test(tc(42), async ({ page, homePage: h }) => {
    await h.whenButton.click();
    const dialog = page.getByRole('dialog').last();
    const start = await shownMonth(dialog);
    await dialog.getByRole('button', { name: 'Next' }).click();
    const next = await shownMonth(dialog);
    expect((MONTHS.indexOf(next.month) - MONTHS.indexOf(start.month) + 12) % 12).toBe(1);
    await dialog.getByRole('button', { name: 'Previous' }).click();
    expect((await shownMonth(dialog)).label).toBe(start.label);
  });

  test(tc(43), async () => {
    manual('Maximum stay length is not specified; confirm the business rule, then automate');
  });

  test(tc(44), async ({ page, homePage: h }) => {
    const d = await openGuests(page, h.whoButton);
    await d.getByRole('button', { name: 'Increase Adults' }).click();
    await expect(h.whoButton).toContainText('3 adults');
    await d.getByRole('button', { name: 'Decrease Adults' }).click();
    await d.getByRole('button', { name: 'Decrease Adults' }).click();
    await expect(h.whoButton).toContainText(/1 adult\b/);
    await expect(d.getByRole('button', { name: 'Decrease Adults' })).toBeDisabled();
  });

  test(tc(45), async ({ page, homePage: h }) => {
    const d = await openGuests(page, h.whoButton);
    await d.getByRole('button', { name: 'Increase Children' }).click();
    const age = d.getByRole('combobox', { name: 'Child 1' });
    await expect(age).toBeVisible();
    await expect(h.whoButton).toContainText('1 child');
    const isSelect = await age.evaluate(el => el.tagName === 'SELECT');
    if (isSelect) await age.selectOption({ index: 5 });
    else { await age.click(); await page.getByRole('option').nth(5).click(); }
    await expect(age).not.toHaveText(/Select age/);
  });

  test(tc(46), async ({ page, homePage: h }) => {
    const d = await openGuests(page, h.whoButton);
    await d.getByRole('button', { name: 'Add Room' }).click();
    await expect(d.getByText('Room 2')).toBeVisible();
    await expect(h.whoButton).toContainText('2 rooms');
    await d.getByRole('button', { name: 'Remove room 2' }).click();
    await expect(d.getByText('Room 2')).toBeHidden();
    await expect(h.whoButton).toContainText('1 room');
  });

  test(tc(47), async ({ page, homePage: h }) => {
    const d = await openGuests(page, h.whoButton);
    const inc = d.getByRole('button', { name: 'Increase Adults' }).first();
    for (let i = 0; i < 15 && await inc.isEnabled(); i++) await inc.click();
    await expect(inc, 'adults has a maximum').toBeDisabled();
    const adults = Number((await h.whoButton.innerText()).match(/(\d+) adults/)?.[1]);
    expect(adults).toBeGreaterThan(1);
  });

  test(tc(48), async ({ page, homePage: h, resultsPage: r }) => {
    await h.chooseDestination('Dubai', 'Dubai Dubai,United Arab Emirates');
    const d = await openGuests(page, h.whoButton);
    await d.getByRole('button', { name: 'Increase Adults' }).click();
    await page.keyboard.press('Escape');
    await h.clickAndWaitForURL(h.searchButton, /\/dubai-hotels\?data=/);
    await r.waitForPageShell();
    await expect(r.whereInput).toHaveValue('Dubai');
    await expect(r.searchBar.getByRole('button', { name: /guests/ })).toContainText('3 guests');
    expect(decodeURIComponent(page.url())).toContain('"adults":3');
  });
});
