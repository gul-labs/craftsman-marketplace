# Applicability: which rules reach this product

Read this before any other reference here. It turns what the repo shows into a short list of rules
worth checking, and keeps the rest out of the report. It does not explain the rules themselves:
each gate names the reference that does.

Verified 2026-12 at the linked page unless the row says otherwise.

## Contents

- [Audit](#audit)
  - [The five questions](#the-five-questions)
  - [Market signals](#market-signals)
  - [Audience signals](#audience-signals)
  - [Feature gates](#feature-gates)
  - [Size gates and exemptions](#size-gates-and-exemptions)
  - [Wording a gated finding](#wording-a-gated-finding)
  - [What usually arrives first](#what-usually-arrives-first)
- [What reaches small operators](#what-reaches-small-operators)
- [The six traps people quote](#the-six-traps-people-quote)
- [Rules and dates](#rules-and-dates)

## Audit

### The five questions

When the owner is present, ask these together, once, before opening another reference. In an unattended
run, answer what the repo can answer and list the rest under "Questions that change the result".

1. **Who are the users?** Are any of them, or is the product aimed at, children, patients or schools?
2. **Can users upload or post** anything that another user or the public can see?
3. **Do you text or call people**, for anything other than a code they asked for?
4. **Is there a subscription, or a trial that turns into a paid plan?**
5. **Do you have, or are you looking for, users in the EU, the UK, Illinois or California?**

"We take whoever signs up" is a useful answer to question 5: it means no market is targeted on
purpose, which matters for the EU and UK and does not matter for the Illinois or California rules below.

### Market signals

#### EU and UK: targeting or monitoring, not reachability

The EU's data protection law (GDPR) reaches a business outside the EU in two ways: it offers goods or
services to people there, or it monitors their behaviour there. A site that merely opens in a
European browser is not enough, and neither is a stray European signup. The UK has its own version
with the same two tests. A business established in the EU or UK is covered without either test, so
an EU or UK company address in the footer usually settles the question.

| Seen in the repo | What it shows | What it does not show |
|---|---|---|
| `currency: 'eur'` or `'gbp'`, multi-currency price tables | Prices offered in that market. Strong for a business based elsewhere | That anyone bought |
| `locales/de`, `hreflang="fr"`, translated marketing pages | A language offered beyond the home market. Strong together with prices or shipping | Little alone when the language is also spoken at home (Spanish in a US app) |
| EU or UK codes in `allowed_countries`, EU or UK VAT handling | Sales there are expected | Whether tax was registered |
| Copy such as "for teams across Europe", EU customer quotes, city pages | The market is named. Strong | How many users there are |
| `.de`, `.eu`, `.co.uk` domain; EU or UK phone or address | A signal to weigh with the others | Intent, taken alone |
| Geo-IP branch that treats EU visitors differently, a consent tool set to show "EU only" | The owner knows Europeans visit | That they are targeted; some templates ship this |
| Ad pixels or profiling analytics with no market limit | A possible monitoring argument for EU visitors. Contested: write "arguable" | That GDPR applies |
| US dollars only, English only, no EU shipping or copy | No EU signal in the repo | Traffic, ad targeting and store territories, which live in dashboards |

The signals are weighed together; one weak signal is a question for the owner. The regulators' own
worked examples are good calibration:

- A US news app, dollars only, aimed at the US and used by a tourist in Europe: outside.
- A US city-map app that covers Paris and Rome and shows location-based ads: inside.
- A US health app that EU users record sleep, weight and heart rate in: inside, through monitoring, and
  without any euro prices. This is the case most often missed.

#### United States

| Rule family | Reaches the product when | Typical pre-revenue app with a few hundred users |
|---|---|---|
| State privacy laws (California's CCPA and similar) | Above a size threshold; see "Size gates" | Usually no |
| California's privacy-policy law | It collects personal information online from California residents who use it for personal, family or household purposes. No size threshold | Usually yes, for a consumer app open to the whole US. A business-only product is outside it unless such people use it |
| California's wiretap law | Another company receives the content of what a Californian types or reads, without consent. No size threshold | Possible, if replay, chat or a content-carrying pixel runs. Identifier-only tracking is a weaker case: `tracking-consent.md` |
| Illinois biometrics law | It captures a face, hand or voice print from people in Illinois. No size threshold | Only if the feature exists |
| Washington health-data law | It operates in or targets Washington and holds data tied to someone's health. No size exemption | Only if it holds such data |
| Federal consumer, email and texting rules | It does the thing | Yes, from the first send or sale |

State residence is rarely visible in code. A state list or shipping rule that includes the state, a
place there that customers visit or a stated service area, or the owner's answer counts as shown. A company
address or phone number alone says where the owner is, so it supports only `inferred`. A consumer app open to the
whole US with no such evidence probably has Californians: write that as `inferred`, not `verified`.
A US-dollar site is not evidence of a particular state. English copy and US-dollar prices with no
other market shown do count as the US market shown for federal rules; state rules still need the state.

#### Elsewhere

Canada, Australia, Brazil, India, Switzerland and others have their own rules. With no local currency,
language or marketing in the repo, record nothing. With one, add a line to the `human-checks` finding
(`outside-the-repo.md`): "you sell in X; check the local rules". Do not audit against a law this skill
does not describe.

### Audience signals

| Signal | Reading | Open |
|---|---|---|
| Cartoon characters, "ages 4 to 8", school grades, nursery songs, a store category for kids | Points to a child-directed product. The US test weighs subject, visuals, characters, music, language and where it is advertised | `children-sensitive-data.md` |
| A birth date, age or grade field | The product may learn that a user is a child. Check what happens next | `children-sensitive-data.md` |
| No age question in a general-audience product | Not a finding. US children's privacy law does not require one | none |
| `symptoms`, `mood`, `cycle`, `medication`; HealthKit or Health Connect | Health data, even with no doctor involved | `children-sensitive-data.md`, `tracking-consent.md` |
| Patient records handled for a clinic; clinicians treating through the app; built for and sold to schools | A sector regime. One line, then a lawyer | none |
| Face geometry, face matching, voice prints, speaker identification | Biometrics. A plain photo upload is not a face template | `children-sensitive-data.md` |
| A video catalogue with accounts, plus an ad pixel | Viewing records tied to a person | `tracking-consent.md` |
| Precise or background location | Sensitive in many laws | `children-sensitive-data.md` |

### Feature gates

| Present in the code | Areas switched on |
|---|---|
| Analytics, ad pixel, replay, heatmap, chat widget, tag manager | `tracking-consent.md` |
| Remote fonts, video or map embeds, captcha, scripts from a CDN | `tracking-consent.md`, with an EU or UK signal. Without one, remote fonts only, as one 🟢 finding |
| A newsletter, drip campaign or promotional email | `messaging.md` |
| An SMS or voice provider | `messaging.md`; sender registration in `outside-the-repo.md` |
| A recurring price or a converting trial | `checkout-subscriptions.md` |
| Any checkout, countdown, sale price or testimonial | `checkout-subscriptions.md`; tax in `outside-the-repo.md` |
| Any signup, or any personal data collected | `policies-terms.md`, `claim-verification.md` |
| Uploads, posts, profiles or messages others can see | `user-content.md`; copyright agent in `outside-the-repo.md`. Private uploads only: its child-abuse reporting duty, and the EU basics with an EU signal |
| Images, fonts or logos shipped with the app | `user-content.md` |
| A chatbot, AI persona or generated media | `ai-disclosure.md` |
| Anything sold to the public | `accessibility-exposure.md` |
| A site or app run by a state or local government body, with or without sales (a `.gov` domain; a city, county, public school or agency named as the operator) | `accessibility-exposure.md` |

An installed dependency that is never initialised switches nothing on: find the init, tag or send first.

### Size gates and exemptions

State the exemption first. With no sign that a threshold is met, write a one-line skip, not a finding.

| Rule | Size gate today | From 1 January 2027 |
|---|---|---|
| California privacy law (CCPA) | Any one of: over $26,625,000 yearly revenue; personal information of 100,000 or more consumers or households bought, sold or shared in a year; half of revenue from selling or sharing it | Revenue figure becomes $28,488,750; the other two stay |
| Connecticut | 35,000 consumers a year, **or any sensitive data at all, or any offer of personal data for sale** | No change found |
| Delaware | 35,000 consumers, or 10,000 plus over 20% of revenue from selling data | 10,000, or 5,000 plus over 20% |
| Texas, Nebraska | No number. Businesses that are small under the federal small-business definition are exempt, but may not sell sensitive data without consent | No change found |
| Most other states with such a law | 25,000 to 175,000 consumers a year, with lower numbers for data sellers | Oklahoma (100,000) and Louisiana ($25 million revenue or 75,000) start |
| EU accessibility act | Service businesses with fewer than 10 people **and** either turnover or balance sheet of €2 million or less are exempt. A solo founder's shop or software service is normally outside | Same |
| EU platform rules (Digital Services Act) | Firms under 50 staff and up to €10 million skip transparency reports and most online-platform duties | Same |

**Three ways a tiny app gets caught by a state privacy law:** it holds sensitive data about Connecticut
residents (health, precise location, children, biometrics); it sells sensitive data without consent in
Texas or Nebraska; or its ad pixels "share" visitor data, which counts toward California's 100,000.

**Duties with no size floor**, so "we are tiny" does not answer them:

- US rules on marketing email and texts, children's privacy, deceptive claims, fake reviews and
  removal of intimate images; California's privacy-policy and wiretap laws; Illinois biometrics;
  Washington health data.
- GDPR, the EU and UK device-storage (cookie) rules and consumer-sale rules, once the market gate is met.
- For a host of user content that targets the EU or has many users there: a contact point, a way to
  report illegal content, and a reason given when content is removed.
- The UK Online Safety Act, for services with UK links where users can reach each other. Services where
  users can only comment on or rate the provider's own content are exempt.

### Wording a gated finding

Give the behaviour and the gate separate confidence. The finding carries the weaker of the two.

| Level | Use it when | Model sentence |
|---|---|---|
| `verified` | The code proves the behaviour and the repo shows the gate | "Your German pricing page loads the Meta pixel before the visitor answers the cookie banner. EU rules ask for consent first, and this page is aimed at Germany." 🔴 |
| `inferred` | The behaviour depends on a default or a dashboard, or the market is likely but not shown | "Session replay starts on every visit. If some of those visitors are in California, which is likely for an app open to the whole US, recording them without asking is the pattern behind many demand letters." 🟡 |
| `unverified-from-repo` | The fact lives outside the repo | "Users can upload photos others see. I cannot tell from the code whether a copyright contact is registered with the US Copyright Office. Please check." 🟢 |

Rules for the sentence:

- Put the condition where the owner will read it: "if you have customers in the EU", not a footnote.
- With the gate unknown, the finding is at most 🟡, and the question goes in the return message too.
- Name a rule in `**Technical:**` only when its gate is shown or inferred. A claim the code contradicts
  is a finding with no rule name.
- A state's own rule needs that state shown to be 🔴. A US market alone makes it 🟡 `inferred`.
- Take the `class` from the reference that owns the rule. This file produces no finding of its own.
- With the gate shown to be unmet, write no finding (one exception: remote fonts, which
  `tracking-consent.md § Third-party resources` still reports once at 🟢). In the plan: "Skipped: state privacy thresholds.
  Nothing in the repo suggests 100,000 users or data sales."

Do not write: "GDPR violation: no cookie banner. Fines up to €20 million." It states a verdict,
skips the gate and quotes a ceiling no small operator sees.

### What usually arrives first

Practical blocks need no court and no regulator. Lead with them when they apply.

| Block | Who acts | Trigger visible in code |
|---|---|---|
| Mail filtered to spam or refused | Gmail and other inbox providers | Marketing mail with no way to unsubscribe; for bulk senders, no one-click header (`messaging.md`). Domain authentication sits in DNS, outside the repo |
| Texts to US numbers not delivered | Mobile carriers, through the SMS provider | An ordinary US number used for app texts with no registered campaign |
| App rejected or removed | Apple, Google | Account creation with no in-app deletion; user content with no report and block controls |
| Chargebacks, then a card-network monitoring programme | The customer's bank | Surprise renewals, no online cancel, an unrecognisable charge |

## What reaches small operators

No public dataset ranks legal outcomes for small apps. The order below is the researchers' judgement
from filing counts, regulators' published cases and demand-letter reports. Use it to order findings,
never to quote odds. Every row assumes the feature and the market gate are present.

| | United States | Outside the United States |
|---|---|---|
| 1 | Accessibility suits and demand letters, mostly against online shops: [a vendor](https://info.usablenet.com/2025-year-end-digital-accessibility-lawsuit-report-plain-text) counted 5,114 suits in 2025, 64% against companies under $25 million in revenue | Trackers before consent, or no equal "reject" |
| 2 | Demand letters over trackers, chat and replay under California's wiretap law | German warning letters over checkout: withdrawal and cancel buttons, order-button text, legal notice |
| 3 | Claims over images, fonts and copied text (volume not confirmed) | Unlicensed images, fonts and brand names |
| 4 | Marketing texts without written consent | Marketing email without provable opt-in |
| 5 | Fake urgency, permanent "sales", misleading subject lines | Ignored access or deletion requests, and ignored letters from a regulator |
| 6 | Subscription signup and cancelling defects; chargebacks are the commonest harm | Weak security that turns into a breach |
| 7 | Occasional: late breach notice, face or voice data, health data sent to ad platforms, video titles sent with a pixel, exaggerated AI claims | Fading: remote fonts and embeds. Emerging: session replay. Unclear how often: VAT never registered |
| 8 | Rare but severe: children's data; no takedown or reporting route for user content | Rare but severe: user or adult content with no UK risk assessment or age checks |
| 9 | Rare for a pre-revenue app: state privacy laws | Rare: no EU representative; accessibility for firms over the size gate |

Realistic scale: France's fast-track procedure for smaller cases issued 38 fines from June to October
2026, €302,800 in total, or about €8,000 each. Its maximum is €20,000 per case. The headline GDPR
maximum (€20 million or 4% of turnover, whichever is higher) is not what these cases look like.

## The six traps people quote

A list that circulates among people who build apps with AI tools (seen December 2026) names six ways an
app "gets sued before its first sale", each with a figure "per" child, visitor, session, email or image.
Every item points at a real rule, and every figure is a maximum, an amount per violation that a claimant
still has to win, or one court's award. When someone
asks "am I exposed to these?", run the checklist items in the last column and word the findings by the
rules of the reference named, which also holds the sources.

| As quoted | What is true | Check with |
|---|---|---|
| Signup never asks an age: $53,000 per child | A general-audience product need not ask. The duty covers personal information collected from a child under 13, and starts when the product is directed to children or the owner actually knows the user is one. The quoted figure rounds the maximum per violation, $53,088, which a federal agency seeks | "Children" item → `children-sensitive-data.md` |
| Google Fonts loaded from Google: €100 per visitor | One Munich court awarded one visitor €100 in 2022 and rejected mass claims in 2023. This skill knows of no US award over fonts (2026-12). Self-host anyway: it takes minutes | "Third-party resources" item → `tracking-consent.md § Third-party resources` |
| Session replay on by default: $5,000 per session | California's wiretap law lets private claimants seek $5,000 per violation, or three times their actual loss if that is more, where a third party reads what a visitor in California types or reads, while it is being sent, without consent. It usually arrives as a demand letter | "Trackers before consent" and "Session replay" items → `tracking-consent.md § US rules` |
| Launch email with no unsubscribe link or postal address: $53,000 per email | In the US, marketing email needs a clear way to opt out that works, and a postal address (other markets: the table in `messaging.md`). This skill checks for an unsubscribe link, the usual way to meet that (a reply address the message names also counts); Gmail and Yahoo also want a one-click unsubscribe header from bulk senders (`messaging.md`). The quoted figure rounds the maximum per email, $53,088, which a federal agency seeks | "Marketing email" item → `messaging.md § US and provider rules` |
| Checkout without renewal terms: the subscription becomes a gift | California wants the terms shown clearly and close to the button that takes consent, and an online way to cancel. The gift wording speaks of goods, customers cannot sue under that law directly, and prosecutors can seek up to $2,500 per violation. Chargebacks are the common harm | "Recurring billing" item → `checkout-subscriptions.md § US rules` |
| No registered copyright agent: $150,000 per image | Registering is not a duty. It is one condition of the defence against claims over what users post, with a notice route that works and a repeat-infringer rule. The figure is the top of statutory damages for a registered work, reached only where the infringement was wilful (the ordinary range: `user-content.md`) | "User content" items → `user-content.md` |

The useful part of the list is the word "per": these rules price a violation, not a business, and the
number of violations can grow with people, messages or works. That is why the severity anchors in
`SKILL.md` rate most of them above one-off defects (remote fonts with no EU or UK signal stay 🟢). It is not
a way to work out a bill. Never multiply a figure by users, visits or emails in a finding: how violations
are counted is itself disputed for session replay, and the fonts award was one visitor's.

## Rules and dates

| Rule | Who enforces | Source |
|---|---|---|
| EU GDPR, Article 3 (reach) | National regulators; individuals can claim damages | [Text](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02016R0679-20160504), [regulators' guidelines with the examples above](https://www.edpb.europa.eu/sites/default/files/files/file1/edpb_guidelines_3_2018_territorial_scope_after_public_consultation_en_1.pdf) |
| UK GDPR, Article 3 | UK data regulator; individuals | [Text](https://www.legislation.gov.uk/eur/2016/679/article/3) |
| French fast-track fines | French regulator (CNIL) | [17 November 2026](https://www.cnil.fr/fr/38-sanctions-simplifiees) |
| California CCPA thresholds and penalties | Attorney General and the state privacy agency. Maximum $2,663 per violation, $7,988 if intentional or involving minors; from 1 January 2027 $2,849 and $8,547 | [Agency table](https://cppa.ca.gov/regulations/cpi_adjustment.html), [definition](https://california.public.law/codes/civil_code_section_1798.140) |
| California privacy-policy law (CalOPPA) | State and local prosecutors. A missing policy counts only after 30 days' notice | [Text](https://california.public.law/codes/business_and_professions_code_section_22575) |
| Other state privacy laws | State attorneys general | [Comparison, December 2026](https://fpf.org/wp-content/uploads/2026/12/FPF-2026-Anatomy-of-a-State-Comprehensive-Privacy-Law-Report-R2.pdf), [Connecticut](https://www.foley.com/insights/publications/2026/07/connecticut-dramatically-expands-its-data-privacy-act-what-businesses-need-to-know-now/), [Delaware](https://www.hunton.com/privacy-and-cybersecurity-law-blog/delaware-expands-state-privacy-law), [new states](https://www.morganlewis.com/pubs/2026/07/new-us-state-consumer-privacy-laws-what-businesses-should-know) (law-firm summaries) |
| Illinois biometrics (BIPA) | Private claimants. $1,000 negligent or $5,000 intentional or reckless, or actual damages if higher; one recovery per person for the same collection method | [Text](https://ilga.gov/Legislation/ILCS/Articles?ActID=3004&ChapterID=57) |
| Washington health data (My Health My Data) | Attorney General and private claimants | [Text](https://app.leg.wa.gov/RCW/default.aspx?cite=19.373&full=true), [state guidance](https://www.atg.wa.gov/protecting-washingtonians-personal-health-data-and-privacy) |
| US children's privacy (COPPA) | Federal Trade Commission and states; no private claims | [Guidance](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions), [test](https://www.law.cornell.edu/cfr/text/16/312.2) |
| EU accessibility act | National authorities | [Text](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L0882), Articles 3(23) and 4(5) |
| EU Digital Services Act | National coordinators | [Text](https://eur-lex.europa.eu/eli/reg/2022/2065/oj/eng), Articles 11 to 19 |
| UK Online Safety Act | UK communications regulator | [Reach](https://www.legislation.gov.uk/ukpga/2023/50/section/4), [exemptions](https://www.legislation.gov.uk/ukpga/2023/50/schedule/1) |
| Inbox, carrier and store rules | The provider | [Gmail](https://support.google.com/a/answer/81126), [Twilio](https://www.twilio.com/docs/api/errors/30034), [Apple](https://developer.apple.com/app-store/review/guidelines/), [Google Play](https://support.google.com/googleplay/android-developer/answer/13327111), [dispute monitoring](https://docs.stripe.com/disputes/monitoring-programs) |

**Goes stale first**

- 1 January 2027: California and Delaware figures change; Oklahoma and Louisiana start.
- 1 May 2027: Alabama starts. 1 January 2028: Vermont. Re-check any threshold before relying on it.
