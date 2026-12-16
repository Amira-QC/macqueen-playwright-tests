import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

export class ContactPage extends BasePage {
  readonly name: Locator;
  readonly email: Locator;
  readonly phone: Locator;
  readonly inquiryType: Locator;
  readonly topic: Locator;
  readonly message: Locator;
  readonly submit: Locator;

  constructor(page: Page) {
    super(page);
    this.name = page.getByRole('textbox', { name: 'Name' });
    this.email = page.getByRole('textbox', { name: 'Email' });
    this.phone = page.getByRole('textbox', { name: 'Phone Number' });
    this.inquiryType = page.getByRole('combobox', { name: 'Inquiry Type' });
    this.topic = page.getByRole('combobox', { name: 'Topic' });
    this.message = page.getByRole('textbox', { name: 'Message' });
    this.submit = page.getByRole('button', { name: 'Submit Your Request' });
  }

  async goto() { await this.open('/en/contact-us'); }

  error(text: string) { return this.page.getByText(text, { exact: true }); }
}
