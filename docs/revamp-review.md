# New design review — story vs Figma vs web

Scope: Home epic stories that finished development (first batch of the revamp suite).
Checked on v5.macqueen.co (desktop 1440, responsive Pixel 7) on 17 Dec 2026, against the Jira ACs, the Jira
comments (agreements) and the Figma file "MacQueen | Linkup team".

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
