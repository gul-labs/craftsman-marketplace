
# Corporate Governance Sub-Skill

State-parameterized governance doctrine, corporate-document intake, and
document drafting for closely-held corporations and LLCs. For a complete
C-corporation record-book, formation cleanup, annual governance, or “what
documents do we need?” audit, start with `scenarios/corporate-records.md`; this
file supplies only the state-law, intake, and drafting branch it requests.
**Does not file** with agencies or execute documents.

## Contents

- [Why Governance Matters](#why-governance-matters)
- [Scope](#scope)
- [State-Parameterization](#state-parameterization)
- [Preflight (governance audit)](#preflight-governance-audit)
- [Baseline Compliance Checklist (per entity)](#baseline-compliance-checklist-per-entity)
- [Conflicting-Interest Transactions in Owner-Controlled Entities](#conflicting-interest-transactions-in-owner-controlled-entities)
- [Document Intake (post-filing)](#document-intake-post-filing)
- [Authority Chains and Drafting Integrity](#authority-chains-and-drafting-integrity)
- [Document Drafting Patterns](#document-drafting-patterns)
- [Output Files](#output-files)
- [BOI current-rule branch](#boi-current-rule-branch)
- [Corporate-Veil Discipline Audit](#corporate-veil-discipline-audit)
- [Multi-State Compliance](#multi-state-compliance)
- [Red Flags Requiring Counsel Referral](#red-flags-requiring-counsel-referral)
- [Always End With](#always-end-with)

## Why Governance Matters

For a sole-shareholder or closely-held entity, governance is **audit defense**:

1. **Corporate veil protection** — factors courts weigh when piercing (see *Meisel v. M&N Modern Hydraulic Press Co.*, WA Supreme Court, and parallel doctrines in other states): adequate capitalization, separate books and records, corporate formalities observed, no commingling of assets, distinct corporate identity. Miss any, and personal liability is on the table.
2. **IRS audit defense** — contemporaneous resolutions support tax positions: zero-officer-comp decisions, capital contributions, fiscal-year elections, Accountable Plan adoption, §280A rental arrangements, family employment, accumulated earnings rationale.
3. **State and federal compliance** — missed state annual reports can lead to
   delinquency or administrative dissolution. Under FinCEN's final rule
   effective August 14, 2026, U.S.-created entities and U.S. persons are exempt
   from BOI reporting; a foreign-law entity registered in the United States
   requires current-rule analysis. Re-verify at point of use.

## Scope

Per entity, per year:

- Organizational documents (bylaws, operating agreements) — static, reviewed periodically
- Annual shareholder action and any bylaw- or event-required director action
- Board resolutions for material actions (officer comp, capital contributions, major contracts, elections, accumulated earnings rationale)
- State annual report filings (check compliance, draft if missing)
- Historical BOI confirmations, or current foreign-reporting-company analysis when applicable
- Registered agent maintenance
- Separate-books discipline audit (are books actually separate?)

## State-Parameterization

This sub-skill is **state-parameterized**: logic is general; state-specific statutes pulled from the entity's state of formation. Depth varies by state:

- **High-depth support**: WA (RCW 23B for corps, RCW 25.15 for LLCs), DE (DGCL / LLC Act), CA (Corp Code), TX (BOC), NY (BCL), FL (FBCA)
- **General support**: all 50 states — the skill cites general principles and asks the user to confirm against state-specific statute or refers to corporate counsel for final review.

Entity state is read from `entities/<slug>/entity.md` field `state_of_formation`.

## Preflight (governance audit)

Before drafting, audit the entity's current state:

For a C-corporation lifecycle/completeness audit, instantiate the matrix in
`scenarios/corporate-records.md` and use this preflight only for its governance
and intake branches.

1. **Load `entities/<slug>/entity.md`** — legal name, state, formation date, type, officers/directors, shareholders/members, fiscal year.
2. **Inventory `entities/<slug>/corporate/`**:
   - `formation/` — Articles of Incorporation/Organization, bylaws or operating agreement, organizational consent
   - `minutes/` — all meeting minutes on file, by date
   - `resolutions/` — all board resolutions on file
   - `annual-reports/` — state filings, by year
   - `licenses/` — business license, state DOR/B&O registration, BOIR submission confirmation
3. **Identify gaps** against a baseline compliance checklist (below).
4. **Review `workspace-profile/history.md`** for prior audits, dissolutions, amendments, capital events that should have generating documentation.

## Baseline Compliance Checklist (per entity)

### Formation

- [ ] Articles filed with state (copy on file with state filing acknowledgment)
- [ ] Bylaws adopted (C-corp / S-corp) OR operating agreement executed (LLC)
- [ ] Post-effective-date authority chain: incorporator action when required,
      initial-director action, bylaws adoption, officer appointments, and
      actual organizational approvals
- [ ] EIN letter (CP 575) on file
- [ ] S-election acceptance letter (CP 261) if S-corp
- [ ] Certificate issued, or board-authorized uncertificated shares recorded and the formation-state information statement delivered; all required class terms and transfer restrictions are conspicuous (for WA corporations, RCW 23B.06.250–.270)
- [ ] Stock ledger / membership ledger maintained
- [ ] Each issuance has a reconciled closing packet under `corporate/stock-issuances/`; §1202 and §1244 positions are separately tested, not presumed from the presence of records (see `scenarios/stock-issuance.md`)

### Annual (every year the entity is active)

- [ ] Annual shareholder meeting or legally sufficient written consent when
      required by formation-state law and governing documents
- [ ] Director action required by the bylaws or actual corporate decisions;
      do not invent a categorical annual-board-meeting requirement
- [ ] Board resolutions for any material actions taken during year: comp, capital events, new accounts, major contracts, elections
- [ ] State annual report filed (varies: some states biennial; some fee-free)
- [ ] Registered agent fee paid / agent still active
- [ ] Activity-, location-, and account-triggered licenses verified when applicable
- [ ] State/local tax registrations verified when actual activity or account status makes them applicable

### FinCEN BOI (current domestic exemption)

- [ ] Formation jurisdiction established from competent evidence
- [ ] Domestic U.S.-created entity: present duty classified not applicable under
      the current FinCEN final rule; retain prior confirmations as history
- [ ] Foreign-law entity registered in the United States: current applicability,
      exemption, deadlines, and accepted-filing evidence separately verified

### Sole-Shareholder Entities (extra scrutiny)

- [ ] Bank accounts titled in entity name only — no personal commingling
- [ ] Books & records physically/digitally separate from personal
- [ ] Contracts signed in entity name with proper officer title
- [ ] Shareholder-to-entity transactions at arm's length + documented (loans with promissory notes, leases with rental agreements, reimbursements under Accountable Plan)
- [ ] Capital adequately infused (factor in piercing-veil analysis)
- [ ] Required shareholder and director actions truthfully documented; no fictional meetings

## Conflicting-Interest Transactions in Owner-Controlled Entities

Nearly every closely-held governance document this skill drafts approves a
transaction the signer is on both sides of: officer compensation, a shareholder
loan, an Augusta rental, family employment, an intercompany services agreement,
a founder stock purchase. Do not paper these with a disinterested-approval
recital the entity cannot satisfy — and do not assume no safe harbor exists
until the ownership facts show it.

**Test each route independently on the actual facts.** The MBCA-derived
director's-conflicting-interest statutes (WA **RCW 23B.08.700–.730** and state
analogues) offer three **alternatives** — approval by qualified (disinterested)
directors, approval by qualified shares, or fairness to the corporation. They
are disjunctive: the fairness showing is available whether or not an approval
route was available, attempted, or completed (WA **RCW 23B.08.710(2)**).

1. **Qualified directors.** An interested director is not a qualified director
   (WA **RCW 23B.08.720**). Where he is the only director, this route is
   unavailable.
2. **Qualified shares.** Shares entitled to vote may qualify unless, to the
   knowledge of the authorized vote tabulator before the vote, they are
   beneficially owned or their voting is controlled by the conflicted director
   or a related person (WA **RCW 23B.08.730(2)**). Other shares may qualify, but
   their existence alone does not satisfy the route: confirm beneficial
   ownership, voting control, the required notice and disclosure, quorum, and
   the affirmative vote under **RCW 23B.08.730(1)–(4)**. Do not infer any of
   that from record ownership or the stock ledger alone.
3. **Fairness.** Was the transaction fair to the corporation when entered into
   (WA **RCW 23B.08.710(2)(c)**)? Judged on the facts at commitment.

**Delaware is not the same statute and changed in 2025.** Current **DGCL §144**
treats ordinary director/officer conflicts under subsection (a), controlling-
stockholder transactions under (b), and controlling-stockholder going-private
transactions under (c), each with its own conditions. Classify the transaction
before naming a route; do not cite §144(a)(3) generically. The statutory
standard is fairness "as to the corporation and the corporation's stockholders,"
which the legislative history ties to common-law entire fairness.

**What the record should contain**, per transaction and contemporaneously.
These are evidentiary controls, not a recitation of statutory elements — the
fairness route's statutory question is fairness at the time of commitment, and
the express-disclosure conditions belong to the two approval routes:

1. the conflict and the material facts known to the interested actor;
2. the route actually relied on, stated accurately. Do **not** recite that no
   safe harbor was available unless the capitalization and control facts
   establish it — a false recital is worse than none, because it is the record
   the transaction will be defended with;
3. the transaction-specific facts supporting fairness **at the time of
   commitment** — price, terms, alternatives, process, corporate benefit, and
   the comparables or other market evidence actually consulted, not a
   conclusory "the Board finds this fair";
4. the capacity in which each signature is given, where one person acts for two
   entities (sign twice, in each capacity, rather than once for both); and
5. the date the determination was actually made. A later-dated memorandum must
   say it was prepared later and describe the data available at commitment.
   Never date it back.

**LLCs** run on the operating agreement plus the state's duty-of-loyalty
provisions (a self-dealing transaction is typically permitted only if the
agreement authorizes it or the members with knowledge of the material facts
approve it). Verify the current act; do not import corporate conflict statutes.

**A clean conflict record is not a tax result.** Fairness under corporate law
does not establish arm's-length pricing under §482, reasonable compensation
under §162(a)(1), or a bona fide debt. Those are tested separately on their own
authority.

## Document Intake (post-filing)

Trigger and high-level rules live in `SKILL.md` → "Corporate document intake". This section owns the mechanics. State-generic by design — examples cite specific agencies (WA SOS, FinCEN, etc.) only as illustrations; real intake reads the agency name from the document itself.

### When to run

Per `SKILL.md` triggers and its authorization boundary. In short: any of these
requires either (a) the loop when writes are authorized or (b) a read-only
pending-intake/difference report when they are not, followed by the user's
actual request.

1. User signals a filing event ("I filed", "I uploaded", "check records", or names a corporate event).
2. New PDF found under `entities/<slug>/corporate/**` without a `_processed.log` entry.
3. About to answer a standing/compliance question — verify no unprocessed files first.

### Self-healing on backlog when writes are authorized

On entity load, if a corporate subfolder contains PDFs but no `_processed.log`
at all (i.e., the whole subfolder has never been processed, not just one new
file), first check authority. With write authority, batch-process the backlog:
parse each doc → extract data per the schemas below → update `entity.md` → write
the `_processed.log`. For large backlogs, processing may be done folder-by-
folder with the user's consent. In read-only scope, do none of those mutations;
inspect only as permitted and report the pending files plus proposed field
differences.

Rationale: the "never answer standing questions with unprocessed files in the way" rule is self-defeating if the backlog is simply never drained — in practice almost no entity ever accumulates `_processed.log` files, so a rule that only flags the blocking condition but never resolves it permanently blocks all future work on that entity. Flag-then-refuse is not a substitute for flag-then-fix.

### Loop (per unprocessed PDF)

1. **Discover** unprocessed files. For each `entities/<slug>/corporate/<subfolder>/`, list `*.pdf` and compare against `_processed.log`. Any PDF whose filename (canonical or original) does not appear in the log is unprocessed.
2. **Parse** via `pdftotext -layout` (per `parsing.md`). Scanned/image-only PDFs → `pdftoppm -r 300` then OCR.
3. **Identify doctype** from header keywords. Common types and the agency that produces them:
   - State **annual report** (Secretary of State or equivalent registry)
   - **Business license** / combined license / endorsement renewal (state revenue or business-services agency)
   - **BOIR confirmation** (FinCEN — federal, not state)
   - **Statement of change / amendment** (Secretary of State)
   - **Foreign qualification / Certificate of Authority** (Secretary of State of a non-formation state)
   - **Formation document** (Articles, Certificate of Formation, organizational consent)
   - **Resolution / minutes / written consent** (internal, not agency-issued)
   - **Payment receipt** paired with any of the above (matched by work order # or filing ID)
4. **Canonicalize the filename** per `naming.md`:
   - Annual report: `FY<YYYY> - annual report - <state>.pdf`
   - Business license: `FY<YYYY> - license - <jurisdiction>.pdf`
   - BOIR: `<yyyy-mm-dd> - BOIR - <initial|updated>.pdf`
   - Formation: `<yyyy-mm-dd> - <doc>.pdf`
   - Receipts paired with a filing: same base + ` - Payment Receipt.pdf`
   - When the user has already chosen a non-canonical-but-clear name (e.g., `<EntityName> - Filed Annual Report 2026.pdf`), respect it and log the deviation rather than rename — surface the canonical form as a one-line note for the user to optionally adopt.
5. **Place** in the correct subfolder. Move if the user dropped it elsewhere:
   - Annual reports + paired receipts → `corporate/annual-reports/`
   - Business licenses + endorsements → `corporate/licenses/`
   - BOIR confirmation → `corporate/licenses/` (or a dedicated `boir/` if the user prefers)
   - Statements of change, amendments, formation docs → `corporate/formation/`
   - Resolutions and consents → `corporate/resolutions/` or `corporate/minutes/`
6. **Extract metadata** per the schemas below.
7. **Update `entities/<slug>/entity.md` only when writes are authorized**. In
   read-only scope, report the proposed changes without editing or logging:
   - Bump `**Last updated**: <today>` at top.
   - Add or update the relevant section (`## Annual Reports`, `## Business Licenses`, `## BOIR`, `## State Registrations` for one-off filings).
   - Cross-link to the new file path.
   - Update only a public/profile field that the document competently proves.
     A filed governor list does not prove an internal election, officer
     authority, shareholder/member status, issued shares, or ownership.
8. **Append `_processed.log`** in that subfolder (create if missing). Format:
   ```
   <YYYY-MM-DD>  <canonical-or-final-filename>
                 Source filename: <original>
                 <one-line summary with key extracted fields>
   ```
9. **Report** to the user: 1 line per file processed, plus any conflicts surfaced.

### Per-doctype extraction schemas (state-generic)

**State annual report** (any state):
- Filing date / effective date
- Filing reference (work order #, confirmation #, filing #)
- Entity ID (UBI / file # / charter # / SOS #)
- Expiration / next-due date (where state prints it)
- Principal office (street + mailing)
- Registered agent (name + address)
- Governors / directors / managers (entity name vs natural person — note which)
- Public contact info (email, phone) if shown
- Filing fee + payment method

**Business license** (state combined license, city/county endorsement, occupational license):
- Issuing agency
- License number / business ID / UBI
- Issue date and **expiration date**
- Active endorsements (state tax, city/county, industry-specific)
- Trade names listed
- Renewal fee

**FinCEN BOI confirmation** (historical for domestic entities; current only if applicable to a foreign reporting company):
- BOIR ID / submission ID
- Filing date
- Filing type (initial / updated / corrected)
- Reporting company info confirmed (name, EIN, address)
- Count of beneficial owners reported
- Company-applicant fields actually present in the historical/applicable filing

**Statement of change / amendment**:
- What changed (registered agent, address, name, members, managers, etc.)
- Effective date
- Filing fee
- Filing reference

**Foreign qualification / Certificate of Authority**:
- Foreign state
- Effective date
- Foreign-state entity ID
- Registered agent in foreign state

**Formation document** (Articles, Certificate of Formation, organizational consent):
- Filing date
- Entity ID assigned
- Initial registered agent
- Initial governors / directors / incorporator
- Authorized shares (corp) or member info (LLC)

**Payment receipt** (paired with a filing):
- Work order # / filing reference (must match parent filing — pair them)
- Amount
- Card last 4 (never store full PAN)
- Cardholder / payer name
- Payment date

### Anti-drift rules

- **Use filed evidence field by field.** With write authority, update only the
  exact public/profile field the filing proves and surface the diff. Do not
  infer internal authority, ownership, shares, or membership from a public
  registry. In read-only scope, report the proposed diff only. Never overwrite
  source evidence from `entity.md`.
- **Pair receipts with filings.** Two files sharing a work order # / filing reference are a pair — process together, cross-reference each in both `_processed.log` entries.
- **Never silently skip.** If a file's doctype is ambiguous (renewal notice vs filed confirmation, unsigned draft vs executed copy, agency letter vs filer-generated PDF), ask the user before logging. Files that can't be classified stay in place with a note in the user-visible report.
- **Never present stale standing fields as current.** With write authority,
  process first and then answer. In read-only scope, disclose the pending intake
  limitation and proposed differences; do not move, rename, persist parsed
  output, append logs, or update records.
- **State-specific quirks** (UBI vs file # vs charter #, SOS vs business-services agency, combined-license states vs separate-license states) are extraction details, not new schemas. The above list is the universal frame.

## Authority Chains and Drafting Integrity

These rules apply to every consent, minute, certificate, and ratification this
skill drafts or audits. They exist because remediation packages fail review on
the same handful of defects: an authority chain that proves itself, a recital
that describes something that did not happen, and a ratification broad enough
that nobody can say what it ratified.

### 1. Establish the legal existence date first

Before reading a single internal instrument, take the entity's legal existence
date from the filed charter — the **effective** date, which is not necessarily
the submission date and not the date on the formation vendor's cover letter.
Then compare every instrument's execution date **and every date it recites** to
that one. This is the first move of a records audit, not a later cross-check,
because the answer reclassifies whole categories of documents at once.

Anything dated before existence is a **pre-formation instrument**. It is never
valid merely because it is signed, notarized, or sitting in a record book. See
`scenarios/corporate-records.md` Gate 2 for the classification and
`scenarios/pre-formation-binder.md` for the fact pattern this most often
produces.

### 2. Authority chains must be acyclic

Never build a cure whose authority depends on the fact it is supposed to
establish. The three circularities that recur:

- **Disputed shares electing their own validator.** If the only shareholding is
  itself in question, a shareholder election cannot supply the director election
  that will later validate that shareholding. Use the incorporator branch, or a
  court/statutory route, not the shares.
- **A director electing himself.** A person's own director consent is not the
  instrument that makes him a director.
- **A public filing standing in for an internal act.** See rule 3.

State the proven authority order explicitly, source each link to a separate
instrument, and stop when a link is missing rather than inferring it. A chain
with a missing link is `AUTHORITY_HOLD`, not a chain with a small gap.

### 3. A filed document controls only the field it proves

A public filing proves the fact the form asks for and nothing else.

| Document | Proves | Does **not** prove |
|---|---|---|
| Charter / articles | Existence, effective date, name, authorized shares, whatever the articles actually recite | Any internal election, adoption of bylaws, or receipt of consideration |
| Initial report / annual report | What the filed report states and, with an agency acknowledgment, that it was accepted | Current good standing, or that an internal election ever occurred — an officer or governor entry is a **filing**, not board or incorporator action. For standing, obtain the formation state's own status certificate |
| Stock certificate | That a certificate was printed and signed | That shares were validly authorized, issued, or paid for |
| Bank signature card | Who the bank will honour | Who holds the office, or that the board authorized the account |
| EIN letter / CP notice | What the IRS has on record | The entity's start date, tax classification history, or address as a matter of state law |

Carry this as a **"Proves"** column in the evidence inventory. The honest entry
is often "Nothing by itself" or "Nothing until signed", and writing that down is
what stops an inference from being laundered into a fact.

### 4. Execution evidence is weighed, not ranked

Collect and reconcile every source: the signed document, a trusted e-signature
certificate of completion, the notarial record, the delivery record, file
provenance, and native or PDF metadata. Compare them to every recited meeting
time, date, and place.

These sources are **not equally reliable**, and none is categorically "ground
truth". A trusted e-signature completion certificate is strong evidence of when
signatures were applied; ordinary PDF creation and modification timestamps are
weak, because a file can be regenerated and its metadata edited. Authenticity is
a foundation supported by the item, the process that produced it, and the
surrounding circumstances (cf. Fed. R. Evid. 901), not a property a timestamp
confers by itself.

The operative rule: where **authenticated** evidence shows a recited formality
was impossible — a meeting an hour before the envelope that contains its minutes
existed, the same meeting placed in two cities — report the conflict and never
again repeat the recital as fact. Where the evidence is only suggestive, record
it as a discrepancy to resolve. Preserve the document unaltered either way.

Extraction mechanics live in `parsing.md`.

### 5. Recitals must be true, and are a separate defect class from dates

The never-backdate rule reaches signature dates. These rules reach the body:

- **No false WHEREAS.** A recital may not assert a meeting, a quorum, an
  approval, a delivery, or a payment that did not occur.
- **"Approved" means signed.** Never write "on <date> the Board approved" for an
  instrument that was drafted and never executed. A written consent is not an
  approval until it is executed. The honest recital is that a draft was prepared
  and remains unexecuted.
- **No recital of events later than the instrument's own effective date.** A
  consent captioned with one date whose recitals describe events months later
  cannot be signed as captioned; re-issue it as a present-dated ratifying
  consent that recites the true chronology.
- **No anachronistic content.** Check what a recital says against the
  chronology, not only what it is dated: a consent acknowledging a registered
  agent change before that change was filed is defective even if its date is
  defensible.
- **"As of" is not a licence.** An "effective as of" date that precedes
  execution states a legal conclusion about relation-back that the drafter is
  not entitled to assume. Use it only where counsel has approved it in writing
  for that instrument.

### 6. Ratification is bounded — enumerate, never sweep

An omnibus ratification ratifies a **schedule of identified acts**. It may not:

- say "each and every act" or otherwise ratify by category;
- reach acts that were beyond the corporation's power, or that predate its
  existence, without counsel's separate analysis (see rule 7);
- **rewrite the capacity a signature actually recites.** A present resolution
  declaring that every past signature labelled "Owner" was made as President
  does not make it so. Preserve each historical signature's printed capacity and
  reconcile prospectively instead (rule 8).

Where a single omnibus grows too broad to review, **split it by subject matter**
— positions and agreements, federal tax filings and payments, state compliance —
so each is separately reviewable and one subject can be held while the others
proceed.

### 7. The three-branch ratification triage

For any defective past act, present the branches and let counsel choose. Never
assume relation-back, and never assert a branch is available:

1. **The formation state's statutory defective-corporate-action procedure**, if
   the state has one **and if it reaches this act**. These statutes are typically
   limited to acts "within the power of the corporation", which is a live
   question for an act dated before the corporation existed. A board recital
   cannot decide that question.
2. **Common-law adoption of promoter acts** — the corporation, once it exists,
   adopts an act taken on its behalf beforehand. Adoption is not relation-back;
   the act is effective from adoption unless the state says otherwise.
3. **A fresh, present-dated chain** — elect, adopt, authorize, and issue again
   now, on today's facts.

Cite the statute from the formation state's file under `states/`, and verify the
citation against the primary source before it appears in a draft. **A chapter or
section number that does not exist is the single most damaging error a
governance draft can contain**, because every downstream document inherits it.

### 8. Capacity reconciliation belongs in an incumbency certificate

Where an owner has signed for the entity under inconsistent labels — Owner,
Member, Manager, Authorized Signatory, President — reconcile it **prospectively**
in a Secretary's incumbency certificate that lists the offices actually held,
the date each was assumed, and the designation to be used going forward. History
is described, not rewritten. Template:
`templates/incumbency-certificate.md.template`.

### 9. Inventory the executed legacy instruments before drafting new policy

Before drafting any policy, plan, or agreement, enumerate every **executed**
instrument already in the record on that subject, and make the new document
reconcile with, acknowledge, and where appropriate expressly supersede or retire
its historical counterpart.

A record book that contains an executed medical-reimbursement plan, credit
facility, or lease the entity does not know it has is a reconciliation failure,
not a harmless surplus — each one is an outstanding obligation, a deduction
position, or a benefit-plan compliance duty. Formation-vendor binders routinely
contain several.

### 10. Read the termination clause before choosing a termination route

A board consent cannot, by itself, release or amend a counterparty's rights. It
does **not** follow that every two-party instrument needs bilateral termination.
Establish first: the instrument's own termination clause, the governing law,
accrued obligations, any security or guaranty, and what survives termination.
An agreement may give the entity a unilateral termination right, an indefinite
agreement may be terminable on reasonable notice under applicable law, or an
agreed event may already have ended it. Where the entity holds a termination
right, the board action authorizes the entity to **exercise** it.

Use a bilateral termination where the instrument or the governing law requires
mutual consent, or where both sides want the record closed. A **mutual release
is a separate bargain**, not part of terminating — add one only after counsel
identifies the claims and the carve-outs, because a blanket release can waive
fraud, indemnity, confidentiality, security, accrued-payment, and tax claims
nobody meant to give up. Template:
`templates/bilateral-termination-and-release.md.template`.

### 11. Why the never-backdate rule is not negotiable

The rule is stated throughout this skill. The reason to give an owner, when the
temptation arises, is the exposure ladder:

- A state filing is typically executed **under penalty of perjury**, so a false
  statement in one carries its own exposure.
- A knowingly false or backdated instrument produced in a federal tax matter —
  to support a §1244 basis, an accountable plan, an accumulated-earnings
  defense, or an S-election timeline — may create criminal exposure under
  **§7206** or **18 U.S.C. §1001** where those statutes' elements are met.
  Neither is automatic: §7206 requires willfulness and material falsity (and
  §7206(1) a document subscribed under penalties of perjury), and §1001 requires
  a knowing and willful materially false statement in a matter within federal
  jurisdiction. State the exposure as exposure, not as a foregone conclusion.
- It is powerful evidence **against** reasonable cause and good faith under
  **§6664(c)**, especially for the portion of an underpayment and the factual
  issues the document relates to. But §6664(c) applies **portion by portion**
  and Reg. §1.6664-4 is a facts-and-circumstances inquiry; one false document
  does not legislatively forfeit relief for unrelated items.
- It is trivially discoverable. E-signature certificates, file metadata, bank
  posting dates, and agency timestamps all outlive the document.

What is legitimate: an instrument dated the day it is signed, reciting the true
chronology, ratifying identified past acts as of their actual dates, and saying
plainly that the record is being made now.

### 12. Privilege and privacy carve-outs

State the exclusions in the workpaper header rather than leaving them implicit:
which paths were not opened because they are privileged, that identification
numbers are masked to last-4, and that sensitive personal identifiers appearing
in agency transcripts (dates of birth, driver-licence numbers) were **read but
deliberately not reproduced**. A reader must be able to tell the difference
between a fact that is absent and a fact that was withheld on purpose.

## Document Drafting Patterns

All drafted documents are written in plain English (not legalese), tailored to the entity's facts, and end with clear signature blocks.

### Bylaws (first adoption or restatement)

Bylaws are the one document a record-book cleanup most often finds missing, and
the one most often adopted from a generic form that contradicts the entity's
facts. Decide each of these on the entity's actual facts and the formation
state's current statute:

- **Who adopts them.** Initial bylaws are adopted by the incorporators or by
  the board (WA: **RCW 23B.02.060**) — the incorporators may adopt them
  themselves and need not elect a director first. A corporation with no shares
  issued has no shareholder who can act. Where the articles name no initial
  director, the incorporators hold the organizational meeting and elect the
  first directors (WA: **RCW 23B.02.050(1)(b)**); record which body in fact
  acted, because the two paths produce different authority chains.
- **No shareholder action before shares exist.** State the point expressly, so
  no later consent recites a shareholder that the ledger does not show. A person
  entitled to subscribe is not a shareholder.
- **Share issuance.** The board issues shares and determines that the
  consideration is adequate **unless the articles reserve that power to the
  shareholders** (WA: **RCW 23B.06.210(1)**) — read the articles before drafting
  the clause. State the consequence the statute attaches: shares are fully paid
  and nonassessable when the corporation receives the authorized consideration
  (WA: **RCW 23B.06.210(2)** approval, **(3)** adequacy and fully-paid effect). Do not draft money previously advanced as automatic
  consideration; route it to `scenarios/stock-issuance.md`.
- **Certificates or uncertificated shares.** Either say the corporation issues
  uncertificated shares and delivers the statutory information statement, or
  meet the certificate signature requirement — which in several states is **two
  officers** (WA: **RCW 23B.06.250(4)**; uncertificated statement:
  **RCW 23B.06.260**). Whether one individual holding two offices satisfies a
  two-officer requirement is a counsel question; default to uncertificated.
- **Indemnification, in tiers, without overstating the board's authority.**
  Distinguish (i) mandatory indemnification of a successful defendant, (ii)
  permissive indemnification on the statutory standard of conduct, (iii)
  advancement of expenses — which typically requires the director's executed
  written affirmation of the good-faith belief that the standard of conduct was
  met and an executed written undertaking to repay that is the director's
  **unlimited general obligation**, need not be secured, and may be accepted
  without regard to ability to pay (WA: **RCW 23B.08.530(2)**), (iv) witness
  expenses, (v) derivative-proceeding limits and any court/notice requirement,
  and (vi) D&O insurance, which the corporation may buy beyond what it may
  indemnify. Broader-than-statutory indemnity generally requires **shareholder
  authorization** (WA: **RCW 23B.08.560**) or an articles provision — bylaws
  alone cannot grant it. In a pre-issuance corporation that authorization cannot
  exist yet; draft the shareholder resolution to be adopted after the first
  issuance rather than reciting authority the entity lacks.
- **Officers.** Which offices exist, who may hold more than one, and who signs
  what. A corporation has the officers described in its bylaws **or** appointed
  by the board in accordance with the bylaws; a duly appointed officer may
  appoint other officers or assistant officers only where the bylaws or the
  board authorize it (WA: **RCW 23B.08.400**). Nobody holds an office before
  that description or appointment takes effect, so nothing signed earlier can
  bear the title.
- **Records and signatures.** Electronic records, electronic signatures, and
  written consents in lieu of meetings — permitted, and on what majority.

### Written Consent in Lieu of Annual Shareholder Meeting

Structure:
- Header: entity name, state, year
- Authority: state statute (e.g., WA RCW 23B.07.040 — shareholders; 23B.08.210 — directors)
- Waiver of notice
- Action(s) taken — typically: re-elect directors, ratify officer actions, approve prior-year financials
- Signatures of shareholders (or majority if not unanimous consent jurisdiction)
- Date, filed into `entities/<slug>/corporate/minutes/<YYYY-MM-DD>-shareholder-consent.pdf`

### Written Director Consent (when bylaws or an actual decision requires action)

- Header + statute authority
- Actions: elect/re-elect officers, set officer compensation (cite comp study), ratify accountable plan, adopt §280A Augusta rental resolutions, authorize fiscal year / accounting method / major contracts, authorize estimated-tax payment schedule, ratify distributions, approve financial statements

### Distributions from a disregarded SMLLC to its parent/member

Instantiate `templates/member-distribution-consent.md.template` → `entities/<slug>/corporate/resolutions/<YYYY-MM-DD>-member-distribution-to-<member-slug>.md`.

Do not assume either that a written consent is required or that no approval
record is required. Verify the current formation-state LLC act, operating
agreement, management structure, and any reserved approval rights. If no legal
or contractual writing is required, a short consent may still be a
`RISK-CONTROL` for separateness, characterization, and ledger support. Tax
analysis and consolidation mechanics belong in `books/journal-entries.md`,
never in a document the owner signs.

**The solvency clause must recite the test(s) the formation state actually imposes — and they are not uniform.** WA (**RCW 25.15.231**) and WY (**W.S. 17-29-405**) impose *both* an equity/liquidity test and a balance-sheet test; **Delaware (6 Del. C. §18-607) imposes the balance-sheet test only.** Asserting both in a Delaware consent states a standard that does not apply. The balance-sheet prong is also rarely a bare assets-exceed-liabilities comparison — WA excludes liabilities to members on account of their interests and limited-recourse liabilities; WY accounts for preferential dissolution rights. Recite the statute's actual test; overstating it is not conservative, it is a representation the signer may not satisfy.

Verify the section number is *current* — several states recodified their LLC acts in the 2010s and superseded numbers persist online (WA's **RCW 25.15.235 was repealed effective 2016-01-01**). A consenting member/manager can be personally liable for a non-compliant distribution, though typically only on a failure of the duty of care (WA: RCW 25.15.236) — the clause is the signer's record of having made the determination.

**Confirm who may approve.** Do not assume the sole member is the correct actor; a manager-managed LLC or an agreement reserving distribution authority may require the manager or another authorized person.

**Execute as two transfers, never one.** The distribution goes to the member's own account; the member then pays its own obligations from that account as a separate, later transaction. The LLC paying the member's creditors directly is commingling. One consent per distribution — a blanket authorisation for ongoing sweeps reads as the very commingling the document exists to rebut.

### Intercompany arrangements between commonly controlled entities

Applies whenever one entity in the group provides services, licences IP, leases
property, or lends to another.

- **Classify the parties federally before applying any federal rule.** A
  disregarded single-member LLC is a separate person under state law, so a
  written agreement, separate approvals, and separate books still matter — but a
  payment between an owner and its own disregarded entity is generally not a
  transaction between separate taxpayers. Do not create federal income, expense,
  a §482 allocation, or a §267 deferral merely because two state-law entities
  signed an agreement. Determine each side's classification, and whether the
  arrangement is between separate taxpayers (or separate trades or businesses),
  first.
- **Write the agreement before or at the start of performance,** signed by both
  entities in their own names with each signer's capacity stated. Approvals on
  both sides (each entity's own board/member action), not one consent covering
  both.
- **Pricing support is best-method documentation, not an election.** The §482
  regulations require selecting the *best method* on the facts; **no
  transfer-pricing method election is filed with a return** and there is nothing
  to attach. Where the **services cost method** (Reg. §1.482-9(b)) is used, the
  taxpayer must maintain in its books and records a statement of its intention
  to apply it, together with eligibility, cost-pool, and allocation support.
- **What Reg. §1.6662-6(d) documentation does and does not do.** Principal and
  background documents meeting it can support a reasonable-cause defense to the
  §6662(e) net-§482-adjustment penalties. They do not validate the price, do not
  create a deduction, and do not make a penalty impossible. The documents must
  generally exist by the date the return is filed and be produced within 30 days
  of a request, subject to the regulation's exceptions.
- **Timing.** Date the documentation when it was actually prepared. A memorandum
  written later and dated to the agreement date is a backdated document; it
  forfeits the protection it was written to obtain. Prepare it current-dated and
  say what data was available at the transaction date.
- **File counterparts on both sides.** The agreement, the pricing support, and
  the market data belong in both entities' records. A document that exists only
  in the counterparty's workpapers is not in this entity's record — an internal
  record-control gap to fix, not necessarily a legal defect.
- **§267(a)(2)** applies when, at the close of the payer's taxable year, the
  parties are related persons described in §267(b), the amount would otherwise
  be deductible for that year, and — because of the **payee's** method of
  accounting — the amount is not includible in the payee's gross income unless
  paid. The deduction is then deferred until the amount becomes includible by
  the payee, subject to the statute's later-date rule and its exceptions. Test
  those facts; do not treat every related-party payable as deferred, and do not
  reduce the test to a "cash-method payee" label.
- **State tax is its own analysis.** Run each relevant jurisdiction's
  classification, nexus, tax-base, apportionment, and sourcing rules; an
  intercompany charge can create taxable gross receipts, a sales-tax event, or a
  nexus fact. An invoice or billing address is evidence and sometimes a
  statutory fallback in a sourcing cascade — it is not the rule.
- Route the conflict record to "Conflicting-Interest Transactions in
  Owner-Controlled Entities" above; the same person is on both sides.

### Board Resolution — Standalone

Used when action is between annual meetings. Examples:
- Authorize new bank account
- Stock, unit, or other equity issuance — route the entire transaction through `scenarios/stock-issuance.md`. A generic resolution shell is not an issuance closing. It must reconcile authority, class capacity, consideration, valuation/vesting, tax, securities, approval, payment/transfer, ledger/notice, and books. Historical contributions require remediation; never backdate.
- Authorize loan to/from shareholder
- Approve a written employee reimbursement policy intended to satisfy Reg §1.62-2 — coordinate with `scenarios/accountable-plan.md`; approval is governance evidence, not proof that later claims operated accountably
- Approve Augusta-rule rental at FMV — coordinate with `scenarios/ccorp-tax-reduction.md`
- Authorize family-member employment at arm's-length wage
- Document accumulated-earnings rationale (§531 defense)

Each: recitals (WHEREAS), resolution body (RESOLVED), signature, date.

### Annual Meeting Minutes (if holding actual meeting vs. consent)

- Meeting called to order, roll call, quorum confirmation
- Waiver of notice (if applicable)
- Prior minutes read and approved
- Reports (financial, operational)
- Old business
- New business / resolutions passed
- Adjournment
- Signature of corporate secretary

## Output Files

For a C-corporation record-set audit, use the canonical matrix and status model
in `scenarios/corporate-records.md`. For a dated governance finding or drafting
engagement:

- `entities/<slug>/corporate/audit-<YYYY-MM-DD>.md` — findings report: gaps identified, documents missing, remediation plan
- Drafted documents saved to `entities/<slug>/corporate/<subfolder>/<YYYY-MM-DD>-<title>.md` then converted to PDF for signing
- **Multi-year remediation** (gaps span more than one year, or the audit surfaces facts that also require tax-side reconstruction — books, K-1s, amended returns): instantiate `templates/audit-remediation-plan.md.template` and write the filled-in plan to `entities/<slug>/corporate/audit-<YYYY-MM-DD>.md` (the existing entity-scoped audit-output convention above — this is a single-entity governance audit, not a firm-wide review, so it follows that path rather than a separate `remediation-plan.md`). Cross-reference `scenarios/amend-partnership.md` for the tax-amendment phases of the plan where the entity is a partnership with defective filed returns.

For standalone resolutions:

- `entities/<slug>/corporate/resolutions/<YYYY-MM-DD>-<topic>.md`

For annual packets:

- `entities/<slug>/corporate/minutes/<YYYY>-annual-shareholder-consent.md`
- `entities/<slug>/corporate/minutes/<YYYY>-annual-director-consent.md`
- `entities/<slug>/corporate/annual-reports/<YYYY>-state-report-ready-to-file.md`

## BOI current-rule branch

### When required

Under the Corporate Transparency Act (31 USC §5336, 31 CFR 1010.380), verify
FinCEN's current official rule at point of use. FinCEN's final rule effective
August 14, 2026 exempts U.S.-created entities and U.S. persons. Preserve any
prior domestic BOIR confirmation as historical evidence; do not create a
domestic update diary. A foreign-law entity registered to do business in the
United States requires a fresh applicability/exemption/deadline analysis.

### If a foreign reporting company remains in scope

- Reporting company: legal name, trade names, address, state of formation, EIN
- Beneficial owners: each person exercising substantial control OR owning ≥ 25%. For each: full legal name, DOB, residential address, unique ID (passport/driver's license) + image
- Report only the fields required by current law for the actual filing type;
  do not reuse historical domestic intake language

### Process

1. Establish foreign-law formation and U.S. registration from competent evidence.
2. Verify current reporting-company and exemption rules from FinCEN.
3. Identify current fields, deadline, and update/correction rules.
4. Treat submission and accepted confirmation as different evidence stages.
5. Save any authorized filing confirmation as historical/permanent evidence.

## Corporate-Veil Discipline Audit

Beyond documentation, audit:

- [ ] Separate EIN in use for all entity-level transactions
- [ ] No shared credit cards between entity and shareholder
- [ ] No shareholder personal expenses on entity card (if found: re-characterize as distribution or loan, repay)
- [ ] Intercompany transactions documented (loan agreement, promissory note, lease)
- [ ] Entity signs its own contracts (signature: "EntityName, by [Name], [Title]")
- [ ] Insurance policies in entity name
- [ ] Capital adequate for foreseeable obligations (piercing factor)

Flag any commingling with the shareholder for immediate remediation + documentation.

## Multi-State Compliance

For entities operating in states beyond formation state:

- [ ] Foreign qualification (Certificate of Authority) in each state where entity transacts business
- [ ] Registered agent in each foreign state
- [ ] State income/franchise/B&O/sales tax registrations
- [ ] State annual report in each foreign state (where applicable)

Track per state in `entities/<slug>/corporate/licenses/state-compliance-matrix.md`.

## Red Flags Requiring Counsel Referral

- Any stock, unit, option, restricted-stock, SAFE/note conversion, or other securities issuance without a counsel-approved process and forms—including founders, family, employees, service providers, or investors
- Any uncertainty over federal/state exemption, solicitation, offeree state, notice filing, legend, or transfer restriction
- Historical cash/property being relabeled as present issuance consideration
- Missing or conflicting authority chain, bylaws, authorized-share capacity, outstanding-share count, or related-party conflict route
- Multi-tier ownership with institutional investors
- Contemplated sale, merger, or conversion
- Cross-border ownership (non-US persons) — S-election risk, treaty issues, withholding
- Litigation (active or threatened)
- Any governance question with ambiguous state law interpretation

Do NOT treat equity documents, M&A agreements, or complex governance structures as executable without corporate/securities counsel. For issuance work, `scenarios/stock-issuance.md` may produce a readiness memo, evidence packet, and clearly labeled counsel-review drafts; counsel controls legal terms, exemption selection, and closing.

## Always End With

> Review with corporate counsel before signing or filing. Governance documents have legal consequences. This skill produces drafts tailored to your facts but does not provide legal representation.
