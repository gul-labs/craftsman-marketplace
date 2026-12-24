# User Content and Shipped Assets

Two separate risks. First, what users post, upload or message to each other: who can complain, and
how the product takes things down. Second, what the owner ships: images, fonts, icons, copied text
and other companies' names. Deletion jobs belong to `craft-backend`, upload security to
`craft-security`. Open-source licence checks are in `craft-security` → `references/supply-chain.md`.

All verified 2026-12 at the linked source unless the row says otherwise.

The report route, copyright contact and removal action are one mechanism: when more than one is missing,
write one finding, under the first of those three classes that applies, listing what is absent.

## Contents

- [Audit](#audit)
  - [When this applies](#when-this-applies)
  - [What to look for in the code](#what-to-look-for-in-the-code)
- [How to word the finding](#how-to-word-the-finding)
- [What good looks like](#what-good-looks-like)
- [US hosting duties](#us-hosting-duties)
- [EU/UK basics](#euuk-basics)
- [Not serving a market](#not-serving-a-market)
- [Shipped assets](#shipped-assets)
- [Human checks](#human-checks)
- [Rules and dates](#rules-and-dates)
- [US rules](#us-rules)
- [EU/UK rules](#euuk-rules)
- [Goes stale first](#goes-stale-first)

## Audit

### When this applies

One question decides the first half: **can one user see something another user put in?** Private
files, a user's own avatar shown only to them, and form entries read only by the owner do not count.
If the answer is no, skip to [Shipped assets](#shipped-assets), which applies to every product. Two duties
still reach files that users store privately:

- US child sexual abuse reporting turns on what the operator knows, not on who can see the file. Read that
  paragraph in [US hosting duties](#us-hosting-duties) and use its line in "Human checks"; it is not a
  finding of its own.
- With an EU market signal, the [EU basics](#euuk-basics) cover any service that stores files for its users.
  What is missing is at most one 🟢.

| Rule | Reaches a product when | A typical pre-revenue app with a few hundred users? |
|---|---|---|
| US copyright safe harbour | Users store content that others can see. It is optional protection, not a duty | Yes if users upload images, audio, video or text for others |
| US 48-hour intimate-image removal | The service is open to the public and **mainly** provides a forum for user content (messaging and gaming services can count), or it regularly publishes such images. Exempt: email, and sites made mostly of the owner's own content where comments or chat are incidental. No size floor | A community, gallery or social app with US users: yes. A shop with reviews: normally no |
| US child sexual abuse reporting | The operator learns of such material, in private files too. No duty to scan | Yes once it knows |
| EU content rules (Digital Services Act) | It stores content for users and has a real EU connection: an EU base, many EU users for its size, or EU targeting. Firms under 50 staff and €10M skip the extra platform duties, **not** the basic ones below | Only with an EU market signal |
| UK online-safety rules | Users can meet other users' content, and it has many UK users, targets the UK, or can be used there and poses a material risk of significant harm. Exempt: email-only services, and services where users can only comment on or review the owner's content. No size floor | A UK-facing community or chat: yes. A blog with comments: no |

Code signals: a content table with an author id read by a public or shared route; `posts`,
`comments`, `messages`, `listings`, `gallery`, `profiles`; a "share" link that opens without sign-in.

### What to look for in the code

| Signal | Reading |
|---|---|
| Upload route (`multer`, `formidable`, UploadThing, presigned storage URL, Supabase Storage) plus a public bucket or public gallery page | `verified` that user files are shown to others. If the bucket's setting is in a dashboard, `inferred` |
| No report control: no `report`, `flag` or `abuse` route, table or button | `verified` |
| No takedown address: no `dmca`, `copyright@`, `abuse@` or `/takedown` in pages, footer or terms | `verified` for the repo; a page hosted elsewhere is `unverified-from-repo` |
| A policy names a copyright agent | Registration is `unverified-from-repo`; look the site name up in the public directory below |
| No admin action to hide one item or suspend one account | `verified`. Removal then means editing the database by hand |
| Removal deletes the database row but leaves the file or CDN copy public | `verified` if the delete path never touches storage |
| Nothing records who was warned or removed | `verified`. A repeat-abuser rule cannot be shown to work |
| Reports stored with no email or alert to anyone | `verified`. A 48-hour duty cannot be met by a table nobody reads |
| Direct messages or image chat with no block or report | `verified` |
| Adult content allowed, or not mentioned in the terms, with a UK market signal | `inferred`; see the UK row in [Rules and dates](#rules-and-dates) |

## How to word the finding

Mention the 48-hour rule only after showing both parts of its test in `**Technical:**`: US users (dollar
prices, US copy or address, or the owner's answer), and a public service that is mainly a forum for user
content or regularly publishes such images. Otherwise report only which routes exist in the repo.

> 🔴 test met: "Your app is a public photo community for US users, and there is no way to report a photo and
> no address to write to. A service that mainly hosts other people's posts has to remove an intimate
> image shared without consent within 48 hours of a valid request. Today nobody could make that request."

> 🟡 test not shown: "Customers can add photos that everyone sees. The code has no report button, no abuse
> address and no way to hide a photo except editing the database. If someone posts something harmful, the
> person affected cannot reach you."

> 🟡 "Users can upload images that others see, and the site lists no copyright contact. Someone whose photo
> is posted without permission has nowhere to write, so you may first hear from a lawyer. Please check
> whether a contact is registered with the US Copyright Office; I cannot see that from the code. If none
> is, an optional US defence for hosts may not be available to you. Registering costs $6, or $25 from 5
> January 2027, and is one of several conditions for that defence."

> 🔴 "Three photos on the home page still show an agency's watermark. Photo agencies search for these
> automatically and send bills to small sites. Replace them or buy the licence."

> 🟢 "The repo has no record of where the images and fonts came from. If a letter arrives, you would
> have nothing to show. A short list with sources and receipts settles it."

Use 🔴 for a missing report route only when that test is shown to be met, 🟢 where the content stays
inside one private, invited group (a household, a team), and 🟡 otherwise.

Do not write: "No DMCA agent: you are liable for $150,000 per image." There is no duty to register,
the figure is a maximum for wilful copying of a registered work, and the audit cannot say who would
be responsible. Nor promise that registering keeps a claim away: it is one condition of a defence.

**`class` for each finding:** no way to report, or nobody receives reports, `no-content-report-route` · no public
copyright contact, `no-copyright-contact` (registration itself goes in the `human-checks` finding) · no way
to hide an item or suspend an account, `no-content-removal-action` · assets with no traceable licence,
watermarks included, `asset-licence-unknown` · another company's name or logo, `third-party-brand-used`.

## What good looks like

One small mechanism covers most of these rules. Build it once.

1. **A report control** on every item, and a public page that works without an account. It takes the
   address of the item, the reason, a contact and a statement that the report is made in good faith.
   Add a separate, clearly named choice for intimate images shared without consent.
2. **An alert to a person** for every report, with intimate-image and child-safety reports first.
3. **A quick removal action** that hides the item at once, then removes the stored file and cached
   copies. For intimate images, block identical copies by file hash.
4. **A record**: report, decision, time, account. Tell the reporter it arrived and what was decided.
   Tell the poster what was removed, why, and how to object.
5. **A repeat-abuser rule** in the terms, applied in practice: for example, suspension after three
   upheld reports.
6. **A copyright agent**, registered online with the US Copyright Office and shown on the site.

## US hosting duties

**What the copyright safe harbour does.** It protects against money claims over what *users* post.
It needs all of these: the agent named on the site and in the Copyright Office directory, quick
removal after a proper notice, no ignoring of obvious copying, and a repeat-infringer rule that is
used and told to users. A page that says "DMCA" without the registration does not provide it. The
fee is **$6 today and $25 from 5 January 2027**, and the registration lapses after three years.
Missing it is not an offence. It removes a defence.

**Size of a copyright claim.** Statutory damages are counted per registered work: $750 to $30,000,
and a maximum of $150,000 only when the copying was wilful. A work registered after the copying
began normally gets none in court; at the Copyright Claims Board it can still get up to $7,500 a work
and $15,000 a case ([17 U.S.C. 1504](https://www.law.cornell.edu/uscode/text/17/1504)). "$150,000 per image" is a ceiling, not an expectation.

**Child sexual abuse material.** Someone who finds it does not copy it, forward it or investigate.
The operator reports it to the NCMEC CyberTipline as soon as reasonably possible and preserves the
material and account data for a year. The removal action must therefore hide and preserve, not
erase, for this reason code. If it has already happened, the owner calls a lawyer the same day.

## EU/UK basics

**EU basics, with no size floor.** A contact point for users that is not only a bot, a contact for
authorities, moderation rules in the terms, the report route above, a reason sent to the poster
whenever content is removed or an account suspended, and a report to police about threats to life.
A company with no EU base also has to appoint a representative there.

**UK basics, with no size floor.** A written assessment of the risk of illegal content, another of
whether children are likely to use the service, a way to report and complain, and strong age checks
if adult content is allowed. Refer the owner to the regulator's own online tools and to a lawyer.

## Not serving a market

A small product may choose not to serve a country instead of building for its rules. This is the
owner's decision, so present it as an option.

- What counts is a real block, at sign-up and by country at the edge, plus no local currency,
  language or advertising. A line in the terms with sign-ups still accepted is a claim the code
  contradicts → `claim-verification.md`.
- It limits exposure from then on. A UK regulator cut the fine for one small "nudify" site to
  £50,000, plus £5,000, reflecting a UK block added after the investigation opened (reported).
- It helps little where the rule follows the person harmed, such as intimate-image removal.

## Shipped assets

The safe harbour above never covers what the owner ships. This is also where ordinary small sites
get letters. In a 2026 survey of 335 German online sellers, who chose to take part, 9% had received
a formal warning letter in the past year. Of the letters, 26% were about copyright, mostly image
licences, and about 20% about trade marks.

| Signal | Reading |
|---|---|
| Images in `public/` or `assets/` with no `CREDITS`, `LICENSES`, `ATTRIBUTION` or licence note (a simple mark drawn as SVG code does not count) | `verified` that no record exists; whether a licence exists is `unverified-from-repo` |
| File names or metadata from stock and photo agencies: `shutterstock_`, `gettyimages-`, `istockphoto-`, `AdobeStock_`, `depositphotos_`, or a visible watermark | `verified` for the name. A visible watermark points to an unlicensed preview |
| Image addresses copied from search results, news sites or a competitor | `verified` for the address |
| Commercial font files: Helvetica Neue, Proxima Nova, Gotham, Avenir, Circular, Futura, in `woff2`, `ttf` or `otf` | `verified` that the file ships; the web licence is `unverified-from-repo` |
| Icon sets from a paid tier, such as Font Awesome Pro, in a public repo | `verified` |
| Other companies' logos under "Trusted by", "As seen in" or "Works with" | `verified` for display; permission is `unverified-from-repo` |
| Another company's name in the product name, domain, app title or ad keywords | `verified` |
| Terms or privacy text naming a different company as the operator or contracting party (vendors do not count) | `verified` for the text; `inferred` that it was copied → `policies-terms.md` |

**What good looks like.** A short `ASSETS.md` with one line per image, font and icon set: file,
source, licence, date, receipt location. After asking the owner, replace anything that cannot be
traced with something from a source whose licence is recorded. Openly licensed fonts cost nothing and end
the font question.
Naming another product to say what yours works with is usually acceptable in plain text. Its logo,
its colours or its name inside yours is what draws letters.

## Human checks

- Is the agent registered and current? Search the [public directory](https://www.copyright.gov/dmca-directory/).
  Every name the product uses should be listed. Registration needs a street address, not a PO box.
- Who reads the report inbox at weekends? The owner.
- If users can upload files, private ones included: who would report child sexual abuse material, and can
  the file and account data be hidden and preserved instead of deleted? The owner.
- Were images, fonts and logos licensed or permitted? The owner's receipts and emails.
- Has a letter arrived? It goes to a lawyer before anyone replies, pays or deletes evidence.

## Rules and dates

## US rules

| Rule | Enforced by | Maximum, and what is realistic |
|---|---|---|
| US copyright safe harbour, [17 USC 512](https://www.law.cornell.edu/uscode/text/17/512); [agent rules](https://www.copyright.gov/dmca-directory/faq.html); [fee change](https://www.federalregister.gov/documents/2026/11/18/2026-23415/copyright-office-fees) | Copyright owners | No penalty for not registering |
| US copyright damages, [17 USC 504](https://www.law.cornell.edu/uscode/text/17/504) and [412](https://www.law.cornell.edu/uscode/text/17/412) | Copyright owners, in court or at the [Copyright Claims Board](https://www.ccb.gov/CCB-Statistics-and-FAQs-April-2026.pdf) | Maximum $30,000 per work, $150,000 if wilful. The Board, which is voluntary, is capped at $30,000 a case |
| US intimate images (TAKE IT DOWN Act), [47 USC 223a](https://www.law.cornell.edu/uscode/text/47/223a), [FTC guide](https://www.ftc.gov/business-guidance/resources/complying-take-it-down-act); in force since 19 May 2026 | FTC | Maximum $53,088 per violation. First FTC letters went to large platforms |
| US child sexual abuse reports, [18 USC 2258A](https://www.law.cornell.edu/uscode/text/18/2258A) | US Justice Department | For knowing and wilful failure, maximum $600,000 first time and $850,000 after, for services under 100 million monthly users |

## EU/UK rules

| Rule | Enforced by | Maximum, and what is realistic |
|---|---|---|
| EU [Regulation 2022/2065](https://eur-lex.europa.eu/eli/reg/2022/2065/oj/eng), Articles 11 to 14 and 16 to 18; small-firm exemption in 15 and 19 | National coordinators | Maximum 6% of worldwide turnover. No action found against a small host outside the EU |
| UK [Online Safety Act 2023](https://www.legislation.gov.uk/ukpga/2023/50), sections 4, 9, 12, 20, 35, 81 and Schedules 1 and 13 | Ofcom | Maximum £18M or 10% of worldwide revenue, whichever is greater. The first fines on small sites were £20,000 to £55,000 (reported); far larger ones were reported later in 2026 and were not confirmed here, so read Ofcom's enforcement page |
| Survey of warning letters: [Händlerbund 2026](https://www.haendlerbund.de/de/news/presse/pressemitteilungen/abmahnstudie2026) | Competitors, associations, rights owners | 41% of letters cost €1,001 to €2,000 (reported) |

## Goes stale first

**Goes stale first.** The agent fee on 5 January 2027; first FTC action under the 48-hour rule; UK
Ofcom fines and guidance, monthly; the survey, each year.
