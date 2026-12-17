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

## Regression suite (141 test cases)

`tests/regression/` automates the website test cases TC-001 … TC-141. Every test title starts with its ID,
e.g. `TC-034 | Search Form | searches without selecting a destination`.

```bash
npm run regression          # all test cases, desktop Chromium + mobile tagged ones
```

After a run, open **`reports/regression-report.html`** (also `reports/regression-report.csv` for Excel):
one row per test case with its status:

| Status | Meaning |
|---|---|
| Passed | automated check passed |
| Failed | check failed — see the note / Playwright HTML report |
| Known bug | fails because of a site bug already reported; flips to *Failed* ("bug seems fixed") when the bug is fixed |
| Blocked | a precondition on the site is broken (results never load, no rooms available, …) |
| Needs test data | needs login / card values in `.env` (copy `.env.example`); run it locally |
| Manual | not safe to automate on production (real OTP/emails, 3-D Secure, real submissions) |

Credentials and card data are read only from `.env`, which is git-ignored. Never commit them.

## New design (revamp) suite

`tests/revamp/` automates the user stories of the **UI Redesign** epics in Jira (project B2C) that finished
development (Ready for Testing / Testing / Story UAT / Bug fixing / Done). **Web stories only**: mobile-app
stories are skipped, and Figma means the web desktop and responsive web frames. It runs on its own, separate from
`npm test` and the regression suite.

```bash
npm run revamp              # desktop (1440) + responsive (Pixel 7) checks
npm run revamp:compare      # what changed since the previous run
npm run revamp:compare -- --list                     # saved runs
npm run revamp:compare -- <old.json> <new.json>      # compare any two runs
npm run revamp:report       # Playwright HTML report of the last run
```

- **One test per acceptance criterion**, titled with its story key: `B2C-13417 | Hero banner | the Next arrow moves to the next hotel`.
  Stories and their Jira status are listed in `tests/revamp/stories.ts`.
- **Agreements from the Jira comments** (for example "Figma is the source of truth", filters coming from the admin)
  are applied in the tests and listed at the top of each spec file.
- **Report:** `reports/revamp/revamp-report.html` (+ `.csv`, `.pdf`), grouped by story, with a
  **"Changes since the previous run"** section: new failures, fixed, other status changes, added and removed checks.
- **History:** every run is saved in `reports/revamp/history/<timestamp>.json`; this is what the comparison uses.
  `reports/` is git-ignored, so the history stays on the machine that ran the tests.
- Story vs design vs web review notes: `docs/revamp-review.md`.

To add a story: add it to `tests/revamp/stories.ts`, then write its checks with `story('B2C-xxxxx', 'Area', 'check')`.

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
