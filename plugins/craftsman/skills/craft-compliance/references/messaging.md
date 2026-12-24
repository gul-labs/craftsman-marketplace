# Marketing email and texts

This file sorts each message a product sends into transactional or marketing, and says what consent,
sender details and opt-out each kind needs. The suppression list, the unsubscribe endpoint and the
stored consent events are mechanisms owned by `craft-backend` → `references/side-effects.md`; this
file only decides whether they are needed and what their absence costs.

Do not quote a sum per message as what the owner faces.

All verified 2026-12 unless marked.

## Contents

- [Audit](#audit)
  - [When this applies](#when-this-applies)
  - [Transactional or marketing](#transactional-or-marketing)
  - [Consent by market](#consent-by-market)
  - [What to look for in the code](#what-to-look-for-in-the-code)
  - [How to word the finding](#how-to-word-the-finding)
- [US texts and calls](#us-texts-and-calls)
- [Non-US consent](#non-us-consent)
- [What good looks like](#what-good-looks-like)
- [Human checks](#human-checks)
- [Rules and dates](#rules-and-dates)
- [US and provider rules](#us-and-provider-rules)
- [Non-US rules](#non-us-rules)
- [Goes stale first](#goes-stale-first)

## Audit

### When this applies

Not covered: purely transactional mail (receipts, password resets, security alerts). It needs no
unsubscribe link, but still an honest sender and working authentication.

| Rule | Reaches a product when | Typical app with a few hundred users? |
|---|---|---|
| US federal email rule | It sends any commercial email, including to businesses. No size threshold | Yes, from the first newsletter or upsell |
| Inbox providers: basic authentication | It sends any mail to Gmail, Yahoo or Outlook.com | Yes |
| Inbox providers: bulk rules, including the one-click unsubscribe header | Gmail: more than 5,000 messages a day to personal accounts. Yahoo: "bulk" senders, with no number published. Outlook.com: over 5,000 a day, for authentication; an unsubscribe link is only recommended | Rarely, but one launch blast to an imported list can cross it |
| Washington State subject-line rule | The sender knows, or has reason to know, that an address belongs to a Washington resident | Possible with any US consumer list; the best-known suits target large retailers |
| EU, UK, Canada, Australia consent rules | Recipients are there | Yes, if the repo shows that market |
| US texts and calls | It sends marketing texts or calls to US numbers | Yes, from the first campaign |
| Carrier registration | It sends app texts to US numbers from an ordinary ten-digit number | Yes; unregistered traffic is blocked |

Gate signals: a sender SDK plus a promotional template or a send to a list; phone fields and `+1`
formats; locale folders and currencies for the market.

What reaches a small sender first is not a fine. It is mail landing in spam, and password resets go
down with it because they share the domain. Next come provider suspension and complaints. Legal
ceilings come last.

### Transactional or marketing

**Transactional**: completes or confirms something the person already agreed to, reports an account
or subscription change, warns about security, or delivers what they are entitled to.
**Marketing**: promotes a product or service: newsletters, launch news, upsells, win-back mail,
"you left something behind".

Mixing changes the category. Under the US rule a mixed message counts as marketing if the subject
line reads like a promotion, or if the transactional part is not at the start of the body. A receipt
with a small offer below it can stay transactional; "20% off your next plan" with a receipt
underneath does not. That is the US test only: an offer sent to someone in an opt-in market needs
their consent wherever it sits, so the simple answer is to keep offers out of transactional templates.

Two common myths:

- **"One missing link costs $53,088."** That is the maximum per email, sought by a federal agency.
  Recipients cannot sue under the federal act; agencies, state attorneys general and internet access
  providers can.
- **"US email needs opt-in."** The federal rule is opt-out. Opt-in is needed for the markets below,
  and it is still the best protection for deliverability.

### Consent by market

| Market | Before the first marketing email | Existing-customer exception | Proof and opt-out |
|---|---|---|---|
| US | No prior consent. Honest sender and subject, postal address, working opt-out | Not needed | Opt-out works for at least 30 days after sending and is honoured within 10 business days. No login, no fee, no more than one page |

### What to look for in the code

| Signal | What it shows | Confidence |
|---|---|---|
| `resend`, `@sendgrid/mail`, `postmark`, `nodemailer`, `@aws-sdk/client-ses`, `mailchimp`, `loops`, `customerio-node`, `klaviyo` | The product can send; says nothing about what | Discovery only |
| A loop or batch over all users: `findMany` or `select` on users feeding `send`, a cron named `newsletter`, `digest`, `winback`, `promo` | A marketing send, if the template promotes | `verified` after reading the template |
| Template with an offer and no `unsubscribe` link in it or in the shared footer, and no other way to opt out stated in the message (a reply address it names counts) | No opt-out in the code | `verified` for direct sends; `inferred` when the provider can add a footer or link |
| Working unsubscribe link, but no `List-Unsubscribe` headers | A gap only for bulk mail to Gmail or Yahoo. Daily volume not shown: one line in a related finding, or 🟢. Volume shown to be over the line: 🟡 | `verified` for the code; `inferred` for the gate |
| No postal address in the template or shared footer | Missing sender detail | `verified` for direct sends; `inferred` with a provider-side footer |
| Unsubscribe link that leads to `/settings` behind a login | Opt-out needs more than one page visit | `verified` |
| No `suppression`, `unsubscribed_at`, `email_opt_out` or equivalent, or a send path that skips it | People who opted out can be mailed again | `verified` if every path was read; `inferred` when the provider keeps the list |
| No consent column or event (`marketing_consent`, `consented_at`, source, wording version) | Consent cannot be shown | `verified`; matters where opt-in is required |
| Marketing checkbox with `defaultChecked`, or consent folded into the terms line | Not a clear opt-in | `verified` |
| Subject lines with a false deadline ("last day") reused in a recurring job | The subject can be shown untrue | `verified` if the job repeats it |
| `twilio`, `@vonage/server-sdk`, `plivo`, `telnyx`, `@aws-sdk/client-pinpoint-sms-voice-v2` with a promotional body | Marketing texts | `verified` after reading the body |
| No handling of STOP replies | Provider may do it: Twilio handles standard English keywords on long codes by default | `inferred` |
| SPF, DKIM, DMARC, sender registration | DNS and dashboards | `unverified-from-repo` unless DNS is managed in the repo |

### How to word the finding

- 🔴 "The weekly offer email goes to every user and has no way to unsubscribe. People who want out
  press 'spam' instead, and enough of those put your password resets in the spam folder too. US rules
  also require a working opt-out in every marketing email, whatever your size."
- 🟡 `inferred` (US recipients shown or inferred, bulk send in code) "The promo text goes out in bulk to every saved phone number, and nothing records who agreed to
  receive it. Complaints can get your number blocked, and you would have nothing to show that anyone
  said yes. US recipients can also bring claims over marketing texts they did not
  agree to; how strong a claim is depends partly on how the texts were sent."
- 🟡 "Signup adds everyone to the newsletter with a pre-ticked box. If you have users in the EU or
  UK, that box does not count as consent, and only the narrower existing-customer exception could
  cover those emails. The repo does not show whether you have such users."
- 🟢 A line in the `human-checks` finding (`outside-the-repo.md`): "Whether your domain is authenticated
  is set in DNS. Ask whoever manages it to confirm SPF, DKIM and DMARC."

The text-message finding is gated first: US recipients shown or inferred (the US gate in
`applicability.md`) and bulk sending by code, with marketing content and no stored consent. It is 🟡
`inferred`, because the written-consent rule turns on how the messages are dialled and a send to a
stored list does not show that; say that carriers require opt-in whatever the method. 🔴 needs what the
rule covers by name: a recorded or artificial voice, or code that generates the numbers at random or
in sequence. If consent may be kept by the SMS provider or in an imported
list, ask.

Not this: "Your emails violate CAN-SPAM and you are liable for $53,088 each." It gives a verdict,
presents a maximum as a price, and skips the cost that arrives first.

**`class` for each finding:** no working opt-out, `marketing-email-no-unsubscribe` (a missing postal
address in the same mail goes in the same finding; alone it is `marketing-email-no-postal-address`, 🟡, and `inferred` when a value outside the repo could
replace the one you read; a placeholder address counts as none; release notes or news a product sends to its
customers' own subscribers are treated as marketing here (the cautious reading: they promote the customer's
product); the address
in them is the customer's, so the missing piece is a field for it) ·
opted-out people still mailed, `no-suppression-check` · opt-in market with a pre-ticked or unrecorded
choice, `marketing-consent-not-recorded` · bulk mail without the headers,
`no-one-click-unsubscribe-header` · untrue subject, `misleading-subject-line` · texts with no stored
consent, `marketing-text-no-consent` · STOP replies ignored, `marketing-text-no-opt-out`.

## US texts and calls

**US texts and calls.** Written consent is required for marketing sent with an autodialer or a
recorded or artificial voice. An electronic signature counts; the wording names the number and is
not a condition of buying. Whether an ordinary list-sending platform is an autodialer is argued
case by case, so collect written consent anyway. Marketing calls are limited to 8 a.m. to 9 p.m. in
the recipient's time zone; apply the same window to texts.

Since 25 November 2026 an opt-out reply to a marketing text ends all marketing texts and calls from
that sender. A reply to an informational text may be treated as covering that category only. A
sender may name the exclusive ways to opt out if the message states them clearly; otherwise any
reasonable way counts. Opt-outs are honoured within 10 business days at the latest.

## Non-US consent

| Market | Before the first marketing email | Existing-customer exception | Proof and opt-out |
|---|---|---|---|
| EU | Prior opt-in; details are set by each country | Address obtained in a sale; own similar products; free opt-out offered at collection and in every message | The sender must be able to show consent |
| Germany | Prior express opt-in | All of the EU conditions together | Double opt-in (a confirmation email with a link) is not written in the statute; it is the usual way to prove consent |
| UK | Opt-in for individuals, sole traders included | Sale or negotiation for a sale; similar products; easy refusal at collection and in every message | Record who agreed, when, and to what wording |
| Canada | Express consent, or implied consent that expires: up to 2 years for a customer, 6 months after an inquiry | This is what implied consent covers | Sender proves consent. Mailing address plus one more contact, valid 60 days after sending; opt-out within 10 business days |
| Australia | Express consent, or consent inferred from an existing relationship | An existing relationship can support inferred consent | Sender proves consent. Opt-out address works for 30 days and takes effect within 5 business days |

In the EU a free account can count as a "sale" when it promotes a paid tier: the EU court said so in
November 2025 for a publisher's free plan. The opt-out offer at signup is still required, and a bare
waitlist or lead form is a different case. Do not assume the exception covers it.

For Germany, keep the confirmation email as sent, not only timestamps and IP addresses. A
Düsseldorf court reportedly found rows with an address, IP and time not enough in July 2026
(reported; check the source before relying on it).

## What good looks like

- Two send functions, `sendTransactional` and `sendMarketing`. Both skip addresses that hard-bounced, unless
  the provider already does. Only the second one checks consent and marketing opt-outs, adds the footer
  and headers, and accepts promotional templates.
- A separate, unticked marketing checkbox at signup. Store the wording version, source and time.
- A footer with the business name, a valid postal address (a PO box or registered private mailbox
  works in the US) and a visible unsubscribe link that needs no login.
- One-click headers on marketing mail: required only of bulk senders, but two lines to add. Honour
  requests at once: Gmail expects 48 hours, Yahoo 2 days.
- Marketing and transactional mail on different subdomains, so a complaint spike does not take
  password resets with it.
- For texts: a phone consent box separate from email, the opt-out words in the message, and one
  opt-out record shared by every sending path.

```text
# Raw email headers, provider-neutral (RFC 8058), checked 2026-12
List-Unsubscribe: <https://example.com/u/opaque-random-id>
List-Unsubscribe-Post: List-Unsubscribe=One-Click
```

The mail app sends a `POST` with no cookies. The endpoint must act on it without login and must not
answer with a redirect. The message's DKIM signature has to cover both headers.

## Human checks

- Domain authentication and spam rate: whoever runs DNS and the sending account (Google Postmaster
  Tools shows the rate).
- Footer, unsubscribe and STOP settings kept in the provider's dashboard: the account owner.
- Where the list came from. Bought or scraped addresses carry no usable consent: the owner.
- Sender registration for US texts, sole proprietors included: the Twilio or carrier account owner.
- Whether recipients live in Washington, the EU, UK, Canada or Australia: the owner, from billing data.
- Political, debt-collection, health or financial messages: extra rules apply; refer to a lawyer.

## Rules and dates

## US and provider rules

| Rule | Enforced by | Ceiling and realistic picture |
|---|---|---|
| US: CAN-SPAM Act, [15 USC 7704](https://www.law.cornell.edu/uscode/text/15/7704), [16 CFR 316](https://www.law.cornell.edu/cfr/text/16/part-316), [FTC guide](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business) | FTC, other agencies, state attorneys general, access providers | Maximum $53,088 per email |
| [Gmail](https://support.google.com/a/answer/81126), [Yahoo](https://senders.yahooinc.com/best-practices/), [Outlook.com](https://techcommunity.microsoft.com/blog/microsoftdefenderforoffice365blog/strengthening-email-ecosystem/4399730) sender rules; [RFC 8058](https://www.rfc-editor.org/rfc/rfc8058) | The provider | Mail is junked or rejected. Keep spam reports under 0.1%; 0.3% is the line |
| Washington: Commercial Electronic Mail Act, [RCW 19.190.020](https://app.leg.wa.gov/RCW/default.aspx?cite=19.190.020), [.040](https://app.leg.wa.gov/RCW/default.aspx?cite=19.190.040) | Recipients and the state | Since 11 June 2026: $100 per message or actual damages, whichever is greater (was $500). Sender must have known, or fairly be taken to know, the subject was misleading |
| US texts and calls: TCPA, [47 USC 227](https://www.law.cornell.edu/uscode/text/47/227), [47 CFR 64.1200](https://www.law.cornell.edu/cfr/text/47/64.1200) | Recipients, FCC, states | Statutory amount $500 per message or call, maximum three times that if wilful. It depends on how the message was sent: the written-consent rule covers autodialers and recorded or artificial voices, and whether a list-sending platform is an autodialer is argued case by case. Private suits are common and use class actions |
| US opt-out change, [91 FR 67214](https://www.federalregister.gov/documents/2026/10/26/2026-21821/enhancing-the-ability-of-consumers-to-control-the-robocalls) | FCC, recipients | In force since 25 November 2026; replaces the change once planned for 31 January 2027 |
| [Twilio 10DLC registration](https://www.twilio.com/docs/api/errors/30034) | Twilio and carriers | Unregistered messages to US numbers are blocked |

Some US states (Florida, Texas and Oklahoma among them) have their own text-marketing rules
(reported; check the source before relying on it).

## Non-US rules

| Rule | Enforced by | Ceiling and realistic picture |
|---|---|---|
| EU: [ePrivacy Directive](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02002L0058-20091219), Article 13 | National regulators; competitors in some countries | Set nationally. In France, 6 of 38 [small-case sanctions](https://www.cnil.fr/fr/38-sanctions-simplifiees) from June to October 2026 concerned marketing; those cases averaged about €8,000, maximum €20,000 |
| EU: free account as a "sale", [case C-654/23](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:62023CJ0654) | National courts | Interprets the row above |
| Germany: [section 7 UWG](https://www.gesetze-im-internet.de/uwg_2004/__7.html) | Competitors, associations, recipients | Usually a lawyer's letter with costs |
| UK: [PECR regulation 22](https://www.legislation.gov.uk/uksi/2003/2426/regulation/22) | Information Commissioner | Maximum £17.5 million or 4% of worldwide turnover |
| Canada: [anti-spam law](https://ised-isde.canada.ca/site/canada-anti-spam-legislation/en) | CRTC, the telecoms regulator | Maximum CAD 10 million for a business (reported; check the source before relying on it) |
| Australia: [Spam Act 2003](https://www.legislation.gov.au/C2004A01214/latest/text) | ACMA, the communications regulator | Regulator fines and undertakings; large brands have been fined for opt-outs behind a login (reported) |

## Goes stale first

**Goes stale first**

- FCC opt-out rules: replies on further changes close 28 December 2026. Re-check in mid-2027.
- Whether a text is a "call" for do-not-call suits: US appeals courts are reported to disagree.
- Gmail, Yahoo and Outlook.com thresholds: re-read the provider pages every six months.
- The $53,088 figure: re-check each January.
