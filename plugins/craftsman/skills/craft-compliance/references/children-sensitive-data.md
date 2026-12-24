# Children and Sensitive Data

Covers products children use, what a product does when it learns someone's age, and three kinds of
data with their own rules: health, face and voice, precise location. Deletion and storage security
belong to `craft-security`; health text in prompts to `craft-ai`; how trackers are gated to
`tracking-consent.md`.

All verified 2026-12 at the linked source unless the row says otherwise.

Rate 🔴 when the code itself works out that a user is under 13 and goes on collecting personal data with no
verified parental consent and no sign of one of the rule's narrow exceptions
([16 CFR 312.5](https://www.law.cornell.edu/cfr/text/16/312.5)), such as contact details used only to ask the
parent, or a device or cookie ID used only to run the service. A rule that belongs
to one state (Illinois face or voice data, Washington health data) is 🔴 only with that state shown; a US
market alone is 🟡 `inferred`. Name the rule in `**Technical:**` either way. Health data sent to an ad platform
is 🔴 without a particular state: the federal regulator has acted on it. A missing store age signal is 🟡.

## Contents

- [Audit](#audit)
  - [When this applies](#when-this-applies)
  - [How to word the finding](#how-to-word-the-finding)
- [Children: signals](#children-signals)
- [Children: what good looks like](#children-what-good-looks-like)
- [EU consent age](#eu-consent-age)
- [Sensitive data: signals](#sensitive-data-signals)
- [Sensitive data: what good looks like](#sensitive-data-what-good-looks-like)
- [Human checks](#human-checks)
- [Rules and dates](#rules-and-dates)
- [US rules](#us-rules)
- [EU/UK rules](#euuk-rules)
- [Goes stale first](#goes-stale-first)

## Audit

### When this applies

Read the exemptions first. The commonest false finding here is "the signup does not ask age".

| Rule | Reaches a product when | A typical pre-revenue app with a few hundred users? |
|---|---|---|
| US children's privacy rule (COPPA) | It is directed to children under 13, or it actually knows a particular user is under 13. No size floor | General audience, no knowledge of a child: no. A colouring, learning or cartoon-game app: yes, from the first user |
| US state app-store age laws | A mobile app is offered in a store to people in that state. A site used only in a browser is not the target | A mobile app: yes. A web app: normally no |
| EU consent age | It targets the EU, relies on consent, and is offered directly to children | Only with an EU market signal |
| UK children's code | It targets the UK and is likely to be used by under-18s, whatever the terms say | Only with a UK market signal and teen appeal |
| Washington and Nevada health-data laws | It holds data linked to a person's health and serves people in that state. Washington has no size exemption | Only if it logs symptoms, mood, cycles or medication and people in that state use it |
| Illinois biometric law | It captures a face or hand scan, voiceprint, fingerprint or iris scan of someone in Illinois. No size floor | Only if that feature exists and Illinois users do |

A US-dollar or US-wide app does not show any one state: see `applicability.md`, "United States".

The FTC, which enforces COPPA, says in its own FAQ that the rule does not require operators to ask
visitors' ages, and does not require a general-audience service to investigate them. Asking has a
cost: once a user enters a birthdate that makes them 11, the operator knows. An app that stores the
birthdate and carries on is in a worse position than one that never asked. The FTC's complaint
against the Sendit app rests on this: more than 116,000 users had reported an age under 13.

### How to word the finding

> 🔴 "This is a drawing app for young children, and it saves a child's name and email without asking
> a parent. In the US a parent has to agree first, whatever the size of the product. The regulator
> can act on this, and an app store can remove the app."

> 🔴 "The mood screen sends each entry to Meta through the ad pixel. People do not expect that, and
> US regulators have taken action over it, including against a small fertility app. If you have users in
> Washington State, they can also sue you directly."

> 🔴 with a Chicago gym address in the repo, 🟡 `inferred` with no state shown: "Check-in saves a scan of each
> member's face and never asks them to agree. If your members are in Illinois, a state law there, the
> Biometric Information Privacy Act, asks for written agreement first, and they can sue over it themselves."

> 🟡 "Signup asks for a date of birth and saves it, but nothing checks it. If an 11-year-old signs
> up, your records show it, and US children's privacy rules then apply to that account. Either act
> on the date or stop asking for it."

Do not write: "No age verification: COPPA violation, $53,088 per child." A general-audience product
need not ask, and the figure is a maximum per violation. The number of children is one of several
factors a court weighs.

**`class` for each finding:** child-directed or all-ages with no consent flow, `child-audience-no-age-handling` ·
an age stored but not acted on, `child-age-not-acted-on` · `store-age-signal-not-requested` · sensitive values
sent to an ad or analytics company, `sensitive-data-to-third-party` · `biometric-capture-no-consent` · other
sensitive data with no consent step or time limit, `sensitive-data-no-consent-step`.

## Children: signals

**Is the product directed to children?** The rule lists the factors. No single one decides it, so
report the group you found, with file and line.

| Factor in the rule | Where it shows in a repo |
|---|---|
| Subject matter, activities, incentives | Copy such as "kids", "ages 6 to 12", "grade 3"; stickers, virtual pets, star rewards |
| Visual content, animated characters, age of models | Mascots, cartoon art, photos of children used as the user |
| Language and audio | Very simple sentences, nursery music, read-aloud mode |
| Advertising that promotes it or appears in it | Ad copy or keywords aimed at children; toy and game ad categories |
| Evidence of the audience | A store category of "Kids" in Fastlane metadata, a pitch deck or README that says "for children" |

A tool for parents or teachers that mentions children is aimed at adults. Check who holds the
account and who types.

**Where the line falls,** when personal data is collected: child-directed by the factors above with no
parental-consent flow is 🔴, unless all it collects fits the exceptions at the top of this file.
Copy aimed at all ages ("fun for every age") with no clearer sign is 🟡
`inferred`: ask the owner who it is for. A mascot or cartoon art alone is not a clearer sign. A general audience is not a finding.

**What does it do with age?**

| Signal | Reading |
|---|---|
| No age field in a general-audience product | Not a finding. Record "no issue seen in the code" |
| `dob`, `birthdate`, `birthYear`, `age` or `grade` stored and never compared with 13 | `verified` that nothing acts on it; whether a child has signed up is `unverified-from-repo` |
| Code works out that the user is under 13 and still creates the account, with no parental-consent step first | `verified`. With such a step, check that nothing beyond what it needs is collected before the parent agrees |
| Terms say "13 and over"; nothing in the code acts on a lower age | Not a COPPA finding by itself. With a UK market signal it matters: the regulator fined Imgur's owner £247,590 in February 2026 where under-13s used the service with no age check |
| Child-directed app with no parental-consent route, or with `react-native-fbsdk-next`, AdMob or another ad SDK loading | `verified` for the code |
| Mobile app that never requests the store's age signal: no `DeclaredAgeRange` (Apple), no `com.google.android.play:age-signals` (Google Play) | `verified` for absence; which states it serves is `unverified-from-repo` |
| A hard-coded `13` in an app with EU locales | `verified`; the EU ages differ by country, see below |

## Children: what good looks like

**General audience, no reason to ask age.** Do not ask. State the minimum age in the terms, and
delete the account and its data if a parent or the child tells you.

**General audience that asks age.** Ask neutrally and act on the answer on the server: collect
nothing else first, block, and keep nothing about the child.

**Child-directed.** A verified parent's consent before any personal data is collected, a notice to
the parent, no behavioural advertising, a written retention policy and a written security programme.
If children are one audience but not the main one, the FTC calls the service "mixed audience": it
may ask age, but may not turn children away altogether. This case needs a lawyer before launch.

**A neutral age screen** lets people enter month and year of birth freely, does not say what answer
gets them in, and remembers the first answer. These defeat it:

- a checkbox reading "I am 13 or over", or a year list that stops at 13 years ago;
- a default year, or text such as "you must be 13 to continue" next to the field;
- an error that lets the same person go back and type an older year;
- a check that runs only in the browser.

```ts
// TypeScript 5, Node.js server code, no dependencies (run on Node 26, 2026-12)
// Month and year only, so the birthday month itself is ambiguous: treat it as still 12.
// Throws on missing, text or impossible values: a bare calculation answers "not under 13" to some of
// them. Convert form text with Number() first; an empty field becomes 0 and is refused.
export function isUnder13(birthYear: number, birthMonth: number, now = new Date()): boolean {
  if (!Number.isInteger(birthYear) || birthYear < 1900 || birthYear > now.getUTCFullYear() ||
      !Number.isInteger(birthMonth) || birthMonth < 1 || birthMonth > 12) {
    throw new RangeError("Birth year and month are required");
  }
  const months =
    (now.getUTCFullYear() - birthYear) * 12 + (now.getUTCMonth() + 1 - birthMonth);
  return months <= 13 * 12;
}
// If it throws: answer 400 and create no account.
// If true: create no account, store no email or birthdate, and write a short-lived signed cookie
// so that going back and typing an older year does not reopen the form.
```

**Mobile apps.** Request the store's signal on first launch, keep only the age bracket, and switch
off advertising and optional tracking for minors. A signal of "under 13" gives you the knowledge
described above, so the block or parental-consent path has to exist before the signal is read.

## EU consent age

**EU consent age.** Default to 16 for the EU, or keep a per-country map checked by a person. Read in
the national law (linked in "Rules and dates"): Sweden 13; Spain 14; Denmark and France 15; Ireland
16. The GDPR default is 16 where a country has set nothing lower. The UK is 13. Published tables
disagree about other countries, so do not fill in the rest from memory.

## Sensitive data: signals

Skip each block whose feature is absent.

**Health.** Tables or enums such as `symptoms`, `mood_entries`, `cycles`, `medications`; HealthKit
or Health Connect permissions. Then follow the values:

- into analytics or ad events, for example `track('mood_logged', { mood })` (`verified`);
- into page addresses that a pixel on the same page reads, such as `/log/anxiety` (`verified` for
  the address, `inferred` for what the pixel sends);
- to a pixel or ad SDK in the root layout, which also runs on the health screens (`verified`).

**Face and voice.** `face-api.js`, MediaPipe face mesh, ARKit face tracking, AWS Rekognition, Azure
Face, liveness SDKs; `diarize: true` or speaker-ID options in a transcription call; columns such as
`face_embedding` or `voice_embedding`. The Illinois definition excludes photographs, so an avatar
upload is not a finding. A stored template derived from the photo may be. A filter that runs on the
device and stores nothing is a weaker case, and courts differ.

**Precise location.** `getCurrentPosition`, `ACCESS_FINE_LOCATION`, background location, latitude
and longitude columns with no expiry, or location sent to an analytics or ad vendor. Geofences
around clinics have their own ban in Washington and Nevada.

**Sector regimes, one line each. Refer to a lawyer.**

- Patient records held for a clinic, insurer or other care provider (HIPAA): refer to a lawyer.
- Pupil records held for a school (FERPA and state student-privacy laws): refer to a lawyer.
- Lending, tax preparation or financial-account data (Gramm-Leach-Bliley rules): refer to a lawyer.

## Sensitive data: what good looks like

- **Health:** no ad pixels anywhere health data is entered or shown; event names without values; a
  separate consent step for anything the feature does not need, and another for sharing; a
  health-data policy linked from the home page; deletion that reaches vendors.
- **Face and voice:** a screen before the camera or microphone opens that says what is captured, why
  and for how long, and stores the user's written agreement; templates deleted on a schedule; the
  retention policy published. Processing on the device removes most of the exposure.
- **Location:** city level unless the feature needs more; ask at the moment of use; expire history.

## Human checks

- Who really uses the product, and whether support mail has revealed child users. The owner knows.
- Whether any users are in Washington, Nevada or Illinois. The owner's analytics or billing shows it.
- Store age rating, category and target states. App Store Connect or Play Console shows them.
- What a face, voice or health vendor keeps. The vendor contract says.

## Rules and dates

## US rules

| Rule | Enforced by | Maximum, and what is realistic |
|---|---|---|
| US children's privacy rule: [16 CFR 312](https://www.law.cornell.edu/cfr/text/16/312.2), [FTC FAQ](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions). The 2025 amendments had to be met by 22 April 2026 | FTC and state attorneys general; individuals cannot sue | Maximum $53,088 per violation ([unchanged for 2026](https://www.federalregister.gov/documents/2026/09/15/2026-18853/civil-penalty-inflation-adjustments)). Small firms' penalties are often suspended for inability to pay (reported) |
| California [Civil Code 1798.500 to 1798.505](https://california.public.law/codes/civil_code_section_1798.501). Not in force today; starts **1 January 2027**. An app downloaded before then, and updated since 1 January 2026, has until 1 July 2027 to request the signal | California Attorney General | Maximum $2,500 (negligent) or $7,500 (intentional) per affected child. Amended by AB 1856 in September 2026; the amended text was not read, so check it |
| Texas app-store law | Texas Attorney General; sources differ on private suits | In effect during an appeal since May 2026, [reported June 2026](https://www.wiley.law/alert-Key-Developments-With-State-App-Store-Accountability-Acts-as-Texas-Act-Takes-Effect) |
| Alabama, Utah, Louisiana app-store laws (same report) | Louisiana: attorney general. Utah: private suits only | Start dates: Alabama **1 January 2027**, Utah 6 May 2027, Louisiana 1 July 2027. Alabama's attorney general has said he will not enforce before his rules take effect, expected no earlier than July 2027 ([reported December 2026](https://aldailynews.com/judge-grants-stay-in-app-store-age-verification-lawsuit-as-marshall-seeks-public-input-on-developing-rules/)) |
| Washington [health-data act, RCW 19.373](https://app.leg.wa.gov/RCW/default.aspx?cite=19.373&full=true) | Attorney general and private claimants | Through the state consumer protection act. One private case found, no ruling |
| Nevada [NRS 603A.400 to 603A.550](https://www.leg.state.nv.us/nrs/nrs-603a.html) | State only; no private suits | No figure confirmed |
| US [health breach rule, 16 CFR 318](https://www.law.cornell.edu/cfr/text/16/318.2): health apps that can draw data from several sources; sharing without permission counts as a breach | FTC | Maximum $53,088 per violation. [Premom](https://www.ftc.gov/news-events/news/press-releases/2023/05/ovulation-tracking-app-premom-will-be-barred-sharing-health-data-advertising-under-proposed-ftc) paid $100,000 plus $100,000 to states; [GoodRx](https://www.ftc.gov/news-events/news/press-releases/2023/02/ftc-enforcement-action-bar-goodrx-sharing-consumers-sensitive-health-info-advertising) $1.5M |
| Illinois [biometric act, 740 ILCS 14](https://www.ilga.gov/legislation/ilcs/ilcs3.asp?ActID=3004&ChapterID=57) | Private claimants, actively | $1,000 (negligent) or $5,000 (intentional or reckless), or actual damages if higher, plus legal fees; one recovery per person for the same collection method |

## EU/UK rules

| Rule | Enforced by | Maximum, and what is realistic |
|---|---|---|
| EU: [GDPR Article 8](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02016R0679-20160504). National ages: [Sweden, chapter 2 section 4](https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/lag-2018218-med-kompletterande-bestammelser_sfs-2018-218/); [Spain, article 7](https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673); [Denmark, section 6](https://www.retsinformation.dk/eli/lta/2024/289) (2024 consolidated text); [France, article 45](https://www.cnil.fr/fr/la-loi-informatique-et-libertes) (regulator's copy); [Ireland, section 31](https://revisedacts.lawreform.ie/eli/2018/act/7/revised/en/html) | National regulators | Maximum €10M or 2% of turnover. No small-firm case on this point was found |
| UK: [consent age 13](https://www.legislation.gov.uk/eur/2016/679/article/8) and the [children's code](https://www.legislation.gov.uk/ukpga/2018/12/section/123) | UK data regulator | Maximum £17.5M or 4% (reported); £247,590 for a mid-size foreign firm |

## Goes stale first

**Goes stale first.** California and Alabama on 1 January 2027; the Texas appeal at any time; Utah
in May and Louisiana and California again in July 2027. Reopen a consent-age link before using it.
State social-media and design-code laws for minors change monthly and are left out here: if the product has
feeds, profiles or streaks and teenagers are a likely audience, say so and refer to a lawyer.
