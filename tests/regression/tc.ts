import fs from 'node:fs';
import path from 'node:path';
import { test } from '../../fixtures';
import type { Page } from '@playwright/test';
import { waitForAppReady } from '../../fixtures/ready';

/** Test cases (single source of truth: jira/test_cases.py -> jira/test_cases.json). */
type Case = { id: string; area: string; title: string; summary: string; priority: string };
const cases: Case[] = JSON.parse(fs.readFileSync(path.join(__dirname, '../../jira/test_cases.json'), 'utf8'));
const byId = new Map(cases.map(c => [c.id, c]));

/** Test title for a test case number, e.g. tc(1) -> "TC-001 | Header | checks the header elements are displayed @regression". */
export function tc(n: number) {
  const id = `TC-${String(n).padStart(3, '0')}`;
  const c = byId.get(id);
  if (!c) throw new Error(`Unknown test case ${id}`);
  return `${id} | ${c.area} | ${c.title} @regression`;
}

/** Credentials and payment data come only from the local .env file (never committed). */
export const creds = {
  email: process.env.MQ_EMAIL ?? '',
  password: process.env.MQ_PASSWORD ?? '',
  card: process.env.MQ_CARD_NUMBER ?? '',
  cardExp: process.env.MQ_CARD_EXP ?? '',
  cardCvv: process.env.MQ_CARD_CVV ?? '',
};
export const hasLogin = () => !!(creds.email && creds.password);
export const hasCard = () => !!(creds.card && creds.cardExp && creds.cardCvv);

/** Report statuses are read from these annotation prefixes by reporters/tc-report.ts. */
export const needsLogin = () =>
  test.skip(!hasLogin(), 'NEEDS-TEST-DATA: set MQ_EMAIL and MQ_PASSWORD in .env to run this test');
export const needsCard = () =>
  test.skip(!hasLogin() || !hasCard(), 'NEEDS-TEST-DATA: set login and MQ_CARD_* values in .env to run this test');
export const manual = (why: string) => test.skip(true, `MANUAL: ${why}`);
export const blocked = (why: string) => test.skip(true, `BLOCKED: ${why}`);
export const knownBug = (why: string) => test.fail(true, `KNOWN-BUG: ${why}`);

/** Navigate and wait until the page has really loaded (see fixtures/ready.ts). */
export async function visit(page: Page, url: string) {
  const res = await page.goto(url, { waitUntil: 'domcontentloaded' });
  await waitForAppReady(page);
  return res;
}
