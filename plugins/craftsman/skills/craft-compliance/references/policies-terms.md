# Terms, privacy policy and data requests

This file covers whether users really agreed to the terms, what a privacy policy and the other legal
pages have to say, and how a person asks for their data. Comparing what a policy claims with what the
code does is `claim-verification.md`. The deletion and export mechanism belongs to `craft-security` →
`references/data-rights.md`; this file checks only that a route exists and is named.

All verified 2026-12 unless marked.

## Contents

- [Audit](#audit)
  - [When this applies](#when-this-applies)
  - [Agreement to terms](#agreement-to-terms)
  - [What the privacy policy has to state](#what-the-privacy-policy-has-to-state)
  - [Access and deletion requests](#access-and-deletion-requests)
  - [What to look for in the code](#what-to-look-for-in-the-code)
  - [How to word the finding](#how-to-word-the-finding)
- [EU/UK notice](#euuk-notice)
- [Notices](#notices)
- [Changing a policy](#changing-a-policy)
- [What good looks like](#what-good-looks-like)
- [Human checks](#human-checks)
- [Rules and dates](#rules-and-dates)
- [US and store rules](#us-and-store-rules)
- [EU/UK rules](#euuk-rules)
- [Goes stale first](#goes-stale-first)

## Audit

### When this applies

No general rule makes a product publish terms of service. A site that collects nothing and sells
nothing needs little here. A sign-up form, contact form or analytics tag is enough to collect data.

| Rule | Reaches a product when | Typical app with a few hundred users? |
|---|---|---|
| US contract formation | It wants its terms to hold: arbitration, refund limits, acceptable use, liability caps | Yes, if it has accounts or takes payment |
| California online privacy policy rule | A commercial site or app collects personal information online from people living in California who use it for personal, family or household purposes. No size threshold | Yes, for almost any US consumer product with a signup. A business-only tool is outside it unless such people use it |
| Promises must be true (US) | It publishes any privacy or security claim | Yes |
| App store rules | It ships through Apple or Google | Yes, if it has a mobile app |
| EU and UK privacy notice and request rules | It targets or monitors people there (see `applicability.md`) | Only if the repo shows it |
| California's larger privacy act (CCPA) | Revenue, record-count or data-sale thresholds are met (see `applicability.md`) | Usually no |
| Germany and Austria legal notice | It runs a business site aimed at those markets | Only if the repo shows it; disputed for operators outside the EU |

What arrives first is practical: an app store rejection, a payment provider or business customer
asking for the policy, or a refund dispute in which the terms turn out never to have been accepted.

### Agreement to terms

Terms bind a user only if the user had a fair chance to see them and did something that clearly meant
"I agree". US courts look at the actual screen. From strongest to weakest:

1. An unticked checkbox, "I agree to the Terms", with a visible link, required to continue.
2. A line right beside the button that names it: "By selecting Create account, you agree to the
   Terms". It has to be readable and the link has to look like a link.
3. A vague line far from the button, or one that names a different button from the one on screen.
4. A footer link only. Worth close to nothing as agreement.

Three appeals-court examples show how small the difference is. ClassPass could not enforce its
arbitration clause in 2025 because its sign-in screens did not make agreement clear. JustAnswer lost
the same point that year: users have to be told which action means agreement. In November 2026 an
unpublished ruling refused a screen that said "by clicking below" above several clickable items, with
a button named "Start subscription". So the sentence should use the button's exact words.

**Why it matters.** When agreement fails, the arbitration clause, class-action waiver, no-refund rule
and liability cap can fail with it. **Record which version was accepted**, when, and by which account;
otherwise nobody can show what a user agreed to.

**A copied arbitration clause has a price.** Under the American Arbitration Association's
schedule (checked 2026-12) for 25 or more coordinated consumer claims, the business pays $8,125 to start, and more per
case if the claims proceed. Whether to have the clause is a lawyer's question.

Keep three acts separate: agreeing to the terms, having access to the privacy policy, and consenting
to marketing. In the EU and UK a privacy notice informs; ticking it is not consent to tracking or mail.

### What the privacy policy has to state

**California online privacy policy rule**, the usual minimum for a US product:

- the kinds of personal information collected, and the kinds of third parties it is shared with;
- how a user can review or change their information, if the product offers a way;
- how users are told about material changes, and the date the policy takes effect;
- how the site responds to browser Do Not Track signals, and whether other parties track users
  across sites.

The link belongs on the home page or first significant page and contains the word "privacy". An app
may use another reasonably easy place. Apple also requires a link in the store listing and inside the app.
In an audit with `craft-ux`, a page that lacks a link to a policy that exists is that skill's
`legal-links-missing`, the home page included (owner table, findings format); this skill keeps a missing
policy and the link beside a signup or checkout's act of agreeing.

Two common myths:

- **"We are too small to need a privacy policy."** The California rule has no size threshold.
- **"A longer template is safer."** A false policy is worse than a thin one. A template that promises
  encryption, no sharing or 30-day deletion creates claims the code may contradict. Draft from the
  actual schema and vendor list.

### Access and deletion requests

| Market | Time to answer |
|---|---|
| EU and UK | Within one month. Up to two more months for complex requests, if the person is told within the first month |
| California, only for businesses over the CCPA thresholds | 45 days, with one 45-day extension after notice. A purely online business that deals directly with the person may offer just an email address |
| UK complaints about data handling, since 19 June 2026 | A way to complain, such as a form or address; acknowledge within 30 days; then answer without undue delay |

App stores set their own rule: an app that lets people create an account must let them delete it in the
app. Google Play also requires a web link for deletion requests.

An ignored request is an easy way for a small operator to meet a regulator: one complaint is enough. A
monitored mailbox and a written routine are enough at this size.

### What to look for in the code

| Signal | What it shows | Confidence |
|---|---|---|
| Signup or checkout component with no `terms`, `tos` or `agree` string | No act of agreement | `verified`; `inferred` when a hosted sign-in or checkout page may add it |
| Terms linked only in the footer component | Same | `verified` |
| "By clicking below" or "By continuing" while the button says something else | Weak agreement | `verified` |
| Terms checkbox with `defaultChecked` | No act by the user | `verified` |
| No `terms_version`, `terms_accepted_at` or equivalent in the schema | Agreement cannot be shown later | `verified`; `inferred` if the auth or payment provider stores it |
| No `/terms`, `/privacy` or `/legal` route and no external policy link | Policy missing | `verified`; `unverified-from-repo` if a separate marketing site exists |
| `lastUpdated = new Date()` on the policy page | The date changes daily and proves nothing | `verified` |
| Policy with no date, or with `[Company Name]` or `example.com` | Unfinished template | `verified` |
| Another company named as the operator or contracting party. Naming vendors is normal | Possibly copied | `verified` for the text; `inferred` that it is wrong: it may be the owner's legal entity or parent, so ask |
| No email or form for privacy requests in the policy | No route | `verified`; whether the mailbox is read is `unverified-from-repo` |
| Mobile app with signup and no way to start deletion inside it (a settings control or a link straight to the deletion page counts) | Likely store rejection | `verified` |
| `locales/de` or `.de` domain with no `/impressum` route | Legal notice missing where the market is shown | `verified` for the absence, `inferred` for the duty |

### How to word the finding

- 🟡 "Your terms are linked only in the footer, and signup never asks anyone to agree. If a customer
  disputes a charge or sues, your no-refund rule and arbitration clause may not count."
- 🟡 "The app collects names and emails but has no privacy policy. If any users live in California, a
  policy is required whatever your size, and app stores and payment providers ask for one too."
- 🟢 "The privacy policy has no effective date. Add one, and keep old versions, so you can show what
  applied when someone signed up."

A policy claim that the code contradicts is rated from `claim-verification.md`, not here.

Not this: "Your terms are invalid and the site is not GDPR compliant." The first is for a court; the
second is a verdict with no market shown.

**`class` for each finding:** no clear act of agreement, or no terms page at all, `no-terms-acceptance` (🟡, or 🟢 where
nothing is sold; an unrecorded version goes in the same finding; alone it is `terms-version-not-recorded`) · no policy at all, `no-privacy-policy` (it
covers the missing request route too) · a policy that leaves out something its market asks for,
`policy-missing-required-statement` (🟡; a missing date goes in the same finding) · a policy with no address for access or deletion,
`no-data-request-route` (a placeholder address counts as none) · only the date missing, `policy-undated` (🟢) · Germany or Austria, `no-legal-notice` · app store rule,
`no-in-app-account-deletion`. A stated retention period nothing enforces is `claim-contradicts-code`.

## EU/UK notice

**EU and UK, when that market is targeted**, the notice adds: who the operator is and how to reach
them; each purpose and its legal ground; recipients; transfers abroad and their safeguard; how long
data is kept; the person's rights, including withdrawing consent and complaining to the regulator;
whether giving the data is required; and any automated decisions with significant effects.

**How long data may be kept.** EU and UK data law (when that market is targeted) sets no number of
days: the operator picks a period for each purpose, can justify it, and states it in the notice. So
ask what the period is, then check that the code enforces it: soft delete with no purge job, or logs,
uploads and AI prompts with no expiry, contradict any period stated. Tax and legal-claim records can
be kept despite a deletion request. Children's and biometric data carry their own retention rules:
`children-sensitive-data.md`. The purge job itself is a mechanism for `craft-db`.

## Notices

**Cookie notice.** When the product sets cookies or similar storage that need consent, the page names
each tool, its purpose, its lifetime and how to change the choice. When consent is needed, and how the
banner has to work, is in `tracking-consent.md`. A notice does not replace the choice.

**Legal notice (Impressum).** A business site aimed at Germany shows, on a page that is easy to find
from everywhere: name and street address, legal form and representative, an email address and another
fast contact, the register number and the VAT or business number if they exist. Austria has a similar
rule. For operators outside the EU, sources conflict: German commentary says a site aimed at German
customers needs one, and an older regional ruling is reported to say the opposite. Report it as
disputed. A US-only site needs none, and this is not a GDPR rule.

## Changing a policy

Date every version and keep the old ones. For a material change to terms, asking for agreement at the
next login is the safest shape. Notice by email plus continued use has been accepted (an unpublished
2026 US ruling), but a user who never returns has not agreed. For privacy, the US regulator has said
that quietly loosening a policy and applying it to data already collected can be deceptive or unfair:
ask first.

## What good looks like

```html
<!-- Plain HTML, HTML Living Standard, checked 2026-12 -->
<label>
  <input type="checkbox" name="accept_terms" required>
  I agree to the <a href="/terms">Terms of Service</a>
</label>
<p>Read how we use your data in the <a href="/privacy">Privacy Policy</a>.</p>
<button type="submit">Create account</button>
```

- Check the box on the server too. Save the account, terms version, time and screen name.
- Links that look like links, in text no smaller or paler than the text around it.
- Social sign-in needs the same line: a "Continue with Google" button skips the form.
- Policy pages stored as versioned files with a fixed effective date.
- One address, such as `privacy@` the product's domain, named in the policy and read by a person.
- Policy or terms text drafted by an assistant is marked as a draft for review.

## Human checks

- Whether the terms suit the business, arbitration included: a lawyer.
- Whether someone reads the privacy mailbox, and how long the last request took: the owner.
- Whether the policy on the live site matches the repo: the owner, or a look at the site.
- Agreements stored in the auth or payment provider: the account owner.
- Whether a legal notice is needed for an operator outside the EU: a lawyer in that market.
- Health, financial, school or children's data: extra notices apply; see `children-sensitive-data.md`
  and refer to a lawyer.

## Rules and dates

## US and store rules

| Rule | Enforced by | Ceiling and realistic picture |
|---|---|---|
| US agreement on screen: [Chabolla v. ClassPass](https://cdn.ca9.uscourts.gov/datastore/opinions/2025/02/27/23-15999.pdf), [Godun v. JustAnswer](https://cdn.ca9.uscourts.gov/datastore/opinions/2025/04/15/24-2095.pdf), [Morrison v. Yippee](https://cdn.ca9.uscourts.gov/datastore/memoranda/2026/11/05/25-7161.pdf); email notice, [Ireland-Gordy v. Tile](https://cdn.ca9.uscourts.gov/datastore/memoranda/2026/03/03/25-403.pdf) | Courts | No fine. The clause does not bind the user |
| [Arbitration fee schedule](https://www.adr.org/media/lvgavfty/2026_consumer-mass-arbitration-feeschedule.pdf) for coordinated claims | Arbitration provider | $8,125 to start; per-case fees follow |
| California online privacy policy rule (CalOPPA), [section 22575](https://california.public.law/codes/business_and_professions_code_section_22575) | State and local prosecutors | For a missing policy, 30 days to post one after notice. Maximum $2,500 per violation. No recent case against a small app was found |
| US: false claims, FTC Act section 5; [FTC on quiet changes](https://www.ftc.gov/policy/advocacy-research/tech-at-ftc/2024/02/ai-other-companies-quietly-changing-your-terms-service-could-be-unfair-or-deceptive) | FTC | Usually an order with long-term duties first, not an automatic fine |
| California CCPA requests, [section 1798.130](https://california.public.law/codes/civil_code_section_1798.130) | State privacy agency, attorney general | Only above the thresholds in `applicability.md`, one of which changes on 1 January 2027 |
| [Apple](https://developer.apple.com/app-store/review/guidelines/) and [Google Play](https://support.google.com/googleplay/android-developer/answer/13327111) account deletion and policy links | The store | Rejection or removal |

## EU/UK rules

| Rule | Enforced by | Ceiling and realistic picture |
|---|---|---|
| EU [GDPR](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02016R0679-20160504), Articles 12 to 14 | National data regulators | Maximum €20 million or 4% of worldwide turnover. French [small-case sanctions](https://www.cnil.fr/fr/38-sanctions-simplifiees) averaged about €8,000 in June to October 2026, maximum €20,000 |
| UK complaints route, [section 164A](https://www.legislation.gov.uk/ukpga/2018/12/section/164A) | Information Commissioner | In force since 19 June 2026 |
| Germany: legal notice, [section 5 DDG](https://www.gesetze-im-internet.de/ddg/__5.html), [section 33](https://www.gesetze-im-internet.de/ddg/__33.html) | Competitors, associations, state authorities | Maximum €50,000; a lawyer's letter is the usual form |

## Goes stale first

**Goes stale first**

- US rulings on sign-up screens: new ones arrive every few months. Re-check every six months.
- Store guidelines: re-read before each app submission.
- The CCPA revenue threshold: changes on 1 January 2027; the figures are in `applicability.md`.
- The arbitration fee schedule: re-check each January.
