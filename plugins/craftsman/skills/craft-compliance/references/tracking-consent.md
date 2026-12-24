# Tracking and consent

Cookies, pixels, session replay, embeds and the browser's opt-out signal: when each needs a choice
first, and what the code shows. How to hold a script until consent belongs to `craft-frontend` →
`architecture.md` ("Consent before tracking"); how to delay, mask and sample replay and analytics
belongs to `craft-observability` → `browser-rum.md`; the banner's layout belongs to `craft-ux`.

Verified 2026-12 at the linked page unless marked "reported".

## Contents

- [The browser's opt-out signal](#the-browsers-opt-out-signal)
- [Audit](#audit)
  - [When this applies](#when-this-applies)
  - [What to look for in the code](#what-to-look-for-in-the-code)
  - [How to word the finding](#how-to-word-the-finding)
- [Third-party resources](#third-party-resources)
- [What good looks like](#what-good-looks-like)
- [Human checks](#human-checks)
- [Rules and dates](#rules-and-dates)
- [US rules](#us-rules)
- [EU/UK rules](#euuk-rules)
- [Goes stale first](#goes-stale-first)

## The browser's opt-out signal

Some browsers send a "do not sell or share my data" signal, Global Privacy Control. Ignoring it is a
finding, 🟡, only when all three hold:

1. **A state rule covers the business.** Twelve states require it (listed in "Rules and dates"), mostly
   above a size threshold. Figures and exceptions: `applicability.md`, "Size gates and exemptions".
2. **It sells or shares personal data.** In California, sharing is giving data to another company to target
   ads from activity across different businesses' sites, paid for or not. Pixels that build ad audiences
   (Meta, TikTok, LinkedIn, Google Ads remarketing) can count, as can server-side sends (conversion APIs,
   audience uploads); analytics for the owner's own use is weaker.
3. **It changes nothing.** Either no code reads `Sec-GPC` or `navigator.globalPrivacyControl`, or code reads
   it and the ad tags or the server-side send still share the data. Trace both paths to the send. Use
   `inferred` when a consent tool may handle it in its dashboard.

First gate not shown: no finding of its own. Add one line to the related tracker finding ("some US states
require larger businesses that share data with ad companies to honour the browser's opt-out signal"), or a
skip line in the plan. A banner does not replace the signal. The fix: when it is on, load no ad tags and send
nothing to partners server-side, and save the opt-out to the account.

## Audit

### When this applies

Settle the market with `applicability.md` first. Three different ideas get mixed up here:

- **EU and UK: ask first.** Storing or reading anything on the visitor's device needs consent unless
  it is strictly necessary for what they asked for, or a narrow UK or French exemption fits (below). It
  covers `localStorage`, pixels and SDK identifiers as well as cookies.
- **Most US states: let people opt out**, and only from businesses above a size threshold.
- **US lawsuits: handing a conversation to another company without asking.** No law requires a cookie
  banner across the US, but private claimants use wiretap laws over what visitors type or read.

| Rule | Reaches the product when | Typical pre-revenue app with a few hundred users? |
|---|---|---|
| EU device-storage rule, and the UK version | Non-essential storage or tracking that no exemption below covers, and the EU or UK gate is met. No size exemption | Yes, with an EU or UK signal; otherwise no |
| California wiretap law | A third party receives the content of a Californian's messages, searches, typing or reading without consent. No size threshold. Identifier-only trackers are a separate, weaker case (next table) | Possible. Usually a demand letter |
| US opt-out signal (Global Privacy Control) | A state privacy law covers the business and it sells or shares data; see [its section](#the-browsers-opt-out-signal) | Usually no. Cheap to honour anyway |
| US video-privacy law | Video is part of the product and what an identifiable viewer watched goes to someone else | Only for courses, classes, media |
| US health-data rules | Health information reaches an analytics or ad company | Only if such data exists. No size exemption in Washington |

**Content or identifiers? Decide this before rating a tracker for a US audience.** Courts draw the line case
by case. For an EU or UK audience the split does not matter: both need consent first unless
an exemption below fits.

| | Content reaches another company | Identifiers only |
|---|---|---|
| In the code | Unmasked replay, a vendor's chat, search terms or form values in events, page titles or addresses that say what was read about (`/symptoms/anxiety`) | IP address, cookie or device ID, ordinary page views |
| Who acts | Private claimants, before and after 1 January 2027 | Private claimants until then; from that date only California's Attorney General |
| Rating | 🔴 with a California audience shown (`applicability.md`); 🟡 `inferred` for a US app with no state shown, or for replay that masks all text and inputs | 🟡 at most |

**Exemptions, before any duty:**

- *Strictly necessary:* login session, form-forgery token, cart, a language the visitor picked, load
  balancing, fraud prevention, the stored consent choice itself. Do not flag these. Regulators do not
  extend this to analytics (France's narrow case is next), A/B tests, ads, affiliate tracking or replay.
- *UK and French visitors only:* the site's own statistics, and in the UK adapting how the site looks or
  works. Check the conditions in [EU/UK rules](#euuk-rules) before rating. All met: not a finding. One shown
  to fail (in the UK, no clear notice or no way to object): rate as usual. Only the vendor's reuse of the
  data unknown: 🟡 `inferred`. Advertising is never covered, and visitors from other EU countries need
  their own answer.

### What to look for in the code

**The best single test:** open the site in a clean browser profile, touch nothing, and list the cookies,
storage keys and third-party requests. If the app cannot run, trace the code and mark `inferred`.
`SKILL.md` ("Running a check") says when to ask first.

| Signal | Reading | Confidence |
|---|---|---|
| `<Script>` or SDK init in the root layout with no consent condition: `gtag(`, `googletagmanager.com`, `fbq('init'`, `ttq.load`, `posthog.init`, `clarity.ms/tag`, `static.hotjar.com`, `px.ads.linkedin.com` | Runs before any choice | `verified` when nothing gates it; check wrappers and the consent tool's script-blocking first |
| Server-side conversion calls (`graph.facebook.com/…/events`) that never read the choice | Refusal does not reach the server. Easy to miss | `verified` |
| Pixel in a `<noscript><img>` | Fires with scripts off, so a banner run by scripts cannot stop it | `verified` when the tag is in the HTML the server sends before any stored yes and no content security policy blocks its address, or when you saw the request with scripts off. One that only browser code adds never reaches a visitor with scripts off |
| Tag manager container | What it loads is configured elsewhere. In a 2025 German ruling the tag manager itself needed consent | `inferred` for its contents |
| Mobile SDKs that start on launch: Firebase Analytics and the Facebook SDK collect by default unless switched off in the app's config | Runs before any choice | `inferred` until the config files are read |
| A chat widget on every page | Loads a third party and may store an identifier. A chat the visitor opens is easier to defend | `verified` for the load |

**No banner at all.** When a tracker that needs consent loads and the market gate is met, that is one
finding (trackers before consent) and the banner is part of its fix. With nothing that needs consent,
or no market that asks first, a missing banner is not a finding.

**Error tracking before consent** (EU or UK signal). No regulator statement exempting basic error
reporting was found (December 2026), but it is easier to defend than analytics. Record it only when the
SDK stores something on the device or attaches user details or IP addresses: `inferred`, at most 🟡, naming
the settings that turn those off. Replay is judged as replay: "for debugging" does not exempt it.

**Is the banner real?** Check each separately; teams often get one right and miss the next.

1. The choice is stored, and something reads it before each tracker starts. A banner whose state nothing
   reads is decoration.
2. "Reject" is on the first layer, is as easy to see as "Accept" (a small text link beside a filled
   button is not), and takes no more steps. A "Reject" that only closes the
   banner while scripts keep running is worse than none.
3. No category is ticked in advance, and a refusal is not asked again on every visit.
4. A permanent link reopens the choice. Changing to "no" stops the trackers and clears their identifiers.

A banner that exists and gates nothing tells visitors they have a choice they do not have: 🟡 anywhere,
🔴 where a market that asks first is shown.

**Google Consent Mode is a signal to Google's tags, not consent and not a banner.** In basic mode the
tags stay blocked until the visitor chooses. In advanced mode they load at once and send cookieless
pings even after a refusal. Signs of advanced mode: `gtag.js` always loaded with `denied` defaults. No
regulator or court ruling on advanced mode was found, so write "contested", never "fine" or "unlawful".
A `granted` default for an EU visitor is a clear finding. Microsoft Clarity behaves similarly: without
consent it sets no cookies for EU, UK and Swiss visitors but still loads and collects.

**Session replay, heatmaps, product analytics** (defaults change: confirm against the lockfile's version)

| Tool | Default (vendor docs, December 2026) | Look for |
|---|---|---|
| LogRocket | Captures everything except password fields | `LogRocket.init` with no `dom` options: names, addresses and messages are recorded |
| PostHog | Inputs masked, ordinary page text not masked. Replay needs both the code and the project setting | `maskTextSelector`; whether replay is on is `inferred` |
| Sentry Replay | Sampling is 0 until set; text masked and media blocked | `maskAllText: false`, `blockAllMedia: false` |
| Clarity, Hotjar, FullStory | Partly set in a dashboard | Record `inferred` and ask |

**Sensitive payloads.** Read event names, properties, page titles and URLs, because pixels send those too.

- *Health to ad or analytics companies:* `track('mood_logged', { mood })`, a pixel on `/symptoms/…`.
  Hashing an email does not make it anonymous: the hash exists to match a person. This means a person's
  health: pet, plant, car or game "health" values are not health data for these rules.
- *Video titles with an identified viewer:* an ad pixel on a watch page whose title, URL or
  `content_name` carries the video name. A marketing clip on a home page is a weak case.
- *Payment, message and precise-location values* in replay, autocapture or custom events.

### How to word the finding

- 🔴 `verified`, German pages in the repo: "The Meta pixel and Google Analytics start before visitors
  answer your cookie banner, and pressing Reject does not stop them. For the German customers your
  pricing page is written for, the rule is to ask first. Regulators there do check banners, and
  this is one of the easiest things to see from outside."
- 🔴 `verified`, a studio whose customers come to its Los Angeles address: "LogRocket records every
  visit, including what people type into your intake form, before anyone agrees. People in California can bring claims over
  that, usually starting with a letter asking for money." No state shown, 🟡 `inferred`: "If some visitors
  are in California, which is likely for a US-wide app, ..." (`craft-observability` owns the masking.)
- 🟡 `inferred`, US app: "Google Analytics gives each visitor an ID as soon as a page opens. It does not get
  what people type, so this is the weaker kind of complaint, and from 1 January 2027 only California's
  Attorney General can bring it over a website."
- 🟢 `inferred`, EU or UK signal weak or absent: "Your fonts load from Google, which tells Google each visitor's IP
  address when their browser fetches them. Nothing in the repo shows the app aimed at or used by people in the EU or the UK, or a business run from
  there, so the legal risk today is small. Hosting the
  fonts yourself stops that and removes a complaint people in Germany have made before. Ten minutes."

Do not write: "Illegal Google Fonts: €100 per visitor", "$5,000 per recorded session", or "Consent Mode
v2 is installed, so consent is handled".

**`class` for each finding:** a tracker, chat or replay that starts before the choice, `tracking-before-consent` ·
a banner that stores or gates nothing, or makes refusing harder, `consent-banner-not-wired` · replay or
autocapture recording typed text, `replay-captures-input` · health, payment, location or video-title values
sent out, `sensitive-data-to-third-party` · fonts, embeds or captcha on load,
`third-party-resource-before-choice` · signal above, `opt-out-signal-ignored`.

## Third-party resources

**Third-party resources that send the visitor's IP address** (EU or UK signal needed. Without one, remote
fonts are still one 🟢 `inferred` finding, because the fix takes minutes and the question keeps being
asked; embeds, captcha and CDNs are skipped)

| Resource | Reading |
|---|---|
| `fonts.googleapis.com`, `fonts.gstatic.com`, Typekit, icon kits | The visitor's IP address goes to that company on load. Self-hosting removes the question (Adobe Fonts does not allow it: license the font from its foundry or use an open one) |
| `next/font/google`, an installed `@fontsource/*` package | Self-hosted. **Do not flag** (a `@fontsource` file loaded by URL from a CDN is remote: the row above) |
| YouTube or Maps `<iframe>` | Loads a third party before any click. YouTube's privacy-enhanced domain limits personalisation but is still a call to Google |
| `recaptcha/api.js` in the root layout | An Austrian court is reported to have required consent (2024). Load it only on the form that needs it |
| Script CDNs | Low exposure; list the vendor. Pinning and integrity checks are craft-security's |

**What happened with Google Fonts.** A Munich court awarded one visitor €100 in damages, not a fine, in 2022.
Mass demand letters followed, and in 2023 the same court rejected such claims as abusive. The EU's top court
has the question (C-654/25; no judgment found by December 2026). This skill knows of no US award over fonts (2026-12). Fix it because it
takes minutes, and say so in that tone, also when no EU or UK signal is shown.

## What good looks like

- Nothing non-essential loads until a stored "yes" is read. "Accept" and "Reject" sit side by side.
- A "Privacy choices" link in the footer or settings reopens the choice.
- Replay starts only after opt-in, masks all text and inputs, records a sample, and never runs on checkout,
  health, chat or account screens. France's 2026 recommendation asks for consent for each purpose,
  **including debugging and support**, masking by default, and deletion after a few months.
- Events carry names and counts, not health values, message text or video titles.
- Fonts are self-hosted; video and maps show a local thumbnail until clicked.
- With no market that needs a banner, the cheapest answer is often no ad pixel and no banner.

## Human checks

Each is `unverified-from-repo`, and only when the tool is present: which tags the tag manager container loads;
replay sampling and masking set in the dashboard; whether the consent tool blocks scripts or only shows a
banner, and where; whether the vendor may reuse the data (raises wiretap exposure; `outside-the-repo.md`).

## Rules and dates

## US rules

| Rule | Who acts | Maximum, and what is realistic |
|---|---|---|
| California wiretap law: [section 631](https://california.public.law/codes/penal_code_section_631), damages in [section 637.2](https://california.public.law/codes/penal_code_section_637.2) | Private claimants, often by demand letter; [one sender alone is thought to have sent thousands](https://www.fisherphillips.com/en/insights/insights/did-your-business-get-a-website-privacy-demand-letter-from-vivek-shah) | $5,000 **per violation** or three times actual damages. How violations are counted is disputed, and many federal claims fail |
| US federal [Wiretap Act](https://www.law.cornell.edu/uscode/text/18/2520) | Private claimants | The greater of $100 a day or $10,000, or actual damages; the court decides |
| US [Video Privacy Protection Act](https://www.law.cornell.edu/uscode/text/18/2710) | Private claimants, mostly class actions | At least $2,500 per person. [A 9 December 2026 Supreme Court ruling](https://www.mofo.com/resources/insights/261214-supreme-court-resolves-vppa-consumer) widened who can claim; who counts as a video provider stays open |
| US Health Breach Notification Rule; [Washington health-data law](https://app.leg.wa.gov/RCW/default.aspx?cite=19.373&full=true) | Federal Trade Commission; Washington's Attorney General and private claimants | Federal maximum [$53,088 per violation](https://www.law.cornell.edu/cfr/text/16/1.98). A small fertility app [paid $100,000](https://www.ftc.gov/news-events/news/press-releases/2023/05/ovulation-tracking-app-premom-will-be-barred-sharing-health-data-advertising-under-proposed-ftc), plus $100,000 to states |
| [Global Privacy Control](https://oag.ca.gov/privacy/ccpa/gpc) ([meaning of "share"](https://california.public.law/codes/civil_code_section_1798.140)), for covered businesses in CA, CO, CT, DE, MD, MN, MT, NE, NH, NJ, OR and TX ([comparison](https://fpf.org/wp-content/uploads/2026/12/FPF-2026-Anatomy-of-a-State-Comprehensive-Privacy-Law-Report-R2.pdf)); Vermont from 2028 | State attorneys general; California's privacy agency | California maximum $2,663 per violation ($2,849 from 1 January 2027), more if intentional |
| Vendor behaviour | | [Consent Mode](https://developers.google.com/tag-platform/security/concepts/consent-mode), [Clarity](https://learn.microsoft.com/en-us/clarity/setup-and-installation/consent-management), [LogRocket](https://docs.logrocket.com/reference/dom), [PostHog](https://posthog.com/docs/session-replay/privacy), [Sentry](https://docs.sentry.io/platforms/javascript/session-replay/configuration/), [next/font](https://nextjs.org/docs/app/api-reference/components/font) |

**California from 1 January 2027 (SB 690).** Identifier-only claims use the "pen register" theory (section
638.51). From that date only the Attorney General can bring it over websites and apps, and the change
reaches pending claims in suits filed in the two years before. Private claims under section 631, the content
rule, stay, and so does the $5,000 figure: "SB 690 fixed it" is a myth for replay. The bill text would not
load; two law firms agree ([Morgan Lewis](https://www.morganlewis.com/pubs/2026/10/california-eliminates-private-right-of-action-under-cipas-pen-register-and-trap-and-trace-provision), [Sidley](https://www.sidley.com/en/insights/newsupdates/2026/09/californias-sb-690-clears-the-legislature-what-it-means-for-cipa-website-tracking-claims)).

## EU/UK rules

- *UK, since 5 February 2026:* statistics used only to improve the service, and adapting how the site looks
  or works, need no consent **if** visitors are clearly told, can object simply and free, and the
  statistics go only to someone helping with those improvements. Advertising still needs consent.
- *France:* audience measurement for the publisher alone, producing anonymous statistics, with no
  cross-site tracking and no reuse by the vendor. A tool whose vendor reuses the data does not fit.
- There is no EU-wide analytics exemption in force. A reform is under discussion; do not audit against it.

| Rule | Who acts | Maximum, and what is realistic |
|---|---|---|
| EU [ePrivacy Directive, Article 5(3)](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02002L0058-20091219), read broadly in [2024 guidelines](https://www.edpb.europa.eu/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf) | National regulators; private claims in Germany | Maximum set nationally. France: about a dozen of [38 small-case fines](https://www.cnil.fr/fr/38-sanctions-simplifiees), averaging about €8,000 across all 38, maximum €20,000 each. Netherlands: [about 100 sites warned, some 70% fixed it, two under investigation](https://autoriteitpersoonsgegevens.nl/actueel/ap-onderzoekt-websites-vanwege-misleidende-cookiebanner) |
| Germany: [tag manager ruling, Hanover, March 2025](https://voris.wolterskluwer-online.de/browse/document/230df5cf-d76c-4561-9499-e44445a96f11); [cookie-provider ruling, December 2026](https://www.heise.de/en/news/Court-Cookie-providers-can-be-liable-for-missing-consent-11566582.html) (reported) | Regulator; individuals | The second case involved awards of €1,500, cut to €100, and was sent back |
| UK [cookie rule](https://www.legislation.gov.uk/uksi/2003/2426/regulation/6) and [its exemptions](https://www.legislation.gov.uk/uksi/2003/2426/schedule/A1) | UK data regulator | Maximum reported as £17.5 million or 4% of turnover; no 2026 cookie fine on a small site was found |
| France: [replay recommendation, published 5 November 2026](https://www.cnil.fr/fr/rejeu-de-session-recommandation) ([PDF](https://www.cnil.fr/sites/default/files/2026-11/rejeu_session_recommandation.pdf)); [analytics exemption](https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies-solutions-pour-les-outils-de-mesure-daudience) | French regulator | Guidance. No fine based on the replay text was found |
| Google Fonts: [first ruling](https://www.ihk.de/bergische/recht-und-steuern/wettbewerbsrecht/google-fonts-5646176), [2023 ruling](https://der-betrieb.de/meldungen/google-fonts-abmahnwelle-war-rechtsmissbraeuchlich/), [EU adviser's opinion, 5 November 2026](https://eur-lex.europa.eu/legal-content/DE/TXT/HTML/?uri=CELEX:62025CC0654) (German) | Individuals | €100 in the known case |

## Goes stale first

**Goes stale first:** SB 690 and the California figures (1 January 2027); the EU ruling on IP addresses
(2027); court readings of the video ruling; replay SDK defaults (every major version).
