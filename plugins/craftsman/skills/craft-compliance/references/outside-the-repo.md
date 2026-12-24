# Outside the repo: the human checks

Registrations, agreements, tax and advice: facts no code search can settle. This file says which feature
makes each one worth raising, where the owner looks, what it costs, and who can confirm it. The rules
behind the features live in their own references.

Verified 2026-12 at the linked page unless marked "reported".

Do not state that a registration or contract is missing. The repo cannot show that. Write what the code
does, what usually goes with it, and where to look.

- **One 🟢 finding for all of them:** `class=human-checks`, `resource=app-wide`, `**Confidence:**
  unverified-from-repo`. It lists every check the present features open, most urgent first, each with one
  line on why it matters. A "Human checks" item in another reference joins it only when its feature is here.
- **A separate finding only for a check rated 🟡:** the feature is live or about to be (for texts, a send
  script or route is enough) **and** missing the step has an immediate practical cost, such as texts sent
  from an ordinary number with no sign of sender registration (`unconfirmed-sender-registration`) or euro
  prices charged directly
  (`unconfirmed-vat-registration`). Leave it out of the list. Never 🔴.

## Contents

- [Audit](#audit)
  - [When this applies](#when-this-applies)
  - [How to record a check](#how-to-record-a-check)
  - [The checks](#the-checks)
  - [Notes on the rows that go wrong](#notes-on-the-rows-that-go-wrong)
  - [How to word the finding](#how-to-word-the-finding)
  - [Not worth raising](#not-worth-raising)
- [Rules and dates](#rules-and-dates)

## Audit

### When this applies

Only when a feature in the code makes a row relevant. The left column of the table is the gate. With no
matching feature, write nothing: no finding, no "consider also", no generic launch list. An owner who
receives ten checks that do not concern their product will skip the one that does.

### How to record a check

- **Order:** what stops the product or costs money now, then what protects against a claim, then
  agreements, then readiness.
- `**Technical:**` cites the file and line of the feature that opened each check.
- `**Fix:**` names the place to look for each, and what to do if the answer is no.
- When the owner answers during the run, record the answer and its date beside that check, and do not raise
  it again.
- If the repo holds real evidence (a policy page naming the registered agent, a vendor list with agreement
  dates), say so and ask only for what is left.

### The checks

| Feature in the code | Confirm | Where | Cost | Who confirms | Record as |
|---|---|---|---|---|---|
| **Uploads other users or the public can see** (upload route or storage bucket plus a public page) | A designated copyright agent is registered with the US Copyright Office, and the same contact is on the site | Public search in the [agent directory](https://www.copyright.gov/dmca-directory/) | **$6 until 4 January 2027; $25 from 5 January 2027.** Lapses after three years; amending or renewing costs the same fee | Owner | 🟢 |
| **Texts to US numbers** (`twilio.messages.create`, Telnyx, MessageBird and similar) | The brand and campaign are registered for ordinary 10-digit numbers ("A2P 10DLC"), or a toll-free number is verified | The SMS provider's console, under compliance or regulatory | A brand fee, a campaign review fee and a monthly campaign fee. Usually small, but they change: read the provider's price page | Owner, in the console | 🟡 when a send script or route exists; else 🟢 |
| **Sales to US customers** (checkout, with no tax setting or with an automatic one whose registrations the repo cannot show) | Whether sales tax is due and registered: in the home state first, then any state where sales exceed its threshold | An accountant, or the payment provider's tax monitoring | Accountant's time, or the tax tool's fee | Accountant | 🟢 |
| **Digital sales to EU or UK consumers** (euro or pound prices, EU or UK countries in checkout) | VAT is registered, or a merchant of record or app store accounts for it | The EU's non-Union One Stop Shop; the UK tax authority; the provider's contract | A merchant of record takes a share of each sale. Registering yourself costs filing time | Accountant | 🟡 when those prices are live; else 🟢 |
| **Any vendor that receives personal data** (database, host, email, analytics, error tracking, AI provider, support chat) | A data-processing agreement is in force with each, and the vendor may not reuse the data for itself | Each vendor's legal or trust page and account settings. Some apply automatically; others need a click, a signature or a paid plan | Often free | Owner; lawyer for health or children's data | 🟢, one line naming all vendors |
| **EU or UK market gate met, or health data, with a region set in code or config** (`us-east-1`, a database or host region, a US API host) | Where each store and vendor holds the data, backups and logs included. EU or UK: the privacy policy names each transfer abroad and its safeguard. Health data: whether a contract or customer requires a region | Host, database and vendor settings; each vendor's trust page | Often free | Owner; lawyer for health data | 🟢 |
| **EU or UK market gate met, business established elsewhere** (see `applicability.md`) | A representative is appointed in the EU, and separately in the UK if both are targeted, and named in the privacy policy | A representative service | A yearly fee; get quotes | Lawyer or the service | 🟢 |
| **Health, face or voice, children's, identity-document or bank data stored, or the EU or UK market gate met.** Names and emails alone do not open this row | Someone is named to handle a breach, with contact details for the host, the lawyer and the insurer | A one-page plan the owner writes | An hour | Owner | 🟢 |
| **Published terms with an arbitration clause or liability cap, legal text that covers health or children's data or names another company as the operator, or a feature these references say to refer to a lawyer.** Plain terms do not open this row | A lawyer who knows the market has read them | A lawyer | Ask for a fixed price | Lawyer | 🟢 |
| **Advice people act on (health, legal, money), stored health data, or holding other people's money.** Card payments through a provider, or uploads alone, do not open this row | Cyber and professional liability cover fits what the product does, and what it excludes | An insurance broker | Ask for a quote | Broker | 🟢 |

Two rows depend on other references for what the code itself must do: `user-content.md` for takedown and
reports, `messaging.md` for consent and STOP handling. A registration does not replace either.

### Notes on the rows that go wrong

**Copyright agent.** Registering gives a host one of several conditions for protection against claims over
**users'** uploads. It never covers images the owner put on the site, and a product with no user content
needs none. The fee rises on 5 January 2027, so an owner who needs one saves $19 by filing before then.
Put a reminder in the calendar for the three-year expiry. The usual failure is that nobody renews it.

**Text registration.** This is a carrier rule, not a law, and it bites first: Twilio has blocked
unregistered traffic from ordinary US numbers since September 2023 (its error code is 30034). Approval
takes time, so it belongs on the list before launch day. Verification codes are affected too when they go
out from an ordinary number the owner rents.

**Sales tax.** Many states require a remote seller to register once sales into the state exceed a
threshold, commonly $100,000 a year, and a physical presence counts at any amount, which usually includes
the founder's home state. Whether software is taxable differs by state. For a pre-revenue app the useful
sentence is "ask your accountant about your home state", not a list of fifty.

**VAT.** The common mistake is assuming a small-seller threshold. The EU's €10,000 threshold requires the
seller to be established in a member state, so a US seller owes tax from the first consumer sale. The UK asks
overseas businesses that supply customers there to register whatever their turnover. Sales through an app store or
similar platform are normally accounted for by the platform. A merchant of record (Paddle, or Stripe's
Managed Payments) becomes the seller and handles the tax; an ordinary payment processor does not. In the
code, tell them apart by which product the checkout uses, not by the vendor's name.

**Vendor agreements.** Build the vendor list from dependencies, API hosts and configuration names, then hand
that list to the owner: it is the useful part. Ask about the "use my data to improve the product" setting
as well, because vendor reuse is what weakens the position on replay and chat (`tracking-consent.md`).
If the product handles patient records for a clinic, each vendor needs a specific health-data agreement:
say so in one line and refer to a lawyer.

**Data region.** Choosing an EU region, where that is a settings change, is a cheap improvement, but
record what is set and do not treat a region as settling the transfer question. For US vendors the
EU-US Data Privacy Framework was usable in December 2026 and under challenge. No rule in these
references fixes a region for health data; a clinic's patient records need the agreement above.

**Representative.** Needed only when the product targets or monitors people in that market and has no
establishment there. The exception for occasional, low-risk processing rarely fits a live app with accounts.
A UK address does not serve as the EU representative, or the reverse. Appointing one does not move
responsibility away from the owner. A missing one is rarely pursued alone.

**Breach contact.** Deadlines run in days: 72 hours to the regulator under EU rules unless the breach is
unlikely to harm anyone, and 30 calendar days to affected people in California. The plan needs names, phone
numbers and the first three steps. Whether logs could show who was affected is a `craft-security` check.

**Lawyer's read.** Send the lawyer the vendor list and the claim-against-code findings with the documents.
That turns a general review into a short one. Never describe a draft you wrote as reviewed.

### How to word the finding

- 🟢 `human-checks`: "Three things the code cannot show, most useful first. (1) Sales tax: you charge US
  customers and the checkout sets no tax, so ask your accountant about your home state. (2) Copyright contact:
  users upload photos anyone can see, and a contact registered with the US Copyright Office is one
  condition of a defence for hosts; search your company name in the public directory. It costs $6, or
  $25 from 5 January 2027. (3) Vendor agreements: Supabase, Resend and OpenAI receive customer data, so
  check that each has a data agreement in force."
- 🟡 "Your app sends appointment reminders by text to US numbers. Carriers block texts from unregistered
  numbers, so customers would get nothing. Check in your Twilio console that your campaign shows as
  approved before launch."
- 🟡 "Your checkout shows euro prices to consumers and charges them through your own Stripe account. VAT is
  usually due from the first of those sales. Ask an accountant whether you are registered, or consider a
  provider that acts as the seller."

Do not write: "You have no DMCA agent: $150,000 per image", "You are not registered for VAT", or a
"compliance checklist" of every row above.

### Not worth raising

- An agent for a site where only the owner publishes.
- A representative or VAT for a dollars-only product with no EU or UK signal.
- Text registration when the only SMS dependency is unused.
- Size-gated audits, officers and certifications the project has not shown it needs. If the site
  **claims** one ("SOC 2 certified"), that is `claim-verification.md`.

## Rules and dates

| Rule | Who acts | Consequence, and source |
|---|---|---|
| US copyright safe harbour for hosts | Copyright owners | Without it the host loses a defence; the owner must still prove the claim. [Law](https://www.law.cornell.edu/uscode/text/17/512), [fee rule effective 5 January 2027](https://www.govinfo.gov/content/pkg/FR-2026-11-18/html/2026-23415.htm), [current fee and expiry](https://www.copyright.gov/dmca-directory/faq.html) |
| Carrier registration for US texts | Carriers, through the provider | Messages blocked. [Error 30034](https://www.twilio.com/docs/api/errors/30034), [blocking notice](https://www.twilio.com/en-us/changelog/-u-s--a2p-10dlc--full-blocking-of-traffic-sent-from-unregistered), [prices](https://www.twilio.com/en-us/sms/pricing/us) |
| US state sales tax | State tax agencies | Back tax, and possibly interest and penalties. [State thresholds](https://www.streamlinedsalestax.org/for-businesses/remote-seller-faqs/remote-seller-state-guidance) |
| EU VAT on digital services | National tax authorities | [Registration for sellers outside the EU](https://vat-one-stop-shop.ec.europa.eu/one-stop-shop/register-oss_en), [guide with the threshold conditions](https://vat-one-stop-shop.ec.europa.eu/document/download/55f4ec9d-83e6-4942-9e8d-11d44c243087_en?filename=OSS+Guidelines_revised_1Jan2027_0.pdf). No figures on small foreign sellers were found |
| UK VAT | UK tax authority | [Overseas sellers register at any turnover](https://www.gov.uk/register-for-vat); [platform sales](https://www.gov.uk/guidance/the-vat-rules-if-you-supply-digital-services-to-private-consumers) |
| Merchant of record | The provider's contract | [Stripe Managed Payments](https://docs.stripe.com/payments/managed-payments), [Paddle](https://www.paddle.com/help/sell/tax/how-paddle-handles-vat-on-your-behalf) |
| EU processor contracts, representative and breach notice (GDPR Articles 28, 27 and 33) | National regulators | Maximum €10 million or 2% of turnover, whichever is higher; rarely the starting point for a small firm. [Text](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02016R0679-20160504) |
| UK representative | UK data regulator | [Text](https://www.legislation.gov.uk/eur/2016/679/article/27) |
| California breach notice | Attorney General; affected residents | [30 calendar days](https://california.public.law/codes/civil_code_section_1798.82). Other states differ |

**Goes stale first:** the copyright agent fee on 5 January 2027 (delete the $6 figure after that date);
text registration prices; state sales-tax thresholds; app-store and platform tax rules.
