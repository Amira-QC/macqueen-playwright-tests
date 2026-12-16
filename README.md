# MacQueen (v5.macqueen.co) — Playwright E2E tests

## Setup
```bash
npm install
npx playwright install chromium
```

## Run
```bash
npm test                 # all tests (desktop Chrome + mobile Pixel 7 for @mobile tests)
npx playwright test --grep @smoke
npm run test:headed      # watch the browser
npm run report           # open the HTML report
BASE_URL=https://other-env.macqueen.co npm test
```

## Structure
```
pages/       Page Objects (BasePage = header/footer/popups, HomePage, SearchResultsPage, ContactPage, LoginPage)
fixtures/    test fixtures (page objects + popup suppression via localStorage)
tests/       specs: home, search, navigation, preferences (lang/currency/theme), contact, login, mobile
```

## Notes
- Marketing popups (notifications + "Share the Joy") are suppressed by presetting
  `push_primer_dismissed` / `referral_entry_modal_seen` in localStorage; `BasePage` also
  registers locator handlers as a fallback.
- Contact and login tests only check validation/UI — they never submit real requests or OTPs.
- Tests marked `test.fail(...)` document **known bugs**. They pass while the bug exists and
  turn red once it's fixed — then remove the `test.fail` line.

## Known bugs found
| Test | Bug |
|---|---|
| preferences › dark theme | Clicking "Dark" keeps "Light" selected; color-scheme stays light |
| search › results finish loading | Dubai results stay on "Searching hotels…" for 60s+ |
| navigation › unknown page | Unknown URLs redirect to home with HTTP 200 (soft 404, SEO) |
| navigation › social links | Twitter/X link is a placeholder `https://x.com/` |
| login › copyright year | Login page says © 2025, main footer says © 2026 |
