import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { test, expect } from '../../fixtures';
import { tc, visit, knownBug, manual } from './tc';

/* Contact and Careers are VALIDATION-ONLY: no real request or application is ever submitted. */

function tmpFile(name: string, sizeBytes = 2_000) {
  const p = path.join(os.tmpdir(), `mq-qa-${name}`);
  fs.writeFileSync(p, Buffer.alloc(sizeBytes, 'a'));
  return p;
}

test.describe('Contact Us', () => {
  test.beforeEach(async ({ contactPage }) => { await contactPage.goto(); });

  test(tc(126), async ({ page, contactPage: c }) => {
    await c.submit.click();
    for (const e of ['Name is required.', 'Email is required.']) await expect(c.error(e)).toBeVisible();
    await expect(page).toHaveURL(/contact-us/);
  });

  test(tc(127), async ({ contactPage: c }) => {
    await c.email.fill('abc@');
    await c.submit.click();
    await expect(c.error('Invalid Email format.')).toBeVisible();
  });

  test(tc(128), async ({ page, contactPage: c }) => {
    await expect(c.topic).toBeDisabled();
    await c.inquiryType.click();
    await page.getByRole('option').first().click();
    await expect(c.topic).toBeEnabled();
  });

  test(tc(129), async ({ page }) => {
    const input = page.locator('input[type="file"]').first();
    await input.setInputFiles(tmpFile('attachment.pdf'));
    await expect(page.getByText('mq-qa-attachment.pdf')).toBeVisible();
  });

  test(tc(130), async () => { manual('Submitting creates a real support ticket; run only on a test environment'); });

  test(tc(131), async ({ page }) => {
    const main = page.getByRole('main').first();
    await expect(main.locator('a[href^="mailto:"]').first()).toBeVisible();
    await expect(main.locator('a[href^="tel:"], a[href*="wa.me"]').first()).toBeVisible();
  });
});

test.describe('Careers', () => {
  test.beforeEach(async ({ page }) => { await visit(page, '/en/careers'); });
  const submit = (page: import('@playwright/test').Page) =>
    page.getByRole('button', { name: /submit|apply|send/i }).last();

  test(tc(132), async ({ page }) => {
    await submit(page).click();
    await expect(page.getByText(/is required|required/i).first()).toBeVisible();
    await expect(page).toHaveURL(/careers/);
  });

  test(tc(133), async ({ page }) => {
    await page.locator('input[type="file"]').first().setInputFiles(tmpFile('cv.pdf'));
    await expect(page.getByText('mq-qa-cv.pdf')).toBeVisible();
  });

  test(tc(134), async ({ page }) => {
    await page.locator('input[type="file"]').first().setInputFiles(tmpFile('cv.exe'));
    await expect(page.getByRole('alert').filter({ hasText: 'not a supported format' })).toBeVisible();
    // 11MB file exceeds the 10MB limit
    await page.locator('input[type="file"]').first().setInputFiles(tmpFile('big.pdf', 11 * 1024 * 1024));
    await expect(page.getByRole('alert').filter({ hasText: /10(\.0)? ?MB|too large|exceed/i })).toBeVisible();
  });

  test(tc(135), async () => { manual('Submitting sends a real application to HR; run only on a test environment'); });
});

test.describe('Footer', () => {
  test.beforeEach(async ({ homePage }) => { await homePage.goto(); });

  test(tc(136), async ({ homePage: h }) => {
    await expect(h.footer.locator('a[href^="mailto:"]').first()).toBeVisible();
    await expect(h.footer.locator('a[href^="tel:"]').first()).toBeVisible();
  });

  test(tc(137), async ({ homePage: h }) => {
    knownBug('X (Twitter) link points to https://x.com/ instead of the MacQueen profile');
    const hrefs = await h.footer.locator('a[href^="http"]').evaluateAll(as => as.map(a => (a as HTMLAnchorElement).href));
    const social = hrefs.filter(u => /instagram|facebook|x\.com|twitter|linkedin|tiktok|snapchat|youtube/.test(u));
    expect(social.length).toBeGreaterThan(2);
    for (const u of social) expect(new URL(u).pathname.length, `${u} should point to a profile`).toBeGreaterThan(1);
  });

  test(tc(138), async ({ homePage: h }) => {
    knownBug('Footer items Destinations / Offers / Black / Blog / Help are plain text, not links');
    for (const name of ['Destinations', 'Offers', 'Blog', 'Help']) {
      await expect(h.footer.getByRole('link', { name, exact: true }), `${name} should be a link`).toBeVisible({ timeout: 3_000 });
    }
  });

  test(tc(139), async ({ page, homePage: h }) => {
    knownBug('Login page shows © 2025 while the rest of the site shows the current year');
    const year = String(new Date().getFullYear());
    await expect(h.footer).toContainText(`© ${year}`);
    await visit(page, '/en/login');
    await expect(page.getByText(/©\s*\d{4}/).first()).toContainText(year);
  });
});

test.describe('Static Pages', () => {
  test(tc(140), async ({ page }) => {
    for (const p of ['/en/about-us', '/en/terms', '/en/privacy']) {
      const res = await visit(page, p);
      expect(res?.status(), p).toBe(200);
      await expect(page.getByRole('heading', { level: 1 }), p).toBeVisible();
    }
  });
});

test.describe('Errors', () => {
  test(tc(141), async ({ page }) => {
    knownBug('Unknown URLs redirect to the home page with status 200 (soft 404)');
    const res = await visit(page, '/en/this-page-does-not-exist-qa');
    expect(res?.status()).toBe(404);
    await expect(page.getByText(/not found|404/i).first()).toBeVisible();
  });
});
