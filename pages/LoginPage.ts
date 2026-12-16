import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

export class LoginPage extends BasePage {
  readonly heading: Locator;
  readonly mobileTab: Locator;
  readonly emailTab: Locator;
  readonly phoneInput: Locator;
  readonly continueButton: Locator;
  readonly appleButton: Locator;
  readonly facebookButton: Locator;
  readonly gmailButton: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole('heading', { name: 'Access to your account' });
    this.mobileTab = page.getByRole('button', { name: 'Mobile Number' });
    this.emailTab = page.getByRole('button', { name: 'E-mail' });
    this.phoneInput = page.getByRole('textbox', { name: 'Phone number' });
    this.continueButton = page.getByRole('button', { name: 'Continue' });
    this.appleButton = page.getByRole('button', { name: 'Connect with Apple' });
    this.facebookButton = page.getByRole('button', { name: /Connect with Facebook/ });
    this.gmailButton = page.getByRole('button', { name: /Connect with Gmail/ });
  }

  async goto() { await this.open('/en/login'); }
}
