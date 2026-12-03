# Carrier console review — December 2026

Walked through every page as OLA TRANS would (owner, dispatcher, rider), against
Map 0 (doc 19), item cash (doc 20, migration 0100) and what core-api actually
returns (`routes/carrier.ts`, `routes/rider.ts`, `lib/carrier/shipments.ts`,
`lib/shipping/quotes.ts`, `lib/shipping/item_payment.ts`, `lib/eta.ts`).

✅ = done on branch `claude/wizardly-lewin-69c085` · ⏭ = suggested, not done.

## What already works well

- Coverage is on Map 0: routes pick a place id with the tree picker, a district
  prices every quarter inside it, "Don't deliver" carves exclusions, old text
  routes are flagged "Not on map" with a one-click "Match names to the map".
- Speeds are minutes plus hours, cut-off and days, the same model as `lib/eta.ts`.
- My map, the coverage inbox and Clients (discounts) exist and match doc 19 §5–7.
- Buyer details are need-to-know (hidden on an offer, masked a week after).

## 1. Look and feel

| | Finding | Change |
|---|---|---|
| ✅ | Dark only; riders work outdoors in the sun. | Light and dark themes from one token set (`globals.css`), "Auto" follows the device, a Light / Auto / Dark switch in the menu, set before first paint (no flash). The map swaps to a light basemap. |
| ✅ | Around 60 raw Tailwind colours (`text-rose-300`, `text-amber-300`, `bg-rose-950`…) that only read on black. | Semantic tokens `ok / warn / bad / info / accent`; lime stays the fill, `accent` is lime-as-text (olive in light mode so it passes contrast). |
| ✅ | Spacing and type drift between pages. | One scale, written at the top of `components/ui.tsx`: page title 24/28, section 16, body 14, small 12, label 11 caps; cards 16 px padding on phones, 24 px from `sm`. New `SectionTitle`, `eyebrow` on `PageHeader`, tabular numbers in tables and money. |
| ✅ | Loading is a spinner in the middle of an empty card. | `SkeletonRows` shaped like the list that is coming (Control Tower, Jobs, rider view). |
| ✅ | Empty states are one bold line. | `Empty` has an icon, a sentence on what will appear and why, and an optional action. Jobs has a message per tab. |
| ✅ | Errors: no retry on several lists, same text offline and on a server error. | `ErrorNote` shows a no-signal icon when offline and "Try again" everywhere it is used on Jobs and the Control Tower. |
| ✅ | Phone: the jobs table scrolls sideways; the tab bar shows a scrollbar; the modal ignores the iPhone home bar. | Jobs becomes a card list under 640 px; tabs scroll without a bar; modal, menu, toast and footer respect safe areas; `viewport-fit=cover` and a theme colour per mode. |
| ✅ | `components/Sidebar.tsx` (285 lines, hard-coded hex) was dead code. | Deleted. |
| ⏭ | The Next.js dev badge sits on the theme switch in dev only. | Nothing to do in production. |
| ⏭ | Tables on Fleet, Money, Team and Developers still scroll sideways on a phone. | Same card-list treatment as Jobs; Fleet first (dispatchers check cash held from the road). |

## 2. Item cash and pickup codes (doc 20)

| | Finding | Change |
|---|---|---|
| ✅ | The API never sent `item_payment`, `cod_fee_cents` or `pickup_code` to carriers. | Backend branch `claude/carrier-console-pack`: added to `JOB_COLUMNS`; `pickup_code` is hidden while the job is only an offer (test added). **Deploy only with or after migration 0100.** |
| ✅ | "Collect at door" was one number with nothing to say it included someone else's item price. | `CashSummary` on the job and the rider card: total in large type, then "Item 5 000 + Delivery 1 750 + Cash fee 150", and one line on whose money it is ("goes in your daily hand-in… never pay the seller at pickup"). Direct-paid items say "collect the delivery only". |
| ✅ | No pickup code anywhere. | `PickupCode` (4 large digits) on the job and on the rider card until pickup, then struck through. A "Pickup 4817" badge on Jobs and the Control Tower. |
| ✅ | Delivery form didn't remind the rider to take the money first. | "Take 6 900 FCFA first, then type the code." Bigger code field with `one-time-code`. |
| ✅ | Rider card: pickup and buyer mixed, small buttons. | Pick-up block first (with its own Call / WhatsApp), the code, then Deliver-to, then cash, then full-width actions. |
| ⏭ | Money page doesn't split item cash (owed to shops) from delivery fees. | Needs a ledger entry type for item cash from the 0039 trigger, then a line on Money: "Item cash for shops 23 000". |
| ⏭ | Cash limit per rider ignores door-paid item value when assigning. | Warn in the assign dropdown when `cash_on_hand + amount_to_collect > max_cod_float`. |

## 3. Map 0, speeds and quotes (doc 19)

| | Finding | Change |
|---|---|---|
| ✅ | No way to see what a buyer actually sees for a trip. | **Coverage → Check a price**: pick two places (and optional cash), the portal calls the same `POST /shipping/quotes` the app uses and shows your options with promise, badges, breakdown and which place priced it; other carriers are only counted with the cheapest price. |
| ✅ | Speeds showed "2–8 h" but not the promise the buyer reads. | Each speed shows "Buyers see: Ordered now → Today by 16:00 · at 10:00 → Today by 18:00 · at 17:30 → Tomorrow by 16:00", from `lib/promise.ts`, a line-for-line port of `lib/eta.ts`. |
| ✅ | The job view didn't show which speed and promise were sold. | Shows `carrier_quote.service_name` and `promise_label` when the booking stored them. |
| ⏭ | Policies still has a "Same-day cut-off" that predates per-speed cut-offs. | Hide it once every carrier has speeds; until then label it "used when a speed has no last order time". Needs a check of how `carrier_policies.cutoff_time` is used in the quote engine. |
| ⏭ | Route editor: no "copy to sibling places" (doc 19 §5.2). | Add on a lane: "Copy price to the other quarters of Bonabéri". |
| ⏭ | "From" on a route is hub or anywhere; doc 19 allows a district or quarter as origin. | Add the place picker on the From side. |
| ⏭ | Buea was just added; My map opens on Douala. | City filter remembered per carrier, and a Buea chip. |
| ⏭ | Distance fallback (doc 19 §4.3) has no screen. | Small table of km bands under Tariffs when the API is ready. |

## 4. Onboarding and settings

| | Finding | Change |
|---|---|---|
| ⏭ | Get verified asks to "accept the carrier agreement" but the text isn't the one in the onboarding pack. | Once a lawyer has reviewed `onboarding/01-carrier-partnership-agreement`, show that version and store the version accepted. |
| ⏭ | Company page has no place for the COD remittance number or the insurance certificate expiry. | Add both; remind 30 days before expiry. |
| ⏭ | Developers page: sandbox jobs and keys are clear, but no webhook test button. | "Send a test event" to the saved endpoint. |

## Verification

Checked in the preview browser against a local mock of the API: Control Tower,
job view, Jobs (desktop and 375 px), rider view (375 px), Coverage → Check a
price and Speeds, in light and dark. `tsc` clean; ESLint 76 errors vs 77 before
(all pre-existing `any` and effect rules).
