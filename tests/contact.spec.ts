import { test, expect } from '../fixtures';

// Validation-only: we never submit a complete form, so no real requests reach support.
test.describe('Contact us form validation', () => {
  test.beforeEach(async ({ contactPage }) => { await contactPage.goto(); });

  test('empty submit shows all required errors @smoke', async ({ contactPage }) => {
    await contactPage.submit.click();
    for (const msg of ['Name is required.', 'Email is required.', 'Phone Number is required.',
      'Inquiry Type is required.', 'Topic is required.', 'Message is required.']) {
      await expect(contactPage.error(msg)).toBeVisible();
    }
  });

  test('invalid email format is rejected', async ({ contactPage }) => {
    await contactPage.email.fill('bad-email');
    await contactPage.submit.click();
    await expect(contactPage.error('Invalid Email format.')).toBeVisible();
  });

  test('valid email clears email error', async ({ contactPage }) => {
    await contactPage.submit.click();
    await contactPage.email.fill('qa.tester@example.com');
    await contactPage.submit.click();
    await expect(contactPage.error('Email is required.')).toBeHidden();
    await expect(contactPage.error('Invalid Email format.')).toBeHidden();
  });

  test('Topic is disabled until Inquiry Type is chosen', async ({ contactPage }) => {
    await expect(contactPage.topic).toBeDisabled();
  });
});
