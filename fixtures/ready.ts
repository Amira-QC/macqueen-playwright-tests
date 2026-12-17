import type { Page, Request } from '@playwright/test';

/**
 * "Page is ready" = the site's own requests (v5.macqueen.co pages, v5php.macqueen.co API) have finished.
 *
 * Why not just waitForLoadState('load')? Third-party trackers (ads, analytics, chat) can hold
 * 'load' back for a long time, so the old code waited for 'load' and silently ignored the timeout,
 * and tests went on with a half-loaded page. Here 'load' stays a soft wait, but the first-party
 * requests are a hard wait: if they don't finish, the test fails with the URLs still loading.
 */
const FIRST_PARTY = /^https?:\/\/([^/]+\.)?macqueen\.co(\/|$)/;
const inflight = new WeakMap<Page, Set<Request>>();

/** Start counting the site's in-flight requests on this page (called by the `page` fixture). */
export function trackAppRequests(page: Page) {
  const pending = new Set<Request>();
  inflight.set(page, pending);
  page.on('request', r => {
    if (FIRST_PARTY.test(r.url()) && !['websocket', 'eventsource'].includes(r.resourceType())) pending.add(r);
  });
  const done = (r: Request) => { pending.delete(r); };
  page.on('requestfinished', done);
  page.on('requestfailed', done);
}

/** Wait until the page has loaded and the site's own requests have been quiet for `quietMs`. */
export async function waitForAppReady(page: Page, { timeout = 30_000, quietMs = 500 } = {}) {
  await page.waitForLoadState('domcontentloaded', { timeout });
  // soft: third-party scripts can delay 'load'; the first-party check below is the real gate
  await page.waitForLoadState('load', { timeout: 15_000 }).catch(() => {});
  const pending = inflight.get(page);
  if (!pending) return;
  const deadline = Date.now() + timeout;
  let quietSince = 0;
  for (;;) {
    if (pending.size === 0) {
      quietSince ||= Date.now();
      if (Date.now() - quietSince >= quietMs) return;
    } else {
      quietSince = 0;
    }
    if (Date.now() > deadline) {
      const urls = [...pending].slice(0, 5).map(r => r.url().split('?')[0]).join(', ');
      throw new Error(`Page did not finish loading within ${timeout / 1000}s; still waiting for: ${urls}`);
    }
    await page.waitForTimeout(100);
  }
}
