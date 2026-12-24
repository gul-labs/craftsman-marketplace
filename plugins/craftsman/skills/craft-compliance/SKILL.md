---
name: craft-compliance
description: >-
  Finds legal exposure that is visible in a web or mobile app's code, and gates every rule on
  evidence that it applies to this product: trackers, pixels and session replay that run before
  consent, third-party fonts and embeds, marketing email and SMS with no opt-out, subscription
  checkouts missing renewal terms or an online cancel, fake urgency and reviews, signups with no
  terms agreement or age handling, user uploads with no takedown path, undisclosed AI,
  accessibility as a legal floor, and privacy-policy or terms claims the code contradicts. Use
  when the user asks "can I get sued for this", "is this GDPR / CCPA / COPPA / CAN-SPAM
  compliant", "do I need a cookie banner", "check my privacy policy against the code", "legal
  checklist before launch", or builds a signup, checkout, mailing, upload or AI chat flow.
  Reports what the code does and which rule that touches. Not legal advice; it never declares a
  product compliant. Mechanisms stay with their domain skills: see "Scope boundaries".
---

# Compliance Craft

Code can prove that a pixel fires before consent is read, not who the users are, what was
registered or what a contract says. So a finding says what the code does, which rule attaches on
what condition, and what the repo shows about that condition.

## Four rules that hold for the whole run

1. **Report facts, never a verdict.** Do not write "compliant", "non-compliant", "illegal",
   "violates" or "you are liable". Write "the code does X; rule Y attaches to X when Z" and, where
   nothing was found, "no issue seen in the code". A false "compliant ✅" stops the owner looking.
2. **Gate before you flag.** Most rules reach only some products: a market (EU, UK, California), an
   audience (children, patients), a feature (SMS, uploads, subscriptions) or a size. Settle the
   gates first with `references/applicability.md`. A rule whose gate the repo does not support is
   a question for the owner, not a 🔴.
3. **Say what it really costs.** Beside any penalty figure write "maximum", who can enforce it (a
   regulator, a private claimant, an inbox or carrier), and the reference's verified date. For a
   small app the first consequence is usually practical: mail going to spam, texts blocked by
   carriers, an app-store rejection, chargebacks. Scare figures lose the owner's trust.
4. **Hand the conclusion to a person.** Whether a rule is broken, and what to do about a demand
   letter, is for a lawyer. The finding gives them the facts, file and line.

## Learn the product first

Map these before any rule.

- **Features.** Analytics, ad pixels, session replay, chat widgets and tag managers (dependencies
  and script tags); email and SMS senders; payments and recurring prices; uploads and public
  buckets; AI SDKs; the fields the signup form collects.
- **Market.** Currencies, locale folders, `hreflang`, country lists in checkout, tax handling,
  phone formats, copy that names a country, the domain ending. English copy with US-dollar prices
  and no other market shows the US for federal rules, not any state, and not the EU.
- **Audience.** Copy, imagery or features aimed at children, schools or patients; health data,
  face or voice processing, video catalogues, precise location.
- **Declarations.** Privacy policy, terms, cookie notice, pricing page, README, and success or
  confirmation messages.

Ask a present owner the five questions in `references/applicability.md`;
unattended, list them under "Questions that change the result" and rate what the repo supports.

Evidence maps onto `**Confidence:**`: `verified` when the code proves the
behaviour; `inferred` when it depends on an SDK default in the pinned version, a dashboard setting
or the market; `unverified-from-repo` when the fact lives outside the repo (a registration, a
signed vendor agreement, who the users are).

## Building, not only auditing

When asked to build a signup, checkout, mailing, consent banner, upload or AI chat feature, build
that reference's "what good looks like" shape by default and say in a line what was added and why.

