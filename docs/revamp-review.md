# New design review — story vs Figma vs web

Scope: stories that finished development. Batch 1: Home epic. Batch 2: Search Results epic.
Checked on v5.macqueen.co (desktop 1440, responsive Pixel 7) on 17 Dec 2026, against the Jira ACs, the Jira
comments (agreements) and the Figma file "MacQueen | Linkup team".

Scope: web stories only. Figma = web desktop and responsive web frames (not the native mobile-app frames).

Status: **Mismatch** = differs from the agreed source. **Confirm** = needs a decision from PO/design.
**Data** = admin/CMS content, not a front-end bug. **Agreed** = differs from the AC text but was agreed in comments.

| # | Story | Area | Story (AC) | Figma | Web | Status |
|---|---|---|---|---|---|---|
| 1 | B2C-13778 | Offer type tag | Promo code / Cashback / Loyalty Program | "Promo code" | "Promo codes", "Members" | **Mismatch** |
| 2 | B2C-13778 | Arabic title | "أحدث العروض" | Arabic frame not found | "أحدث عروضنا" | **Confirm** |
| 3 | B2C-13778 | Countdown format | "Ends in: 1d 07h 24m" | not checked | "Ends in: 0 d 00 h 27 m" | **Confirm** |
| 4 | B2C-13778 | Valid till | "Valid till 30 Sep 2026" | not checked | "Valid till: 31 Oct 2027" (colon) | **Confirm** (minor) |
| 5 | B2C-13420 | Social icons | links managed from CMS | — | Twitter/X is `https://x.com/` (no profile) | **Data** (Strapi) |
| 6 | B2C-13417 | Popular hotels worldwide | 9 fixed regions | All, GCC, Europe, Africa, Americas | All, GCC, "New Contenet" | **Agreed** filters come from admin; "New Contenet" is a typo in admin **Data** |
| 7 | B2C-13417 | Popular in Saudi Arabia | e.g. Makkah, Riyadh… | — | Mecca, Riyadh, …, "Ash Shishah", "Sulţānah" | **Data** (city names from the backend) |
| 8 | B2C-13417 | Trending destinations | — | — | "Venancio Aires, Brazil — 2+ hotels" | **Data** (test destination in admin) |
| 9 | B2C-13421 | City links layout (desktop) | 4 columns | not checked | 2 columns for UAE (5 cities) | **Confirm** |
| 10 | B2C-13420 | Footer on all pages | shown on all pages | login page not in Figma yet | no footer on /en/login | **Agreed** (22 Nov) |
| 11 | B2C-13417 | You recently visited | review count + arrows | 3 cards, no review count | 3 cards, no review count | **Agreed** (Figma is the source of truth, 30 Nov) |
| 12 | B2C-13417 | Continue exploring | "4–7 Nov, 2 adults, 1 child" | same | as agreed | **Agreed** (30 Nov format) |
| 13 | B2C-13417 | Hero location | area and city | — | city, country | **Agreed** (15 Dec) |
| 14 | B2C-13424 | Statistics | all values from CMS | — | "24/7" and "4–5" static | **Agreed** (24 Nov) |

Other notes:
- Opening `/ar` renders the page in English; Arabic is switched with the header EN/AR toggle. Not covered by a story.
- Why book with MacQueen: three cards have a heading, "Free cancellation on every booking" is a paragraph only (accessibility consistency).
- Not covered by automation: B2C-13727 (needs a logged-in account with no saved lists), Stays max 5 x 10 (admin can't add cities, B2C-13857),
  prototype behaviours, header responsive and tablet (separate tickets).

## Search Results (batch 2)

Checked on a Dubai search (2 nights, 2 adults), desktop 1440 and Pixel 7, on 17 Dec 2026.

| # | Story | Area | Story (AC) | Figma | Web | Status |
|---|---|---|---|---|---|---|
| 15 | B2C-13534 / 13383 | Discount | before price struck, after price and "-20%" | "SAR 2,398 -20% SAR 1,918" | struck price and final price, **no percentage** | **Mismatch** |
| 16 | B2C-13534 | Price format | e.g. SAR 1,918 | whole numbers | two decimals (2,806.13) | **Confirm** (AC: "same calculation as today") |
| 17 | B2C-13534 | Rating on responsive card | score, label and number of reviews | responsive web frame not found yet | score only (8.8), no label or count | **Confirm** |
| 18 | B2C-13383 | View rooms on responsive card | View rooms on each card | responsive web frame not found yet | no View rooms button (whole card opens details) | **Confirm** |
| 19 | B2C-13744 | Empty destination error | "as per Figma" | "Type a direction to begin your search." | same as Figma | **Confirm** wording ("destination"?) |
| 20 | B2C-13383 | Show more | out of scope, infinite scroll stays (30 Nov) | — | "Show more (20)" button shown | **Confirm** (scope note vs web) |
| 21 | B2C-13430 | Filter counts | count next to each option | — | counts don't change after other filters are applied | **Confirm** (AC: "as today") |
| 22 | B2C-13431 | Map list cards | — | — | score only, no label (as mobile) | Note |

Agreed in comments and followed by the tests: guest rating has 6 levels (B2C-13683), sort order of B2C-13670,
the Saudi Riyal symbol instead of "SAR", no next available dates on sold-out cards, one photo (no gallery dots),
Tax/VAT label pending design, results shown after the full socket response.

Not automated (manual): error / offline / results-expired states, map pin interactions (zoom grouping, hover,
responsive carousel), calendar limits (27 nights, 365 days), price histogram (behaviour still being defined).
