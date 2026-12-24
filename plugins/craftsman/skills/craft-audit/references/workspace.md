# The `.craftsman/` workspace

The audit's state lives in `.craftsman/` at the root of the project being audited, never in this
plugin. It holds the only record of open findings, so a later session can resume and a second audit
can say what changed. This file covers the layout, the identity of a finding, and the three files in
each `audits/<scope>/<domain>/` folder.

> **Elsewhere:** the files at the top of `.craftsman/`, including the tracker and the grade rules →
> `templates.md`. The check every `findings.md` must meet → `findings-gate.md`. Comparing with an
> earlier audit → `rerun.md`.
>
> **Worked example:** a full, invented workspace ships with the plugin in
> `examples/craftsman-output/`, two levels above this skill's folder.

## Contents

- [Location and gitignore](#location-and-gitignore)
- [Concurrency marker](#concurrency-marker)
- [Layout](#layout)
- [Stamping](#stamping)
- [Finding identity](#finding-identity)
- [Severity, status and the optional fields](#severity-status-and-the-optional-fields)
- [Template: `plan.md`](#template-planmd)
- [Template: `remediation-reviews.md`](#template-remediation-reviewsmd)
- [Canonical findings.md emission format](#canonical-findingsmd-emission-format)

---

## Location and gitignore

Check for symbolic links and claim the marker first (next section); the marker is the first file in
`.craftsman/`. Then add the folder to the project's `.gitignore` (create the file if there is none), and
confirm it is ignored with `git check-ignore .craftsman` **before** writing anything else into it. The
folder lists the app's security holes, so a later `git add .` must not publish it. If the user wants
the findings committed, that is their choice. Offer it, but default to ignored.

## Concurrency marker

`.craftsman/.run-in-progress` says that a run owns the workspace. `craft-audit` and `craft-fix` both
claim it before they write and both respect it, because two writers would overwrite each other's
findings.

- **Before claiming it:** if `.craftsman`, or any path the run is about to write, is a symbolic link
  (`find .craftsman .gitignore -type l` lists them), stop and tell the user, because the write could
  land outside the project.
- **Claim it** with a create that fails if the file is already there, so that two runs starting together
  cannot both succeed:
  `mkdir -p .craftsman && (set -C; printf '%s\n' '<skill> <date> <time> <label> <step>' > .craftsman/.run-in-progress)`
- **Contents:** the skill name, date, time, a session label unique to this run and the current step.
  Refresh it with a plain overwrite at the start of each step. Read it before you refresh or delete it:
  if the label is not yours, another run has taken over, so stop and tell the user.
- **If the create fails because it exists,** another run holds the workspace: tell the user
  what it says and ask before going on. If it has not been touched for more than an hour it is probably
  left over from a run that died. Say so when you ask.
- **Taking over** means the earlier run is abandoned. Replace its marker with your own, only after the
  user's yes. It never means two runs may write at once.
- **Delete it** when the run finishes (step 8 of the audit loop). Leave it if the run stops early.

## Layout

```
.craftsman/
  README.md              # what this folder is and how to read it
  discovery.md           # shape, stack, maturity, invariants, with file citations
  applicability.md       # each craft domain: applies / partial / N-A, and why
  dedup-map.md           # how duplicate findings were merged
  master-tracker.md      # climb sequence, grades, status of each audit
  worker-brief.md        # delegated runs only: the brief every worker reads, copied from this skill
  findings-format.md     # delegated runs only: the format section, copied from this file
  rerun-brief.md         # delegated re-runs only: what each worker is told about the earlier findings
  audits/
    <scope>/             # `root`, `apps/web`, `packages/ui`
      <domain>/          # one folder per applicable domain: ux, backend, compliance, ...
        plan.md
        findings.md
        remediation-reviews.md  # created when a re-run first reviews a fix
        evidence/        # optional: raw output a finding relies on, such as a resolved lint config
  history/
    <date-time>/<scope>/<domain>/  # copies taken before a re-run writes, and archived audits (see rerun.md)
```

`history/` stays outside `audits/` because the findings gate reads every `findings.md` under
`audits/`.

**Scopes:**

- **Single app:** one scope, `root`.
- **Monorepo with several apps:** one scope per app, and one for each shared package worth auditing by
  itself. Add a `root` scope for what the whole repo shares: CI, the lockfile and dependency policy,
  root lint config, deploy config. Usually only infra and lint run there, plus the dependency part of
  security. File those findings once under `root`, not once per app.
- **Monorepo of libraries:** prefer `root` alone. See `discovery.md`, "Scoping a library monorepo".

Keep each scope's findings in its own folder.

## Stamping

Every generated file starts with the real date and commit of the run:

```
> Generated: 2026-06-19 · commit a1bec8f · craft-audit
```

- Take the commit from `git rev-parse --short HEAD`. `plan.md` and `findings.md` use the longer form
  shown in their templates.
- **Uncommitted changes in the tree:** stamp the commit as usual, and in `discovery.md` add "plus
  uncommitted changes" with the list of files. The next run needs that list.
- **No git:** stamp `commit none (no git)`. Check the ignore entry by reading `.gitignore`. Note in
  `discovery.md` that a later run can only compare dates, and recommend `git init`: it makes re-runs
  cheap, and the project needs history before it ships anyway.

A `Generated` line on `findings.md` means the whole domain was audited at that commit. Staleness is
measured from it.

## Finding identity

Two things name a finding. The **fingerprint** is its identity, used for all matching. The **ID** is
a label for people.

**Fingerprint:** `scope` · `domain` · `class` · `resource`. It has no line number, so it survives
edits and moved files. Two findings in the same scope and domain with the same class and resource are
the same finding. How to choose `class` and `resource` is in the emission format below.

**ID:** `<scopeLabel>-<CODE>-<NNN>`, where `scopeLabel` is the scope with every `/` turned into `-`:
`root-SEC-001`, `apps-web-SEC-001`, `packages-ui-UX-003`. Labels of two scopes can collide
(`apps/web-admin` and `apps/web/admin`), so never work a scope back out of an ID. Show the scope next
to the ID in every table.

| Domain | Code | Domain | Code |
| --- | --- | --- | --- |
| ux | `UX` | infra | `INFRA` |
| frontend | `FE` | observability | `OBS` |
| backend | `BE` | testing | `TEST` |
| db | `DB` | lint | `LINT` |
| security | `SEC` | ai | `AI` |
| compliance | `COMP` | | |

Number findings from 001 within a (scope, domain). The next number is one above the highest found in
the findings file and the tracker together. Numbers are never reused, and entries are never deleted.
Close an unwanted finding with `wontfix (reason)`, because deleting it destroys the history. If the
tracker and the findings files disagree, report it.

## Severity, status and the optional fields

**Severity** (🔴 🟡 🟢) and **status** are separate, and both live in the heading.

| Status | Means |
| --- | --- |
| `open` | the defect is there, or nobody has confirmed that it is gone |
| `fixed` | an audit re-checked the resource and the defect is gone |
| `regressed` | it was `fixed` and is back |
| `wontfix (reason)` | the user accepted it, or a person confirmed the matter is fine outside the repo |
| `fixed (merged into <ID>)` | recorded under another ID; the defect itself may still be open there |

**Last-checked** is the date and commit of the run that last re-checked this finding's resource. On a
first run it equals the stamp. A run that did not look, or could not clear a required fix review,
leaves it alone.

**Confidence** (optional; absent means `verified`):

- `verified`: seen directly at the cited place.
- `inferred`: reasoned from nearby evidence.
- `unverified-from-repo`: depends on something outside the repo, such as a dashboard, branch
  protection, a firewall rule or a deployed value. Describe the gap seen in the repo and the check a
  person must make. Never state that the outside condition is true or false.

An open `unverified-from-repo` finding stays out of the climb sequence and the defect counts. It is
listed under "Human verification required" in the tracker. If it is rated 🔴 or 🟡, it holds the
surface at ⚪ Unconfirmed, because a control nobody has checked is not a solid one. When the user
reports what they found:

- **Fine:** set `wontfix (confirmed outside the repo <date>: <what was seen>)`.
- **Not fine:** change Confidence to `verified`, say in Technical who confirmed it and when, and
  re-judge the severity. It then counts like any other finding.
- **A finding that lists several settings** (`unconfirmed-dashboard-settings`, `human-checks`): note
  each answer in Technical. A setting that is not fine becomes a finding of its own. The listing
  finding becomes `wontfix` only when every setting in it is confirmed.

**Deployment-state** (optional) is for a finding whose fix counts only once it is live: a migration to
apply, a flag to switch on, a staged rollout. Values: `active`, `not-applicable`,
`unverified-from-repo`, `pending (reason)`. Only `active`, with runtime evidence, or `not-applicable`
lets the finding become `fixed`.

**Fix-attempt** (optional, repeatable) is written by `craft-fix`, or by any session that implements a
fix: `<YYYY-MM-DD> · <identity> · <what changed>`. The identity is the short SHA of the commit that
holds the fix, or `working-tree` if it is not committed. It is a claim, not a verification: status
stays as it was (`open` or `regressed`), Last-checked is untouched, and grades ignore it. Keep every line as repair history. If a
re-run sees the defect again, it adds ` · did not hold (<YYYY-MM-DD>)` to the latest Fix-attempt line
that has no suffix.

**When a fix attempt is due for checking:** 🔴 within 7 days, 🟡 within 14, 🟢 within 30 or before the
next release, whichever is first. The tracker shows the date. An overdue 🔴 attempt is checked before
`craft-fix` starts another set, unless the user defers it and the reason is recorded.

## Template: `plan.md`

```markdown
# <Domain> Audit Plan — <scope>

> Generated: <date> · commit <sha> · driven by craft-<domain> · scope: <root | apps/web | packages/ui>

Scope for this surface (from discovery): <one line>.

## From discovery

- [ ] Capabilities: <those evidenced here>; skip <checklist sections that cannot apply>, with reasons.
- [ ] Invariant: <each project rule this domain owns>. Inspect every call site; record coverage,
      exclusions, or a finding.
- [ ] Content and configuration defects: trace each to the contract, fixture, seed, generator or
      prompt that produces it, and check every surface generated from it.

## Checklist

- [ ] <item from the domain skill's "Audit checklist (for craft-audit)" section>
```

The domain owns the checklist. Copy its items here and fit them to what discovery found. If a domain
skill has no such section, derive items from its references and report the gap.

**This file is where every checklist item ends up.** Tick an item that was checked, whether or not it
produced a finding. Leave a skipped item unticked and end its line with the reason: `(skipped — no
CORS middleware, same-origin app)` or `(skipped — needs a browser, none available)`. Never drop one
silently.

## Template: `remediation-reviews.md`

Append-only. One record for each fix a re-run wants to close, including reviews that failed. When and
how to review → `rerun.md`, Part 1.5.

```markdown
# Remediation Reviews — <scope> / <domain>

> Generated: <date> · commit <sha> · craft-audit

## <finding-ID> · review <cleared|pending|follow-up-found>

**Fix-attempt:** <the line under review, verbatim, or `none — unrecorded remediation`>
**Diff provenance:** <ranges reviewed, working tree, or `unavailable: <why>` (pending)>
**Invariant:** <the security, payment, migration or data property the finding was about>
**Risk triggers:** <none | auth/authz | payment | migration | data integrity | consent or deletion>
**Changed boundaries:** <callers, other entry points, jobs, webhooks, data paths reviewed>
**Evidence checked:** <tests, migration or rollback evidence, or why there is none>
**Conclusion:** <why this is clear, pending or unsafe>
**Follow-up findings:** <none | IDs>
```

- `cleared`: the defect is gone and the review found no new problem.
- `pending`: something the conclusion depends on could not be reviewed. The finding stays open.
- `follow-up-found`: the fix caused or exposed another defect. Record it as a finding of its own. The
  original stays open until that is done.

---

## Canonical findings.md emission format

This section is everything a worker needs to write a findings file. A delegated worker reads it as
`findings-format.md` in the workspace, copied from here by a command (`delegation.md`). It is the only accepted shape, because re-runs and the findings gate match on it.

**The whole file:**

```markdown
# <Domain> Findings — <scope>

> Generated: <YYYY-MM-DD> · commit <short-sha> · driven by craft-<domain> · scope: <scope>

## apps-web-SEC-001 · severity 🔴 · status open
**What breaks (plain language):** Anyone can open another customer's invoice by changing the number
in the URL, so their private billing data leaks.
**Technical:** No per-resource authorization on `GET /api/invoices/:id` (this is called IDOR).
`apps/web/app/api/invoices/[id]/route.ts:12`.
**Fix:** Scope the query to the signed-in customer's organization and deny by default. See
craft-security → `authz.md`.
**Fingerprint:** `scope=apps/web · domain=security · class=missing-authz · resource=GET /api/invoices/:id`
**Last-checked:** 2026-06-19 · a1bec8f
```

The `> Generated` line is always there, even when there are no findings, and may be followed by one
`<!-- coverage: … -->` comment. Without git, write `none (no git)` for the SHA, there and in `**Last-checked:**`.

**Heading,** as one line starting at column 0:

```
## <scopeLabel>-<CODE>-<NNN> · severity <🔴|🟡|🟢> · status <open|fixed|regressed|wontfix (reason)|fixed (merged into <ID>)>
```

`scopeLabel` is the scope with every `/` turned into `-` (`root`, `apps-web`). `CODE` goes by domain: ux
`UX`, frontend `FE`, backend `BE`, db `DB`, security `SEC`, infra `INFRA`, observability `OBS`, testing
`TEST`, lint `LINT`, ai `AI`, compliance `COMP`. `NNN` starts at 001 in a new file; in a file that already
has findings, keep their IDs and number a new one above the highest in the file, never reusing a number.

**Fields,** in this order:

1. `**What breaks (plain language):**` the consequence, and for whom.
2. `**Technical:**` the name of the defect and where it is, as `file:line`.
3. `**Fix:**` the change, and the reference that explains it.
4. `**Fingerprint:**` `` `scope=<scope> · domain=<domain> · class=<class> · resource=<resource>` ``, where
   `<scope>` is the scope as its folder under `audits/` spells it: `root` for a single app, never `.`
5. `**Last-checked:**` `YYYY-MM-DD · <short-sha>`
6. optional `**Confidence:**` `verified`, `inferred` or `unverified-from-repo`
7. optional `**Deployment-state:**` `active`, `not-applicable`, `unverified-from-repo` or
   `pending (reason)`, when the fix only counts once it is live
8. optional `**Fix-attempt:**`, written only by whoever implements a fix, never by an audit. A fixer may
   also leave a `> re-verified <date>: …` note under a record

**Not accepted:** any other heading level or shorthand (`### …`, `## ID · 🔴 · open`), severity or
status repeated as a bullet in the body, a missing or repeated required field, or a `## ` section that
is not a finding. The words confidence, deployment state, fix attempt, last checked and fingerprint are
reserved for their labels: on any other line, in any spelling or markup, the gate refuses the file, so
use other words in prose (certainty, live, an earlier try). Skipped checks go in `plan.md`, not here. With no `plan.md` (a domain skill run on
its own), list them in the reply under "Skipped checks". A serious problem that belongs to another
domain in the run also goes in the reply, never in this file, under "Seen outside this domain" with file,
line and consequence; when that domain is not in the run (or the skill is used on its own), write it as a
finding where your skill or the owner table below gives you the defect in that case, and otherwise name
it in the reply.

**Severity,** by what it costs a real user or the business:

- 🔴 a breach, lost or corrupted data, lost money, or the product unusable for real users.
- 🟡 real users are degraded or the team is exposed, but nothing is lost today.
- 🟢 polish and hygiene.

Use the examples in the domain skill's own severity block. If you are unsure between two levels, it is
🔴 when an outsider can reach data, money or accounts, or when data can be lost. Otherwise take the
lower one.

**Reported as done, but it did not happen** (a delete, a save, a payment, an unsubscribe): 🔴 when the
user relies on it and cannot see that it failed (personal data kept after a deletion request, money,
lost work), otherwise 🟡. The domain whose code hides the failure writes it: backend when the server
returns success on failure, frontend when the client ignores a failed response, ux when the code
handles it but the screen says nothing or the wrong thing. Observability writes its own finding only as
the owner table below allows. Compliance adds its own finding only when a stated promise is
contradicted with the code working as written (a published claim, or an on-screen confirmation of a deletion, unsubscribe or cancellation; the owner table below has the split); other domains name that for compliance in the reply. An untrue confirmation of a deletion, with the code working as written, is compliance's alone (craft-security's when compliance is not in the run): ux hands it on while either is in the run. One shown because a failure went unchecked is the cause's owner's, as the table says.

**What counts as a finding.** It needs a consequence for a user or the owner at the project's current
stage, shown by evidence in the repo. A departure from the skill's preferred setup with no such
consequence is not a finding. A practice the skill's stage table places at a later stage is N-A until
then.

**One finding per defect.** The same defect in many places is one finding: list the first five
locations, then a count. Different defects in one file are separate findings. Two gaps are the same
defect when one change, or the same change repeated, would close both: an unchecked response in eight
views is one finding that lists the views. Split it only when the severity differs or each place needs
its own decision. A grouped finding names every fault and place it covers (past five places, the rest
by count): one it leaves out is a defect not reported.

**One owner where two domains see the same defect.** When the owner named here is in the run, it alone
writes the finding, and every other domain names the file, line and consequence under "Seen outside this
domain". When the owner is not in the run, write the finding yourself. This table decides even where your
skill's checklist item or one of its references asks for the same defect, or calls it "ours", "this skill's" or
"alone": those sentences describe the skill run by itself.

| Defect | Owner |
|---|---|
| Trackers, analytics or session replay that start before the visitor's choice is read; a consent banner with no equal decline, that saves nothing, or that nothing obeys; replay that records typed input or sensitive screens | compliance |
| Renewal terms missing beside the pay button; no way to cancel online; false urgency; invented testimonials, numbers or badges; no privacy policy or terms at all; a signup or checkout step with no link to them beside the act of agreeing | compliance |
| Any other page or screen, the home page included, with no link to a privacy policy or terms that exist | ux |
| A statement to the user that the code makes untrue: an on-screen "deleted", "unsubscribed" or "cancelled", a line in the privacy policy or terms | compliance, where the code does what it was written to do and the statement is still untrue (a "deleted" over a flag that only hides the row, a privacy line the code contradicts): it quotes the statement and points at the cause (rows left behind, personal data sent to an error tracker), which is its own owner's finding. Neither restates the other. A message shown because a failure went unchecked is the cause's owner's alone (backend, frontend), which quotes it |
| In the browser or a page component: a data read whose code never reaches a loading, empty or error state (status unread, error dropped, no error boundary); a submit handled by script with no pending state or double-submit guard | frontend, also where a read's state is reached but the screen stays blank or shows "no results" for a failure, and where a form's server error never shows. ux writes only how a state that is shown looks or reads (unreadable, misleading wording, nothing announced). A server route that drops a read error is backend's. For an action that failed but looks done, "Reported as done" above decides |
| Request input not parsed by a schema; internal error text or stack traces sent to the client | backend |
| A money, access or deletion rule with no test that would fail if the rule broke | testing. backend keeps `inconsistent-layering` for a rule that is copied or sits in the wrong place |
| What a file upload may be: type, size cap, name, where it is stored and served | security. backend keeps body-size limits on other routes |
| An id, owner, price, plan, role or other writable field taken from the request without checking that the caller may set it | security. An id the model supplied is the ai row's |
| A model provider key reachable from the browser or a mobile build (the same key in a log line or the repo is security's); an id the model supplied, used by a tool handler or by the route that called the model without an owner check; model output rendered as HTML | ai. A stored field rendered as HTML is security's even where a model tool can write it: ai names that route in its tool finding and does not report the rendering |
| No request limit on a route | ai for any route that calls a model, a no-login form included; security for sign-in, signup, password reset and no-login forms that send email or write data; backend for any other, public read endpoints included, and for a limiter that exists and does not work, except on the routes named here as security's (which reports it as missing) or on a model route (ai's). infra writes only that no platform or edge limit exists, and does not list routes those findings cover |
| In server code, no timeout on a call to another service | backend; ai for a model call. infra keeps the platform's own limits |
| A list read with no limit | backend in a server route; db anywhere else (a browser query, a script, a job) |
| No validated configuration module; raw environment reads with no secret exposed | infra |
| Rows, files or vendor records an account leaves behind after its deletion; reads and sends that still show, email or text a deleted account | security, in its one deletion finding (db keeps the missing deleted-row filter on any other record: a removed post, an archived project). A subscription left billing at the payment provider after a deletion or a cancellation is backend's |
| A repeated webhook or payment event handled twice | backend, the event id's missing unique key included. db keeps an event row committed before database-only writes (`non-atomic-write`) |
| A balance, counter or stock changed by read-then-write | db |
| A failed database write or outside call (email, text message, payment, storage, model) whose result is never checked | backend in server code, frontend in the browser. observability writes a finding only when the caller is told the truth and the failure just never reaches error tracking |
| Personal data sent to logs or an error tracker; what the tracker's own settings collect (`sendDefaultPii`: cookies, headers, addresses) | observability. A model prompt that the app's own code logs or traces is ai's; a prompt the tracker collects through its own settings stays in this row's finding. What replay records is the first row's. A credential the code prints in a log line or returns in an error (API key, password, session cookie, bearer token), with or without a logger, is security's `secret-in-logs` |
| Lint and type checks that do not gate | lint for what the repo's scripts and build config hold: no linter, no lint script, a script that cannot fail, `ignoreBuildErrors`, `ignoreDuringBuilds`. infra for whether CI or the deploy runs those scripts and blocks on them, and for a Python, Go or Rust linter that is missing or cannot fail (lint covers JavaScript and TypeScript only) |

**Settings the repo cannot show** (a dashboard, a provider console) are never one finding each. When the
repo's own docs (README, runbook, a config comment) state that one is on, write no finding for it and
list it in the reply under "Stated, not checked". The rest go in one 🟢 finding per domain,
`class=unconfirmed-dashboard-settings`, `resource=app-wide`, `**Confidence:** unverified-from-repo`,
listing each setting and where to look. Raise it only when the domain skill names a higher level for one
of them and the repo gives a reason to doubt it. Compliance lists its outside-the-repo checks under
`human-checks`, except one its own skill rates 🟡, which is a separate finding with its own class.

**No lockfile that pins the version:** judge by the range in the manifest (`latest` included); with a
lockfile, use the version it pins. If any version the range allows is
affected, report it `inferred` and say the installed version is unknown. The missing lockfile itself is
one security finding.

**`class`** names the defect in lower-case words joined by hyphens: `missing-<safeguard>`,
`no-<thing>`, or the wrong behaviour. No file, product or table names. Use these where they fit,
because several domains see the same defects and matching names are how duplicates are found:

`missing-authn` · `missing-authz` · `authz-check-skippable` · `no-row-level-security` ·
`missing-input-validation` · `secret-in-client` · `secret-in-repo` · `missing-rate-limit` ·
`webhook-not-verified` · `side-effect-no-idempotency` · `missing-async-states` ·
`missing-fk-constraint` · `no-error-tracking` · `pii-in-logs` · `no-ci-quality-gate` ·
`no-money-path-tests` · `tracking-before-consent` · `consent-banner-not-wired` ·
`replay-captures-input` · `sensitive-data-to-third-party` · `third-party-resource-before-choice` ·
`marketing-email-no-unsubscribe` · `no-online-cancel` · `false-urgency` · `no-content-report-route` ·
`ai-not-disclosed` · `ai-professional-persona` · `claim-contradicts-code` · `human-checks` ·
`unconfirmed-dashboard-settings`

The domain skill's own name for a checklist item counts too. When no listed name fits, name the defect,
not the file, in two to four hyphenated words. When one line of code fits several classes, use the class
for the consequence the user meets and name the others in `**Technical:**`.

**`resource`** names the thing that is wrong, never a line number. Take the first that fits, except
that for a data defect the table or column comes before the route:

1. An HTTP route: `METHOD /path`, with parameters as `:id` whatever the framework writes.
2. A table or column: `invoices table`, `invoices.customer_id`.
3. An environment variable: its name.
4. Anything else in one file: the repo-relative path.
5. One defect across many places: the shared file or folder that holds them, otherwise `app-wide`.
6. Something that does not exist: where it would live, such as `.github/workflows`.

Two findings in one domain never share a `class` and a `resource`. Where one class needs two findings
(the parts differ in severity or in fix), give each a narrower `resource` (a route, a function, a
file, or for a contrast finding the color or token that fails); where it cannot be narrowed, write one finding at the higher severity that lists both parts.

On a re-run, reuse the earlier run's exact `class` and `resource` for the same defect, even if this
list would now give another name. A changed word makes a known finding look new.
