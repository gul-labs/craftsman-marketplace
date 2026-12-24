# Checkout, subscriptions and sales claims

This file covers what a buyer has to see and agree to before a recurring charge, how they cancel, the
extra sale shape for consumers in the EU and UK, and sales claims the code itself can show to be
untrue. Payment webhooks and entitlement logic belong to `craft-backend`; the interaction design of
the checkout belongs to `craft-ux`.

All verified 2026-12 unless marked.

## Contents

- [Audit](#audit)
  - [When this applies](#when-this-applies)
  - [Recurring charges](#recurring-charges)
  - [Sales claims the code can disprove](#sales-claims-the-code-can-disprove)
  - [What to look for in the code](#what-to-look-for-in-the-code)
  - [How to word the finding](#how-to-word-the-finding)
- [EU/UK sales](#euuk-sales)
- [What good looks like](#what-good-looks-like)
- [Human checks](#human-checks)
- [Rules and dates](#rules-and-dates)
- [US rules](#us-rules)
- [EU/UK rules](#euuk-rules)
- [Goes stale first](#goes-stale-first)

## Audit

### When this applies

Exemptions first. One-time purchases skip the renewal rules. The consumer rules here do not cover
sales to businesses, but a product that anyone can buy with a personal card is not business-only
because the owner thinks of it that way, or because the terms say so. When Apple or Google sells the subscription in their store,
the store runs billing and cancellation; the claims on the paywall are still the app's own.

| Rule | Reaches a product when | Typical app with a few hundred users? |
|---|---|---|
| Card-network and payment-provider terms | It takes cards for a subscription or trial | Yes, from the first charge |
| US federal rule on online subscriptions | It charges US consumers until they cancel. No size threshold | Yes |
| California renewal rule, and similar rules in many states | A consumer there subscribes. No size threshold in California | Yes, for most US consumer products |
| EU sale shape | It directs sales to consumers in an EU country (currency, language, shipping, ads) | Only if the repo shows it |
| UK consumer rules | It directs sales to UK consumers | Only if the repo shows it |
| Reviews and false urgency | It shows testimonials, ratings, countdowns or sale prices | Yes, if it shows them |
| US federal fees rule | It sells live-event tickets or short-term lodging | No for software |

What arrives first is a chargeback: a customer who did not expect the renewal calls their bank. Each
one costs a fee and the sale, and a run of them puts the payment account at risk. The renewal terms
beside the button, and a record of them, are also the evidence that wins the dispute.

### Recurring charges

Beside the button that takes consent, a buyer needs to see: the price, how often it is charged, that
it renews until cancelled, what happens when a trial or intro price ends and on what date, and how
to cancel. A link to the terms does not do this job.

- **Consent.** A clear act that agrees to the renewal, not a pre-ticked box. Keep proof. California
  asks for at least three years, or one year after the subscription ends if that is longer.
- **Confirmation.** An email the buyer can keep, with the terms and how to cancel.
- **Before a trial ends.** Visa's published rule (2020) asks for an electronic reminder at least 7
  days ahead, with a way to cancel online. California requires notice 3 to 21 days ahead when the
  free or discounted period lasts more than 31 days.
- **Long terms and price changes.** California: notice 15 to 45 days before a term of a year or more
  renews, 7 to 30 days before a price change, and an annual reminder.
- **Cancelling.** Someone who signed up online can cancel online, at once, without calling or
  writing to support. A login is fine. One retention offer is fine if the cancel control stays usable.

Three common myths:

- **"The federal click-to-cancel rule applies."** A court struck it down in July 2025. The older
  federal law still requires clear terms, consent and a simple way to stop.
- **"Without the disclosures, customers keep the product free and get every payment back."** That
  "unconditional gift" wording speaks of goods sent to a consumer. In 2020 a California appeals court
  held that customers cannot sue directly under the renewal law, and that the gift clause alone did
  not support a claim over a cloud storage plan. It left open whether the clause covers non-physical
  products. The disclosure and cancellation duties remain real.
- **"Stripe handles it."** Stripe provides the parts. The trial reminder and customer portal are
  settings. The `customer.subscription.trial_will_end` event fires 3 days before the end by
  default, too late for a 7-day reminder.

### Sales claims the code can disprove

- **Countdowns that restart.** The deadline is computed from page load, so nothing ends. Trace where it is
  first created, whether it is saved, and what happens to the offer when it runs out.
- **Sales that never end.** A crossed-out price with no end date in the data and no record that the
  higher price was ever charged.
- **Invented proof.** Testimonials, star ratings, "verified" badges, "12 people are viewing" or
  customer counts written as literals. Real quotes can live in source too: ask before concluding.
- **Late fees.** A mandatory fee that first appears at the last step.

In the US a false countdown is a deceptive-practice question; fake or bought reviews have their own
federal rule with penalties. The EU bans false "limited time" claims and fake reviews outright, and a
site that shows reviews must say whether and how it checks they are real. The UK has equivalent bans.
California requires an advertised price to include every mandatory fee except government taxes and
reasonable shipping. The EU "lowest price in the last 30 days" rule covers goods, not software.

### What to look for in the code

| Signal | What it shows | Confidence |
|---|---|---|
| `mode: 'subscription'`, `recurring:`, `subscriptions.create`, a `price_` ID mapped to monthly or yearly | A recurring charge exists | `verified` for the call; the interval behind a bare price ID is `inferred` |
| Pricing or checkout component without the price, "per month/year", "renews" or trial-end text near the button | Terms missing at the point of consent | `verified` for the app's own page; `inferred` if a hosted checkout page shows them later |
| `trial_period_days` with copy that says only "Start free trial" | The charge after the trial is not explained | `verified` for the copy |
| No cancel route and no provider portal link (Stripe: `billingPortal.sessions.create`), or only "email us to cancel" | No online cancellation | `verified` if billing screens and help pages were read. Not a finding where the repo shows customers are given the provider's own cancel link, in its emails for example; where that is possible but not shown, ask the owner |
| Portal link present | Customers can reach the portal | `inferred`: cancellation must be switched on in the dashboard |
| No trial-end email or `trial_will_end` handler | Reminder may be missing | `unverified-from-repo`: a dashboard setting can send it |
| A subscription starts and no code mails the buyer the terms and how to cancel (no template, no handler on the paid event that sends one) | The confirmation the buyer can keep is missing | `inferred`, 🟡: the provider's receipt is a dashboard setting and does not say how to cancel |
| `Date.now() + 15 * 60 * 1000` on page load, or a timer kept only in component state | Countdown restarts on every visit | `verified` once no saved deadline is read back |
| A deadline saved in `localStorage` | It can hold across visits. False only if it is reset, or the offer goes on after it ends | `verified` if the code shows either; otherwise not a finding |
| `compareAtPrice`, `originalPrice` or "50% off" as a literal with no end date | Sale with no end | `verified` for the code; price history needs the owner |
| `const testimonials = [`, `rating: 4.9`, `verified: true`, `Math.random()` near viewer or stock counts | Unsupported social proof | `verified` for random numbers; `unverified-from-repo` for quotes |
| `eur` or `gbp` prices, EU locales, EU countries in checkout | The EU or UK gate | `inferred` |

### How to word the finding

Renewal terms missing from the app's own pricing or checkout copy are 🔴 when the app's own page takes
the payment, or its copy says something false about the charge. When payment is on the provider's
hosted page, which may show the terms, rate them 🟡 `inferred`.

- 🔴 "The trial button never says that a $29 monthly charge starts after 7 days. Customers who are
  surprised by it dispute the charge, and you lose the payment plus a fee. If you sell to US
  consumers, the price and renewal also have to be shown before you take the card."
- 🔴 "There is no way to cancel in the app; the help page says to email support. People who cannot stop
  a charge dispute it with their bank. US rules ask for a simple way to stop the charges, and
  California asks that someone who signed up online can cancel online."
- 🟡 "The 15-minute discount timer starts again on every visit, so the offer never ends. Buyers notice,
  and if you sell to consumers in the EU, false time limits are on the banned list there."

Not this: "Your checkout is illegal and customers can demand all their money back." It is a verdict,
and the refund claim is mostly wrong for software.

**`class` for each finding:** `renewal-terms-not-shown` · `no-online-cancel` · `no-purchase-confirmation` · restarting countdown, endless
sale or invented viewer counts, `false-urgency` · quotes, ratings or badges nothing supports,
`unverified-testimonial` · `late-mandatory-fee` · EU or UK button wording, `order-button-hides-payment` ·
`no-withdrawal-function` · `price-excludes-tax` · a sold perk the code does not deliver,
`paid-perk-not-delivered`.

## EU/UK sales

| Requirement | Consumer sales shown in | Applies |
|---|---|---|
| Order button that states the duty to pay; total price with tax; 14-day right to leave, explained | An EU country, or the UK | Now |
| Withdrawal function on the site | An EU country. Not the UK | Since 19 June 2026 |
| "Cancel contracts here" button | Germany | Now |
| Legal notice (Impressum) | Germany or Austria; disputed for operators outside the EU | Now |
| Trial and renewal reminders, online exit, second cooling-off period | UK | Contracts from 1 January 2027 |

**EU, when consumers there are targeted:**

- **Order button.** Its own words must show that pressing it creates a duty to pay: "Order with
  obligation to pay", or something equally plain. "Continue", "Subscribe" or "Start trial" is
  doubtful, and only the words on the button count. Without that, the buyer is not bound.
- **Price.** The total, tax included, with the duration directly before the button. Paid extras are
  never pre-selected.
- **14-day withdrawal right.** Buyers can leave within 14 days. If they were never told, the period
  grows by 12 months. A customer who asked for the service to start at once pays for the days used.
- **Withdrawal function (since 19 June 2026).** A clearly visible control labelled "withdraw from
  contract here" or similar, available throughout the period, then a "confirm withdrawal" step, then
  an emailed receipt with date and time. This is separate from cancelling a subscription.
- **The waiver checkbox.** It works only for one-off digital content such as a download, and only when the
  buyer agrees to delivery starting now, acknowledges that this ends the right, and gets both confirmed
  in a message they can keep. On 9 July 2026 the EU court held that a personalised streaming subscription is a
  digital service, where the waiver does not remove the right. Most software and AI subscriptions
  look closer to that service; this is an inference, not a ruling on them.
- **Germany.** Subscriptions sold on a website or in an app also need a permanent "cancel contracts
  here" button that leads straight to a short form and a "cancel now" button. Without it, customers
  may cancel at any time with no notice period. Other countries have their own versions.
- **Legal notice** (Germany and Austria) and policy pages: see `policies-terms.md`.

**UK, today and until 31 December 2026:** a 14-day cancellation right, clear information before the
order, and a button that states the obligation to pay.

**UK, contracts entered into from 1 January 2027:** key subscription facts shown together before the
order; the buyer expressly acknowledges the obligation to pay; a reminder before a trial converts and
at least every six months; ending the contract online with no unnecessary steps and instructions
where a person would look; a notice confirming the end, within 24 hours for an online request; and a
second 14-day cooling-off period after a trial converts or a term of a year or more renews. No
small-business exemption was found in the text read.

## What good looks like

```html
<!-- Plain HTML, HTML Living Standard, checked 2026-12. Example terms: 14-day trial, $12 monthly -->
<p id="renewal-terms">
  Free until 20 March 2027. Then $12 per month, renewing every month until you cancel.
  Cancel any time in Settings, Billing.
</p>
<button type="submit" aria-describedby="renewal-terms">Start trial, then $12 per month</button>
```

- Render the price, interval and end date from the same data that creates the subscription, so the
  words cannot drift from the charge. Store what was shown, when, and to whom.
- One "Cancel subscription" control in billing settings that finishes the job, or a link to the
  provider's portal with cancellation enabled. Email a confirmation.
- A trial reminder 7 or more days ahead. For trials shorter than that, put the date in the first email.
- EU consumers: a button that states the payment, and a withdrawal page reachable without support.
- Countdown deadlines stored on the server with one real end. Otherwise, after asking the owner, remove the timer.
- Testimonials kept with a source and permission. List any with no source in the repo and ask the owner;
  remove one only after the owner confirms it cannot be traced.

## Human checks

- Portal, trial reminder and receipt settings: the owner of the payment account.
- Whether testimonials are real, permitted and unpaid, and whether a higher price was ever charged:
  the owner.
- Whether buyers are consumers, and in which countries: the owner, from payment data.
- Tax on digital sales: a seller outside the EU can owe tax there from the first consumer sale, and
  the UK is similar. See `outside-the-repo.md`; a tax adviser decides.
- Tickets, lodging, gambling, financial or medical subscriptions: extra rules; refer to a lawyer.

## Rules and dates

## US rules

| Rule | Enforced by | Ceiling and realistic picture |
|---|---|---|
| US: online subscriptions (ROSCA), [15 USC 8403](https://www.law.cornell.edu/uscode/text/15/8403) | FTC, states | Maximum $53,088 per violation. Reported cases target larger companies |
| California renewal law, [section 17602](https://california.public.law/codes/business_and_professions_code_section_17602); gift clause, section 17603, and *Mayron v. Google* (2020) | State and local prosecutors | Maximum $2,500 per violation under the [unfair competition law](https://california.public.law/codes/business_and_professions_code_section_17206) |
| [New York section 527-a](https://www.nysenate.gov/legislation/laws/GBS/527-A) | State attorney general | Maximum $100 for one violation, $500 if knowing; more for several |
| New York City subscription rule, in force since 1 October 2026 | City consumer agency | $525 to $3,500 per violation (reported; check the source before relying on it) |
| Visa trial rules, [notice](https://usa.visa.com/content/dam/VCOM/global/support-legal/documents/visa-new-subscription-rules-flier.pdf); [Stripe trial guidance](https://docs.stripe.com/billing/subscriptions/trials/manage-trial-compliance) | Card networks, payment provider | Lost disputes, account limits |
| US reviews rule, [16 CFR 465](https://www.law.cornell.edu/cfr/text/16/part-465) | FTC | Maximum $53,088 per violation; ten warning letters in December 2025 and two reported cases in 2026 |
| US fees rule, [16 CFR 464](https://www.law.cornell.edu/cfr/text/16/part-464) | FTC | Tickets and short-term lodging only |
| California advertised-price law (SB 478), [state page](https://oag.ca.gov/hiddenfees) | State; consumers can sue | Set per case |

About thirty US states have renewal laws with differing notice periods. Louisiana's starts on 1
January 2027 with exemptions for smaller firms (reported; check the source before relying on it).

## EU/UK rules

| Rule | Enforced by | Ceiling and realistic picture |
|---|---|---|
| EU [Consumer Rights Directive](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011L0083-20220528); withdrawal function, [Directive 2023/2673](https://eur-lex.europa.eu/eli/dir/2023/2673/oj/eng) | National authorities, competitors, consumer groups | Set nationally. German warning letters over the withdrawal button are reported at about €390 to €417 |
| EU court on waivers, case C-234/25, [press release](https://curia.europa.eu/site/upload/docs/application/pdf/2026-07/cp260097en.pdf) | National courts | Refunds, less the value used |
| EU [unfair practices directive](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02005L0029-20220528) (urgency, reviews) | National authorities, competitors | Set nationally |
| Germany: order button, [section 312j](https://www.gesetze-im-internet.de/bgb/__312j.html); cancel button, [section 312k](https://www.gesetze-im-internet.de/bgb/__312k.html) | Buyers, competitors, consumer groups | Contract not binding, or cancellable at any time |
| UK today: [Consumer Contracts Regulations 2013](https://www.legislation.gov.uk/uksi/2013/3134/contents); tax-inclusive total, [Schedule 2](https://www.legislation.gov.uk/uksi/2013/3134/schedule/2) | Buyers, trading standards, Competition and Markets Authority | Buyer not bound; longer cancellation period |
| UK from 1 January 2027: [2024 Act, Part 4 Chapter 2](https://www.legislation.gov.uk/ukpga/2024/13/part/4/chapter/2), started by [SI 2026/1365](https://www.legislation.gov.uk/uksi/2026/1365/contents/made) | Competition and Markets Authority; buyers | Maximum £300,000 or 10% of turnover, whichever is higher. Fake reviews and false urgency already fall under the Act |

## Goes stale first

**Goes stale first**

- 1 January 2027: move the UK "today" paragraph out and the new regime in.
- FTC subscription rulemaking: an early notice was published on 13 March 2026; no proposed rule was
  found in December 2026. Re-check every quarter.
- Withdrawal-button and waiver rulings in EU countries: re-check in mid-2027.
- Card-network trial rules: the notice linked above dates from 2020; confirm with the payment provider.
- The EU's proposed digital fairness law (November 2026) is a proposal; do not audit against it.
