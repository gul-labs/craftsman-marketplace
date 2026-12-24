# Accessibility Exposure

How to read accessibility results as legal exposure. Finding and fixing the defects belongs to
`craft-ux`. This file does not repeat that audit: take the open craft-ux findings, decide who could
act on them, and say so plainly.

All verified 2026-12 at the linked source unless the row says otherwise.

Write one finding for the exposure, `resource=app-wide`, that cites the craft-ux finding IDs of the
barriers blocking buying, signing up or cancelling, and lists the other barriers in `**Technical:**`.
Never copy a craft-ux barrier into a compliance finding of its own.

Use 🔴 only when a craft-ux finding blocks buying, signing up or cancelling **and** the repo shows
sales to the US public. Use 🟡 when the market is unknown or the barrier is partial, and for a public
body before its date in "Rules and dates"; name the date.

## Contents

- [Audit](#audit)
  - [When this applies](#when-this-applies)
  - [What to look for in the code](#what-to-look-for-in-the-code)
  - [How to word the finding](#how-to-word-the-finding)
- [What good looks like](#what-good-looks-like)
- [Human checks](#human-checks)
- [Rules and dates](#rules-and-dates)
- [US rules](#us-rules)
- [EU/UK rules](#euuk-rules)
- [Goes stale first](#goes-stale-first)

## Audit

### When this applies

| Rule | Reaches a product when | A typical pre-revenue app with a few hundred users? |
|---|---|---|
| EU accessibility act | It sells to EU consumers online. **Exempt: a service business with fewer than 10 staff and either turnover or balance sheet at or under €2M** | A solo founder's shop or SaaS: exempt |
| US disability law (ADA Title III, with New York and California state law) | It sells to the US public. A shop or restaurant with premises is the clearest case. Courts disagree about businesses that exist only online | Shops: possibly, at any size. Software sold to businesses: lower |
| UK equality duty | It provides a service to the UK public. No size exemption, but size affects what is reasonable | Only with a UK market signal |
| US public-sector rule | A state or local government body runs the site or app, whether or not it sells anything. A supplier meets it through the contract | Only if a public body runs it or is a customer |

Code signals for the gate: a consumer checkout, a cart, bookings, menus or a store locator; dollar,
pound or euro prices; shipping countries. For the public-sector rule: a `.gov` domain, or a city, county,
public school or agency named as the operator.

Demand letters and suits in the US are the practical risk, and online shops receive most of them.
One vendor counted 5,114 US suits in 2025: 70% against e-commerce, 64% against companies under $25M
revenue. That vendor sells accessibility services and its report mixes projected and final totals. A
law firm's separate count of federal suits alone was 3,117. Neither shows how often a very small
business is hit, or how many letters never become suits.

### What to look for in the code

Read `craft-ux` findings first. If they are not available, because craft-ux is running in parallel or
was not run, record the item as skipped with that reason, tell the reader to run craft-ux, and stop.
This skill does not assess accessibility itself, so do not guess at conformance from a few greps.

| Signal | What it tells you |
|---|---|
| Open craft-ux findings on signup, search, product, cart, checkout or cancel | The strongest exposure. A blocked purchase is what these claims describe. `verified` where the craft-ux finding is |
| Open findings only on secondary pages | Real, lower exposure |
| Overlay widget: `accessibe`, `acsbapp`, `userway`, `audioeye`, `equalweb` in scripts | `verified` that it loads. Not evidence of effort; see below |
| `eslint-plugin-jsx-a11y`, `@axe-core/playwright`, `jest-axe`, `pa11y`, Lighthouse accessibility assertions **and** a CI step that runs them | Evidence of ongoing effort. A dependency that no script runs is not |
| An `/accessibility` page with a contact and a date | Evidence, if what it claims matches the open findings |
| "ADA compliant" or "WCAG certified" in copy or a badge | A factual claim. Compare it with the findings → `claim-verification.md` |

**The target.** Courts, settlements and regulators use the Web Content Accessibility Guidelines
(WCAG), level AA. Version 2.1 AA is what US settlements and the current EU standard point to.
Version 2.2 AA is the better target for pages still to be built, because the next EU standard is built on it.
No US federal rule sets a technical standard for private websites in general. One does for
organisations that take funding from the US health department, private ones included:
[45 CFR 84.84](https://www.law.cornell.edu/cfr/text/45/84.84) requires WCAG 2.1 AA from 11 May 2027, or
10 May 2028 with fewer than fifteen employees (verified 2026-12).

**Why a widget is not protection.** A script added on top does not repair the markup beneath it. The
FTC required one large vendor, accessiBe, to pay $1 million over claims that its tool could make any
site conform. The same vendor report counts roughly 1,400 suits in 2025 against companies already
using a widget.

### How to word the finding

> 🔴 "Someone using a screen reader cannot finish checkout, because the card and address fields have
> no labels. You sell to the public in the US, where this kind of barrier regularly brings a demand
> letter, including to small shops. Fixing the fields also wins back those customers."

> 🟡 "Several pages have low-contrast text and buttons that cannot be reached by keyboard. If you sell
> to consumers in the US or UK, that can draw a complaint."

> 🟢 "Nothing in the repo shows accessibility is being checked. An automated check on each change and
> a short accessibility page with a contact address would show effort if anyone complains."

**`class` for each finding:** the exposure from open barriers, `accessibility-legal-exposure` · no sign of any
accessibility effort, `no-accessibility-checks` · an overlay widget standing in for repairs,
`accessibility-overlay-only` · a conformance badge the findings contradict, `claim-contradicts-code`.

Do not write: "Your site is not ADA or EAA compliant and you face a €100,000 fine." A solo founder's
service is normally exempt from the EU act, and the audit cannot rule on either law.

## What good looks like

In order of value for a small product:

1. The craft-ux blockers on the paths where people sign up, buy and cancel are closed.
2. Automated checks run in CI on those pages. They find only part of the problems, so someone also
   completes the paths with a keyboard and a screen reader, and notes the date.
3. An accessibility page says what standard the product aims for, what is known not to work yet, and
   gives an address that a person reads. It does not claim full conformance.
4. Any overlay widget is removed once the underlying problems are fixed. Ask the owner first.

## Human checks

- Staff count, turnover and balance sheet, which decide the EU exemption. The owner knows them.
- Whether the business has physical premises or sells to public bodies. The owner knows.
- Any past complaint or letter. A letter goes to a lawyer before anyone replies.

## Rules and dates

## US rules

| Rule | Enforced by | Maximum, and what is realistic |
|---|---|---|
| US: ADA Title III, [42 USC 12188](https://www.law.cornell.edu/uscode/text/42/12188) | Private claimants, many of them repeat filers; the Attorney General | Private claimants get a court order and legal fees, not damages. Practical cost: lawyers and repairs. No reliable settlement figure found |
| California: [Civil Code 52](https://california.public.law/codes/civil_code_section_52) | Private claimants | At least $4,000 per offence. A state appeal court [rejected a claim against a web-only shop](https://www.morganlewis.com/pubs/2022/08/california-appellate-court-holds-web-access-claims-against-web-only-businesses-fail-under-ada-and-unruh-act) in 2022 |
| US public bodies: [Title II web rule](https://www.federalregister.gov/documents/2026/04/20/2026-07663/extension-of-compliance-dates-for-nondiscrimination-on-the-basis-of-disability-accessibility-of-web), WCAG 2.1 AA | US Justice Department | Applies from 26 April 2027 (population 50,000 or more) and 26 April 2028 (smaller) |

Counts: [UsableNet](https://info.usablenet.com/2025-year-end-digital-accessibility-lawsuit-report-plain-text)
(vendor) and [Seyfarth](https://www.adatitleiii.com/2026/03/federal-court-website-accessibility-lawsuit-filings-bounce-back-in-2025/)
(law firm). Widget order: [FTC, April 2025](https://ftc.gov/news-events/news/press-releases/2025/04/ftc-approves-final-order-requiring-accessibe-pay-1-million).

## EU/UK rules

| Rule | Enforced by | Maximum, and what is realistic |
|---|---|---|
| EU: [Directive 2019/882](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L0882), exemption in Articles 3(23) and 4(5); applied since 28 June 2025 | National authorities, consumer groups | Set by each country. Court action found so far was against large retailers |
| UK: Equality Act 2010, [section 20](https://www.legislation.gov.uk/ukpga/2010/15/section/20) and [section 29](https://www.legislation.gov.uk/ukpga/2010/15/section/29) | Disabled individuals | No fixed sum. No notable judgment against a small private site was found |

## Goes stale first

**Goes stale first.** The yearly suit counts (each spring); whether the EU has formally cited
standard EN 301 549 version 4.1.1, which is based on WCAG 2.2 (not confirmed as of 2026-12; version
3.2.1, based on WCAG 2.1, remained the cited one); US rulings on online-only businesses.