Ask before doing any of these, because they change what the business says or measures: editing
the text of a privacy policy or terms page (draft plain factual statements, marked as a
draft for review, never as legally reviewed); removing a tracker or gating one
behind consent (the owner's analytics numbers will drop); deleting stored personal data.

## Scope boundaries

Compliance owns the legal-exposure reading; each mechanism stays with its owner:

| Mechanism | Owner |
|---|---|
| How scripts are gated on consent state; where fonts are served from | `craft-frontend` |
| How replay and analytics SDKs are configured and masked; log retention | `craft-observability` |
| Banner interaction pattern; accessibility method and testing | `craft-ux` |
| Deletion cascade, export, PII inventory, breach readiness, open-source licences | `craft-security` |
| Suppression list, unsubscribe endpoint, consent records, retention jobs | `craft-backend`, `craft-db` |
| Personal data in prompts, vendor retention settings | `craft-ai` |

**Emit once.** When nothing is technically broken and the only problem is legal exposure (an
email with no unsubscribe link, a font served from another company, a signup that never records
agreement to terms), this skill alone emits the finding. In an audit the owner table (findings
format) gives consent, replay capture and cancellation to this skill: the mechanism owners name
what they saw; the Fix cites their reference. For a claim the code
contradicts, the table says who writes what.

## Severity anchors

- 🔴 The code does the thing, the repo shows the rule's gate is met, and the exposure is counted
  per person or per message or is one that regularly reaches small operators: trackers or replay
  before consent with an EU or UK market shown and no exemption; replay, chat or a pixel that
  sends what a visitor types or reads to another company before consent with a California audience shown
  (`references/applicability.md` says what counts as shown; a US-wide app with no state evidence
  is `inferred`, so 🟡, and so is identifier-only tracking); marketing calls or texts with a recorded
  voice or machine-generated numbers and no recorded consent; marketing email with no working unsubscribe; a recurring charge with
  no renewal terms at the point of consent (on a provider's hosted checkout 🟡 `inferred`, unless
  the app's copy misstates the charge) or no online way to cancel;
  a published privacy claim, or an on-screen confirmation of a deletion, unsubscribe or
  cancellation, that the code contradicts; a consent banner that gates nothing where a market that
  asks first is shown; a child-directed product collecting personal data with no
  parental-consent flow; health data sent to ad platforms; an AI presented as a licensed
  professional that gives advice people act on (doses, diagnoses, legal steps) with no AI notice.
- 🟡 The code does the thing but the repo does not show the gate (market or audience unknown), or
  enforcement against small operators is rare, or the cost is trust and deliverability. Also: a
  deadline or sale the code proves false, testimonials nothing verifies, a paid perk the code does
  not deliver, a missing AI label, all-ages copy on a product that collects personal data
  (`inferred`), a dead consent banner elsewhere, marketing texts sent in bulk by code to US
  recipients with no recorded consent (`inferred`: the dialling method is not shown).
- 🟢 Readiness and hygiene: the human checks present features make relevant, an undated policy, no
  licence record for shipped assets.
- A state-specific rule (Illinois face or voice data, Washington health data) is 🔴 only with that
  state shown; a US market alone makes it 🟡.
- Not a finding: a rule gated on a size threshold the project has not shown it meets (record a
  skip), and anything about a general-audience product "not asking age".

## Audit checklist (for craft-audit)

`craft-audit` turns this checklist into the scope's `plan.md`. Skip an item whose N-A gate holds,
with a one-line reason. Standalone (no `plan.md`), list skipped or blocked
checks in the reply under "Skipped checks". A finding needs a consequence at the
project's current stage (`workspace.md`, "What counts as a finding").
Applicability: **applies** to a product with end users; **partial** (messaging and data-request
items only) for an internal tool or an API with no end-user UI; **N-A** for libraries, CLIs and
docs repos. Emit findings using craft-audit `workspace.md` → "Canonical findings.md emission
format". Heading:

`## <scopeLabel>-COMP-<NNN> · severity <🔴|🟡|🟢> · status <open|fixed|wontfix (reason)|regressed|fixed (merged into <ID>)>`

Fields under each heading, in order, exactly labelled:
`**What breaks (plain language):**` · `**Technical:**` · `**Fix:**` · `**Fingerprint:**` ·
`**Last-checked:**`, then optional `**Confidence:**` (`verified | inferred | unverified-from-repo`;
absent means `verified`), then optional `**Deployment-state:**` when the fix only counts once it is
live, then optional `**Fix-attempt:**`, written by whoever implements the fix (craft-fix or a
person), never by an audit.
Number NNN per (scope, domain). Rate with the anchors above. One finding per defect,
listing its locations (first five, then a count). Forbidden: `###` headings; `## ID · 🔴 · open`
shorthand; severity or status as body bullets. In `**What breaks**` name the consequence and the
condition ("if you have visitors in the EU…"). Name a rule in `**Technical:**`, with the reference's
verified date, only when its gate is shown or inferred; a contradicted claim needs none. Use the
`class` the reference names; only when none fits, follow `workspace.md`'s fallback. Claims in
one document contradicted by the same cause are one finding that lists each; a claim needing its own
fix or carrying a higher level is separate. End the reply with
"Questions that change the result" and "Seen outside this domain".

Reading rule: open a reference only for an item that applies. Read its opening (down to the Contents list), the sections the item names, its Quick-reject checklist if it has one, and any other section whose heading names something this project has; list the headings with `grep -n '^##' <file>`. A pointer with no § means the whole file. Samples and walkthroughs elsewhere are for building and fixing.
Read a market-named section only with that market shown or inferred.

- [ ] Map features, market, audience and declarations, and record which gates the repo supports →
  `references/applicability.md § Audit`
- [ ] Trackers before consent: for each analytics, ad-pixel, replay, heatmap, error-tracker,
  chat-widget and tag-manager init, check whether it runs only after a stored choice is read. Signal: SDK init
  or script tag outside any consent condition. N-A: no third-party tracker →
  `references/tracking-consent.md § Audit, § US rules, § EU/UK rules`
- [ ] The consent banner is real: it stores the choice, that choice gates the scripts,
  rejecting is as easy to see as accepting and takes no more steps, and the choice can be changed later. N-A: no
  banner and nothing that needs consent → `references/tracking-consent.md § Audit, § EU/UK rules`
- [ ] The browser's opt-out signal (Global Privacy Control) is read and honoured. Gate: an ad
  pixel, a data sale or server-side sharing of personal data with ad or analytics partners
  (conversion APIs, audience uploads), and a state opt-out rule shown to reach the business; gate
  not shown → one line in a related finding. N-A: none of those three →
  `references/tracking-consent.md § Audit, § The browser's opt-out signal, § US rules`
- [ ] Session replay and analytics payloads: inputs masked, no health, payment or precise-location
  values, no video titles tied to an identified viewer sent to an ad platform. N-A: none of
  these SDKs or data types → `references/tracking-consent.md § Audit, § US rules, § EU/UK rules, § What good looks like`
- [ ] Third-party resources on first load: fonts, video and map embeds, captcha and CDN scripts
  fetched from another company before any choice. Signal: `fonts.googleapis.com`, `<iframe>`
  sources, script hosts. Gate: an EU or UK market signal. Without one, remote fonts are still one 🟢 `inferred` finding
  (the host gets visitors' IP addresses; not the 🟡 for an unshown gate); skip the rest →
  `references/tracking-consent.md § Audit, § Third-party resources, § EU/UK rules`
- [ ] Marketing email: sort each send into transactional or marketing; every marketing send has a
  working opt-out (usually a link), a postal address, a suppression check before sending, and a
  consent record where the market needs opt-in; bulk sends to large inbox providers
  carry the one-click unsubscribe header. N-A: no marketing
  sends → `references/messaging.md § Audit, § US and provider rules, § Non-US consent, § Non-US rules, § What good looks like`
- [ ] Texts and calls: recorded consent with time and wording, STOP handling, no marketing inside
  transactional texts. N-A: no SMS or call sender → `references/messaging.md § Audit, § US texts and calls, § US and provider rules`
- [ ] Recurring billing: price, interval, renewal and trial end sit beside the button that takes
  consent; cancelling online is as direct as signing up. Signal: a recurring price ID with a
  pricing or checkout page that omits them; no cancel route or portal link. N-A: no recurring
  charge → `references/checkout-subscriptions.md § Audit, § US rules, § EU/UK rules`
- [ ] Consumer sale shape (order-button wording, withdrawal function, legal notice, tax-inclusive
  prices). Each has its own market and start date: apply only the rows for a
  market the repo shows sales to consumers in. N-A: no EU or UK consumer sales shown →
  `references/checkout-subscriptions.md § Audit, § EU/UK sales, § EU/UK rules`,
  `references/policies-terms.md § Notices`
- [ ] Sales claims the code proves false: a countdown that restarts on reload, a sale with no end
  in the data, hard-coded testimonials or "verified" badges, fees first shown at the last step
  → `references/checkout-subscriptions.md § Audit, § US rules, § EU/UK rules`
- [ ] Agreement to terms: signup or checkout takes an affirmative act next to a link to the terms
  and privacy policy, and records which version was accepted. Signal: terms linked only in the
  footer → `references/policies-terms.md § Audit, § US and store rules, § Changing a policy`
- [ ] Declarations against code: each factual claim in the privacy policy, terms, cookie notice,
  pricing and marketing pages, success messages and confirmations, compared with SDK init
  literals, the third parties initialised and what handlers do → `references/claim-verification.md § Audit`
- [ ] A working route for access and deletion requests exists and is named in the policy. (Deletion
  itself is `craft-security`'s.) A stated
  retention period is one the code enforces (EU or UK gate) →
  `references/policies-terms.md § Audit, § EU/UK notice, § US and store rules, § EU/UK rules`
- [ ] Children: copy, imagery or subject aimed at children, or a known child let in.
  N-A: neither, and no teens, age field or store app → `references/children-sensitive-data.md § Audit, § Children: signals, § US rules, § EU consent age, § EU/UK rules, § Children: what good looks like`
- [ ] Sensitive data: health, face or voice, precise location. Signal: such fields or SDKs with no
  separate consent step or retention limit. N-A: none collected →
  `references/children-sensitive-data.md § Audit, § Sensitive data: signals, § US rules, § Sensitive data: what good looks like`
- [ ] User content shown to others: a takedown contact and policy, a report control, repeat-abuser
  handling, a way to remove content quickly; parts missing together are one finding. N-A: no
  user content visible to other users (private uploads: § US hosting duties only) →
  `references/user-content.md § Audit, § US hosting duties, § US rules, § EU/UK basics, § EU/UK rules, § What good looks like, § Not serving a market`
- [ ] Shipped assets: images, fonts, icons and copied text with no licence record; other
  companies' names or logos used as branding. Signal: files under `public/` or `assets/` with
  no credits or licence file → `references/user-content.md § Shipped assets, § How to word the finding`
- [ ] AI features, each checked separately: the interface says the user is talking to AI; no
  name, persona or copy presents the AI as a licensed professional (doctor, lawyer, vet,
  therapist), which a disclaimer does not undo; generated media is marked where the market
  gate holds; marketing claims about the AI match what the code does. N-A: no AI feature →
  `references/ai-disclosure.md § Audit, § US rules, § EU rules, § What good looks like`
- [ ] Accessibility exposure: whether the product sells to the public or is run by a public body,
  and what the repo shows of an AA effort (craft-ux findings, tests, a statement); an overlay
  widget is not evidence of one. Open barriers become one `accessibility-legal-exposure` finding
  that cites craft-ux IDs, never a copy of each. If craft-ux findings are missing, skip
  with that reason and do not open the reference: this skill does not assess accessibility itself →
  `references/accessibility-exposure.md § Audit, § US rules, § EU/UK rules`
- [ ] Human checks the present features make relevant (copyright agent, sender registration, tax,
  vendor data agreements, data region): one 🟢 `unverified-from-repo` finding that lists them
  all, and a separate finding only for a check rated 🟡 → `references/outside-the-repo.md § Audit`

## Reference index

- `references/applicability.md` — the six traps people quote; which rules reach this product: market, audience, feature and
  size gates, the five owner questions, wording a gated finding
- `references/tracking-consent.md` — cookies, pixels, replay, embeds and fonts, opt-out signals
- `references/messaging.md` — marketing email and SMS: consent, unsubscribe, sender identity
- `references/checkout-subscriptions.md` — renewal disclosures, cancelling, EU and UK sale shape,
  urgency, reviews, fees
- `references/policies-terms.md` — agreement to terms, what a privacy policy has to state, the
  data-request route, legal notices
- `references/claim-verification.md` — the method for comparing a declaration with the code
- `references/children-sensitive-data.md` — child-directed products, age handling, health,
  biometric and location data
- `references/user-content.md` — takedown paths, abuse reports, licence records for shipped assets
- `references/ai-disclosure.md` — saying it is AI, personas, generated media, AI claims
- `references/accessibility-exposure.md` — who is exposed and what counts as evidence of effort
- `references/outside-the-repo.md` — registrations, agreements and tax as human checks
