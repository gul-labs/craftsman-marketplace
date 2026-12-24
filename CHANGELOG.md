# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Versioning policy

This project doesn't (yet) follow strict SemVer against a public API, but plugin `version` bumps
follow this intent:

- **MAJOR:** a skill is removed or renamed, or a `description:` trigger's semantics change in a
  way that changes when it fires (not just wording).
- **MINOR:** a new skill graduates from `drafts/` into `skills/`, a new reference file is added
  to an existing skill (`references/*.md` for `craftsman` skills; a new sibling `*.md` sub-skill
  file for `taxcraft`'s `tax`, whose references are its siblings), a new shipped script is added
  under a skill's `scripts/` or `tools/`, or the findings emission format contract gains a field.
- **PATCH:** guidance edits within an existing reference or `SKILL.md` that don't change trigger
  semantics or add/remove a skill/reference.

The project is publicly launched at `0.2.0`; the `0.x` line continues post-launch (breaking changes
may still land in MINOR while the project settles). `1.0.0` is reserved for the point the skill set
and workflow are considered stable enough to commit to strict SemVer against the trigger surface,
not a synonym for "public."

## [0.12.0] (2026-12-24)

Marketplace `0.12.0`; `craftsman` moves to `0.8.0`.

MINOR on the `0.x` line, MAJOR in spirit: `craft-ux`'s trigger narrows, so it stops firing on
requests to design or restyle a page. It keeps the production standard (tokens, components,
states, the accessibility and motion floor, the static and live reviews) and hands visual
direction to a dedicated style engine, Taste Skill by default.

The problem this release answers: pages built with `craft-ux` came out dull and alike. On one
brief (an electric boat rental), six builds were compared side by side, five guided by a design
skill and one with none. The `craft-ux` build and the no-skill build were nearly the same page:
a cream ground, a Fraunces serif display, an eyebrow label, two CTAs, three-column cards. The two
builds free of those traits came from the two skills that name the model's default look and
check against it. Release 0.7.0 had removed `craft-ux`'s equivalent guards (the direction dials,
the aesthetic library, the beige-and-brass warning) and added "cream … identities are not
banned"; 14 of the 15 starter palettes sat within a few percent of white.

### Added

- New domain skill `craft-compliance` (finding code `COMP`, audit folder `compliance`) with eleven
  references. It checks the code for what gets small apps demand letters, blocked email or rejected
  apps: trackers before consent, marketing email and texts, subscription and checkout claims,
  privacy policy and terms against what the code does, children's and sensitive data, user uploads
  and shipped assets, AI disclosure and accessibility exposure. It gates every finding on whether
  the rule reaches the product, reports facts for the owner or a lawyer to decide, gives no legal
  advice and never says a product is compliant.
- `craft-audit` references `templates.md` and `findings-gate.md`.
- `craft-testing` references `hosted-backends.md` and `python-testing.md`.
- Three gates in `scripts/check-invariants.mjs`: a `description:` of at most 1,024 characters, a
  Contents list in any reference over 100 lines (the vendored guideline list is exempt), and
  frontmatter limited to `name` and `description`.
- `scripts/validate-synthesis.mjs` now checks the tracker's grades and counts, and runs in CI.
- A 43-case skill-routing eval suite under `evals/`, outside the plugin. It has not been run, and
  it is not part of CI because each run makes paid model calls.

### Changed

- All twelve existing skills are rewritten to be shorter, with tool versions and rules dated
  December 2026. Size of each whole skill in bytes, before and after (1,461,251 to 1,076,136 in
  all, 26% less):

  | Skill | Before | After |
  | --- | --- | --- |
  | `craft-audit` | 173,486 | 123,304 |
  | `craft-fix` | 34,602 | 30,640 |
  | `craft-ux` | 255,790 | 139,844 |
  | `craft-frontend` | 76,269 | 51,122 |
  | `craft-backend` | 113,130 | 97,224 |
  | `craft-db` | 199,079 | 167,859 |
  | `craft-security` | 92,902 | 94,449 |
  | `craft-infra` | 130,432 | 74,008 |
  | `craft-observability` | 180,040 | 156,009 |
  | `craft-testing` | 130,399 | 67,858 |
  | `craft-lint` | 24,469 | 31,278 |
  | `craft-ai` | 50,653 | 42,541 |

- Audit findings share one format, the domain skills share the same severity levels, and the rule
  is one finding per defect, with a named owner for each defect class that two skills could report.
- A finding now needs a consequence at the project's current stage: a practice that is only due
  later (structured logs, alert drills, load tests before launch) is recorded as not applicable,
  not reported. Settings that live in a vendor dashboard and cannot be read from the repo are one
  low-level finding per domain, or a line in the reply when the repo's docs state them as set.
- A defect one domain hands to another now carries its file, line and consequence, and the
  orchestrator checks that each handed-on line ends as a finding or a recorded reason. Each audit
  worker is told which domains are in the run.
- `craft-audit` starts every domain's worker at once when the session does not stop for a
  permission prompt on each call, so the domain audits take as long as the slowest one (about two to
  three minutes on the test apps) instead of the sum of their waves. Where each call prompts, it
  still runs four at a time.
- Every audit-checklist item now names the sections of its reference that an audit needs, and the
  worker reads the findings format as one file, so a worker no longer opens the shared format files
  or reads a reference end to end. Named sections are the minimum: a worker also reads a
  reference's Quick-reject checklist and any section whose heading matches what the project has.
- The findings format every audit worker reads now holds one table, "One owner where two domains
  see the same defect". Each worker loads only its own skill, so an ownership rule written in the
  other skill's file never reached the worker that had to stand down; the table does. It covers
  consent and replay, checkout claims, policy links, statements the code makes untrue, loading and
  error states, input checks, uploads, client-set fields, model routes, request limits, timeouts,
  unbounded lists, configuration, deletion leftovers, repeated payment events, read-then-write
  counters, unchecked writes and calls, personal data in telemetry, and lint against CI gates.
- `craft-audit` ships the worker brief as a file (`references/worker-brief.md`), copies it and the
  findings format into the workspace with one command, and sends each worker a few lines with its
  own values. It used to retype the brief and paste the format into every worker's message. Each
  worker writes its own `plan.md` from `discovery.md` and its skill's checklist; the orchestrator no
  longer writes ten plans before any audit starts.
- `craft-audit` has discovery reviewed while the domain workers run instead of reviewing plans
  first; only a misidentified stack restarts the workers. After the workers return, each "seen
  outside this domain" line goes to the worker of the domain that owns it, which answers with the
  finding that covers it, a new finding, or the reason it is not one. Those follow-ups (with the
  accessibility item for compliance, which needs the interface findings) go out once, in one
  message, and run while the orchestrator gates and pools the findings.
- Measured on three test apps with planted defects, two audit runs on the old text and eight on the
  new (Sonnet workers, scored by separate agents against written answer keys; a single maintainer's
  test, not a benchmark). Planted defects found on the largest app: 67 to 68.5 of 79 before, 76 to 77
  after. False alarms on a clean app: 22 to 26 before, 0 or 1 after. The same defect reported by two
  domains on the largest app: 50 pairs before, 3 to 6 after. Output files that pass the findings gate
  as written: 2 of 28 before, 31 of 31 after in each of the last six rounds. A whole audit of the
  smallest app, start to finish: 18 min 21 s before; 6 min 28 s to 8 min 56 s after over eleven runs, the
  last two both 6 min 58 s (about 2.6 times faster), because the domain audits now start together.
  A single worker is no faster (60 to 180 seconds) and uses about the same number of tokens. The
  slowest worker sets the floor: about 80 s of setup, 115 to 176 s of audits and about 140 s of
  follow-ups, merging and the tracker. One round with a smaller worker model (Haiku) was slower
  (132 to 279 s a worker) and found fewer real problems (30 against 41), so the default stays.
- Four checks no longer fire where they are not yet due: a bot check on a form that already has a
  rate limit, a data export where no law or promise requires one, a base image on a version tag
  with no digest, and a browser test suite on a server-rendered app tested through HTTP.
- New detection rules: error tracking is checked per process entry point (a worker started on its
  own needs its own init), ORM schema code is compared with what the migrations create (`schema-drift`), and
  two unordered writes to one record are reported (`write-race`).
- `postgres-standard.md` gains five clarifications, each checked against the vendor's own
  documentation on 2026-12-23 and none reproduced on a database: the migration index covers
  Drizzle 1.0's per-migration folders (1.0 is a release candidate), a one-connection pool makes
  concurrent requests wait where one instance serves several at once, `set_config` pins on RDS
  Proxy where `SET LOCAL` does not, which poolers now support named statements (the ban on them
  stays), and postgres.js 4.x is untested under the profile. No number or prescription changed:
  on RDS Proxy, `SET LOCAL` is offered as an alternative, not required.
- Ownership of defects two skills could both report is settled in more places, from the contradictions
  audit workers logged on three test apps and two rounds of outside review: lint scripts that cannot
  fail are `craft-lint`'s and CI wiring is `craft-infra`'s; limits on routes that call a model are
  `craft-ai`'s; an untrue deletion confirmation is `craft-compliance`'s (`craft-security`'s when
  compliance is not in the run); a webhook event committed before an effect that calls another
  service is `craft-backend`'s, before database-only writes `craft-db`'s; job heartbeats are
  `craft-observability`'s; branch protection is `craft-infra`'s to list. Two findings in one domain
  never share a class and a resource.
- A further set of ownership and severity rules, taken from the errors left in the scored runs:
  a record another user or team can reach today is `craft-security`'s finding alone when that skill
  is in the run (`craft-backend` and `craft-db` name it and keep their own class for a gap nobody
  can reach yet); a login check made only in middleware is `missing-authn`, a permission check made
  only there `authz-check-skippable`; a missing timeout on a call to another service is
  `craft-backend`'s and `craft-infra` keeps the platform's own limits; a missing staging environment
  is not a finding before launch or where the docs defer it to a named point; text lost on leaving
  a page is `craft-frontend`'s and only for long text or many fields; a removed focus outline is 🟡
  unless a keyboard user cannot finish sign-in, checkout or the main action; a stock library default
  is reported only with the loss it causes in this app; a worker process that never starts error
  tracking is `craft-observability`'s `no-error-tracking`.
- New checks from the same source: a plain Postgres `CREATE INDEX` on a table that holds rows and
  takes user writes (🟢 before launch); an identifier column with no unique rule even before
  anything looks it up (🟢); a sign-in or reset route that forwards to a hosted provider with no
  limit of its own; a fetch in an effect with no abort or late-response guard (`fetch-race`); a
  form that writes a record with no check in the browser while the server also accepts junk; a raw
  ORM or driver error, which can carry a query's bound values, in a log line or a capture call. The
  sample Sentry scrubber now blanks every exception message of an event whose error chain holds a
  database error (node-postgres errors are recognised by class, since their `name` is "error"), and
  drops the event's extra data and console breadcrumbs. `@typescript-eslint/ban-ts-comment` joins the
  lint rule list, so a `@ts-ignore` is reported with the `any` uses.
- `craft-security` now checks database grants and row-level security whenever the browser holds
  the project's public key, even if the app's own code only signs users in there (anyone can take
  the key from the page and query an unprotected table), and its server-side access check covers
  jobs and scripts as well as routes, and follows a query into any view, SQL function or row-level
  security policy it relies on. A raw database error in a log is 🟡 when it can carry only
  contact details or a token that opens no account, 🔴 when the query binds a login secret or
  payment, health, message or children's data.
- `craft-compliance` answers the six "you can get sued before your first sale" traps that circulate
  among people building with AI tools (no age question, remote Google Fonts, session replay on by
  default, a launch email with no unsubscribe link or address, checkout without renewal terms, no
  registered copyright agent): `references/applicability.md § The six traps people quote` gives what
  each rule really says next to the quoted figure and the checklist item that tests it. Remote fonts
  are now always reported, at 🟢 when the repo shows no EU or UK users.
- Skill descriptions were tested for routing by simulation only: three independent runs chose the
  expected skill in 43 of 43 cases from the descriptions of the thirteen skills and nine competing
  ones. The `claude plugin eval` suite under `evals/` has not been run.
- `claim-verification.md` moved from `craft-audit` to `craft-compliance`.
- `craft-ux`: `redesign-audit.md` is merged into `review-protocol.md`.
- `craft-fix` behaviour: it takes over another run's marker only if you confirm that run is
  abandoned, it asks before every commit, and it writes a plan for your approval before any fix
  that changes how data is deleted, how consent is recorded or what marketing is sent.
- `craft-ux` `description:` now covers auditing, reviewing, and hardening UI and design systems.
  "Designing", "redesigning", "polishing", "make this look better", and "fix the styling" are
  gone; the description points page design at a style engine.
- `craft-ux` `SKILL.md`: new "Visual direction: hand-off" section, a table of which installed
  skill owns each need (`design-taste-frontend` by default, `impeccable` on request; Emil
  Kowalski's motion skills; the GSAP skills; `break-ui`; `mobile-native`; React Bits), with
  sources. Without the engine installed, craft-ux says so and limits itself to hygiene.
- `anti-patterns.md`: new "The default look" check. Five recognisable clusters (warm editorial,
  dark neon, broadsheet, the SaaS card kit, template chrome), each with listed traits. A surface
  is flagged when it shows two traits of one cluster that neither the brief, the brand, nor a
  specific product fact explains. Reported 🟡 with the matched traits; the fix is a style-engine
  run, never a palette or font from craft-ux. "Forced novelty" now applies to task UI only.
  Tested blind on six builds of one brief: it flagged the builds made with `craft-ux` 0.7.1, with
  no skill, with Emil Kowalski's skill, and with UI/UX Pro Max, and passed the Taste Skill and
  Anthropic `frontend-design` builds.
- Audit checklist (sourced by `craft-audit`): the visual-quality, color, and card items now point
  at the files that hold them, and a new item flags the default look.
- `review-protocol.md` holds the visual acceptance rubric (moved from `visual-design.md`, with an
  Identity row). `live-audit.md` holds the rendered-check rules.
- `layer-1-tokens.md` absorbs the color role table, brand vs component-library semantics, the
  pair and state rules, and token-format matching; the font suggestions and "do not ban
  Fraunces" text are gone. `layer-2-primitives.md` absorbs dark-mode pairing; `layer-3-components.md`
  absorbs card containment, anatomy, semantics, and review.
- `composition.md` is now "Page & dashboard hygiene". The stock landing-page section sequence,
  above-the-fold composition, social-proof placement, layout rhythm, landing spacing, and
  "Expression with a purpose" are gone.
- `layer-5-motion.md` is the motion floor; designing motion goes to the installed motion skills.
  Five hygiene rules from the removed motion files are kept in craft-ux: backward fill on delayed
  CSS entrances and hover effects gated on hover-capable devices (`layer-5-motion.md`); commit on
  release and pointer capture for custom drags (`layer-2-primitives.md` → Touch and Mobile);
  toast timers that pause while the tab is hidden (`layer-3-components.md`).
- `foundations.md`, `building-a-design-system.md` and the redesign workflow: direction comes from
  the brand or a style engine; the redesign workflow is a hygiene pass before and after it.
- `craft-frontend`: the hand-off line names UI hygiene, not visual polish.
- `THIRD_PARTY_NOTICES.md`: the two removed sections give way to the MIT notice for the vendored
  `web-interface-guidelines.md`, which was missing.
- A second outside reviewer (a stronger model, one job per skill area, whole branch diff) found
  defects the first reviewer's consistency questions had not, and each was checked against the files
  and the vendor's or regulator's own documentation before it was changed. Among them: sample code
  that leaked or mis-measured (an HTTP client error's headers and body in logs, a contrast script that
  rounded a failing ratio up, a stock decrement that accepted a negative quantity, a backfill that
  could overwrite a newer value); incident steps in the wrong order (a leaked key replaced before the
  leak was closed, a compromised package rebuilt before it was contained); rules stated too widely (a
  child-abuse reporting duty tied to public content, a privacy signal counted as honoured because it
  was read, embeddings called training, a restrictive policy treated as granting access); and
  permission to run a project's scripts without first reading what they run. The development
  validators gained the checks the review showed they lacked, and the worked example lost two
  findings the current skills would not write. That reviewer read the branch three times; the third
  time it was asked only for defects that could cause harm, and those were fixed too: a payment
  example that described an order lock without coding it, tracing and analytics samples that sent a
  reset token in a URL to the vendor, an infrastructure workflow that gave pull-request code cloud
  credentials, a token gate and a test loop that could pass after a failure, and an age check that let
  a missing birth date through. The skills now ask before running anything from code the user says
  is not theirs. Later passes were limited to what the previous fixes had changed, and several of
  their findings were defects in those fixes. Three sample families kept failing review by one missed
  case at a time, and each now has a test that runs the sample instead: the payment example freezes an
  order's amount once payment starts (36 cases on Postgres with stub providers), the masking samples
  pass a table of tokens planted in every URL position against every vendor sink (91 of 178 cells
  failed at first; the table has since grown to 1,704 cells, all passing), and the two validators pass a mutation test that rewrites the example one
  Markdown-equivalent change at a time (150 rewrites were misread before; the test runs in CI).
  A worker round on the three test apps after the last of these fixes scored as the round before
  them did: 77 of 79 planted defects on the largest app, all ten on each of the other two, no false
  alarm and no defect filed twice in one domain, and all 31 findings files passed the validators.

- After the outside review, the code samples in the skills were run instead of read, and the
  claims that depend on a vendor were checked against that vendor's own documentation on
  2026-12-24. The runs covered Fastify 5 and Hono error handling, transactions on Postgres 17,
  Sentry's Node SDK 8 to 10, the web-vitals beacon in a browser, Next.js 14 and 15, Jest 30,
  Nuxt 4, Prisma 6 and 7, and the Postgres 18 and 19 features on real 18.7 and 19.0 servers.
  Corrections that came out of it: a refused request keeps its own status and headers in the
  error contract; a transaction helper that fails when a statement error was swallowed; a
  request-scrubbing sample for Sentry that was tested on three SDK versions; Prisma 8's renamed
  migration commands; `REPACK (CONCURRENTLY)` and what it requires; a Supabase function still
  has to check its caller when JWT verification is on; and a warning that Prisma drops a tenant
  filter whose value is `undefined`. Not run: samples that need a hosted account, and the
  client half of the two-user Supabase test, which needs the local Supabase stack. Its database
  half was run as SQL.

### Removed

- `craft-ux` references: `visual-design.md`, `color-and-surfaces.md`, `cards.md`,
  `starter-kits.md`, and `references/motion/` (`emil-craft.md`, `fluid-gestures.md`,
  `jakub-polish.md`, `jhey-experimental.md`), about 2,260 lines. About 120 lines of hygiene moved
  into the files above; the motion files are covered by the installed `animate`,
  `review-animations`, `animation-performance`, and `mobile-native` skills, and by the GSAP skills.
- `scripts/verify-palettes.py`, `scripts/test-verify-palettes.py`, and their CI step.

### Plugin directory compliance

The Claude plugin directory refused `craftsman` 0.7.1 (`79889c7`) on Nov 6, 2026 under its
policy for organizations that are not Verified: such a plugin may ship only Markdown, text, JSON,
YAML and PNG/JPEG/GIF/WebP/ICO files, and its text may not read a credential from the user's
machine. `plugins/craftsman` now ships only Markdown, JSON and one PNG.

- `craft-audit`: `validate-findings.mjs` and `validate-synthesis.mjs` moved out of the plugin to
  the repo's `scripts/` (maintainer and CI use only). Every rule they enforced is now a written,
  mandatory checklist the orchestrator applies by reading the workspace: the Findings gate in
  `references/findings-gate.md` and the Synthesis gate in `references/synthesis.md`.
- `craft-lint`: `eslint-rule-audit.mjs` moved to the repo's `scripts/`. The new reference
  `references/resolved-rule-extraction.md` gives the same extraction as manual steps using the
  target project's own installed ESLint.
- `craft-ux`: the four scanner fixtures (`.tsx`, `.ts`, `.css`) are now byte-identical fenced
  blocks in `references/scanner-fixtures/README.md`, with steps to write them to a scratch folder.
- Plugin icon is now `assets/craftsman-mark.png` (512 px, no metadata). The SVG sources and the
  README's workspace preview moved to the repo-root `assets/`, which does not ship.
- Reference docs no longer show credential reads in examples (`config.md`,
  `serverless-vs-server.md`, `frontend-testing.md`) or commands that download and run a package
  (`npx` in `sentry.md`, `flake.md`, `supply-chain.md`, `craft-security` `SKILL.md`). The advice
  itself is unchanged: validated env schema, installed and pinned tools.
- New `scripts/check-directory-policy.mjs`, run first in CI, re-implements the directory's file
  and text rules over `plugins/craftsman` so a non-compliant change fails the PR. CI also checks
  the worked example against `scripts/validate-findings.mjs`.

### Added

- `taxcraft` settled-positions rule. An owner-settled position was reopened by a later agent
  because the settlement lived only in a workpaper addendum nobody was obliged to read. Each scope
  now keeps one operative register, `<scope-root>/decisions/settled-positions.md`, as the
  canonical owner of settlement state:
  - `SKILL.md`: router step and a STRICT rule. Read the register before proposing a changed
    treatment, calling an item open, or issuing any reviewer brief; reopen only when the row's
    `Reopen only if` condition is met by new facts about that item, and only with the owner's
    decision; a rule that merely bears on a settled item is reported as a risk; every reviewer
    brief includes the register; an owner fact does not settle dependent legal conclusions, and
    `analysis` / `verified` are provenance, not owner approval.
  - `supersession.md` §8 (new; the doctor section moves to §9): register vs. immutable memos,
    Basis provenance, reopen protocol, change order of operations with open-period (entry and
    Lock together) and closed-period (correcting entry) branches, explicit ledger anchoring, and
    the statement that a matching Lock detects drift but does not prove authorization.
  - `layout.md`, `naming.md`: canonical location and `<PREFIX>-S<NNN>` IDs; marked operative.
  - `templates/settled-positions.md.template`: the designated table's schema and rules, plus
    sections for decided-but-undocumented, documented analysis, and not-settled items.
  - `tools/workspace-doctor`: the register is no longer treated as a decision memo by the lineage
    check, is scanned as operative prose, and gets a new report-only shape check (one designated
    table, headers, row width, no pipes in cells, IDs, Anchor, Basis vocabulary, ledger Lock and
    entry date, Evidence files inside the workspace, stranded rows). 43 new fixture tests.
  - `evals/settled-positions.md` (eleven synthetic behavioral cases: settled, partially settled,
    triggered, untriggered, owner-approved supersession in open and closed periods, reviewer
    briefs, matching Lock without authorization, a Lock that cannot represent the entry) and `evals/validate_settled_positions.py`
    (structural contracts, template/doctor header agreement, filled template passes the doctor);
    added to CI.

### Fixed

- `taxcraft` `tools/transcript-parser`: Wage and Income transcripts in the layout the IRS Online
  Account serves from October 2026 (`Form W-2: Wage and Tax Statement`, `Schedule K-1 1065: …`)
  returned no `wage_income_items`. The block parser now reads all three layouts — legacy dot
  leaders, the plain-heading 2026 layout, and the colon-heading layout — and recognises
  Schedule K-1 and Form 3922 blocks, which earlier versions skipped in every layout. Each item
  now also carries `form_code`, `recipient_name`, `recipient_tin` and `submission_type`.
- `taxcraft` `tools/transcript-parser`: a credit balance (`Account balance: -$20,000.00`) parsed
  as `0.0` because the sign preceded the `$`. All labelled amounts now keep their sign.
- `taxcraft` `tools/transcript-parser`: `tax_period` was empty for 2026 transcripts that print
  the period as `12-31-2025`.
- New offline self-test `tools/transcript-parser/test_transcript_parser.py` with synthetic
  fixtures for each layout; added to CI.

## [0.11.1] (2026-10-01)

Marketplace `0.11.1`; `craftsman` moves to `0.7.1`; `taxcraft` moves to `0.4.1`.

PATCH: answers the Anthropic directory review of `craftsman` 0.6.0 (`ICON_MISSING`,
`BINARIES_NOT_INSPECTED`) and applies the same hygiene to `taxcraft` ahead of its own submission.
No skill trigger or checklist changes.

- Both `plugin.json` manifests gain the directory listing fields: `icon`, `documentationUrl`,
  `supportUrl`, `privacyPolicyUrl`. `taxcraft` gets a mark (`assets/taxcraft-mark.svg`) in the
  same style as `craftsman`'s; the Codex manifest references it as `composerIcon`/`logo`.
- `craftsman` ships no binaries. The 1.9 MB hero PNG and social-preview JPG were never used by the
  plugin; they move to the repo-root `assets/` (README link updated). The plugin is now Markdown,
  three `.mjs` scripts, and two SVGs.
- `craft-audit` → `workspace.md`: new hard rule for secret values. A credential finding cites
  `file:line` and the variable name, never the value, and the audit does not open `.env` /
  `.env.local` to confirm one. Closes the one path by which a secret could land in a workspace file.
- `PRIVACY.md` now covers `taxcraft`: what its Python tools run, that the dependency preflight only
  probes and never installs, that the PDF fixtures are synthetic and regenerable from
  `make_fixtures.py`, and a note that tax documents carry SSNs/EINs the agent will see.

The remaining directory findings (`MCP_FORWARDS_CREDENTIAL_ENV`, `RUNTIME_FETCH_EXEC`) are
pattern hits on documentation: `process.env.*`/`SENTRY_AUTH_TOKEN` in advice about the user's
code, and `curl -sI` verification tips. Neither plugin has MCP servers, hooks, `bin/`, or any
download-and-run step; nothing to change.

## [0.11.0] (2026-09-25)

Marketplace `0.11.0`; `craftsman` moves to `0.7.0`; `taxcraft` is unchanged at `0.4.0`.

MINOR: two new `craft-db` references (`postgres-standard.md` and `driver-migration.md`)
and new sections in three others. The former is the canonical, scoped Postgres profile;
the other references explain implementation rather than set competing requirements.

The problem this release answers: `connection-pooling.md` recommended postgres.js as *the*
Postgres driver for Drizzle and told readers to switch to it. Behind a transaction-mode pooler
(PgBouncer, Supavisor, RDS Proxy), which is how most managed Postgres is reached from serverless,
that advice leads to production failures that don't show on a laptop:
- concurrent requests hanging on pipelined queries that never reach Postgres (observed behind
  Supavisor; unverified for other poolers);
- two driver defects that apply behind any pooler: `max_pipeline: 0`, the obvious fix, makes
  every transaction fail, and a connection lost mid-transaction wedges the pool slot forever.

The guidance was also silent on where timeouts actually take effect behind a pooler, on
transaction deadlines, on migration connection paths, and on what a test may connect to.

- `connection-pooling.md`, rewritten around node-postgres:
  - driver choice behind transaction-mode poolers, with the failure mechanisms;
  - runtime vs direct connection URLs with fail-closed guards and explicit verified SSL;
  - a pure `buildPoolConfig` plus a singleton with error handlers on idle *and* checked-out
    clients, and platform suspension helpers;
  - serverless-first sizing (`max: 1`) with a fleet budget against an enforced instance ceiling,
    and worker sizing;
  - timeouts via role defaults and `SET LOCAL` rather than dropped startup parameters, with
    separate runtime and migration roles;
  - a transaction helper, built on the ORM's transaction on an explicitly checked-out client
    (so savepoints nest correctly). It enforces a wall-clock deadline checked before COMMIT, reports
    a timeout or lost reply around COMMIT as an unknown outcome, destroys failed clients, passes an
    `AbortSignal`, and rethrows the original error; when rollback also fails before the deadline,
    it keeps that failure on `rollbackError` (and `cause` when free);
  - pooler-specific behaviour (leak / pin / reject / drop) separated from driver defects;
  - session locks and LISTEN confined to singleton modules;
  - shared-pool readiness, DB telemetry, error classification, and bounded retries;
  - an expanded quick-reject table.
- `driver-migration.md` (new): the playbook for moving postgres.js → node-postgres.
  - Inventory, then a result-shape and type-compatibility table. This covers Drizzle's
    pass-through parsers, standalone clients vs Drizzle-wrapped ones, and the `QueryResult`
    envelope.
  - A `rowsOf` helper, option mapping, raw-API rewrites, a verification gate on real Postgres,
    and interim mitigations.
- `seeding-and-testing.md`:
  - test-database safety (loopback only, no override flag, lazy pool singletons with an
    import-graph check and a runtime guard in unit tests, PGlite vs loopback Postgres by what the test proves);
  - standard database suites T1–T8, with sketches for connection-loss and in-flight-count tests;
    Docker-free connection tests use a throwaway local Postgres cluster at the production major;
  - a dated, loopback-only COMMIT-outcome proof in `docs/postgres-commit-proof-2026-09-25.md`
    with the repeatable harness `scripts/repro-pg-commit-outcome.cjs` and
    CI guard test `scripts/test-repro-pg-guard.cjs`;
  - the rollback helper moved to node-postgres.
- `migrations.md`: "Where and how migrations connect" covers the direct/session URL, the migration
  role with session timeouts before `BEGIN`, never in the build or at boot, local-only push,
  registered non-transactional steps, and drift and journal checks in CI.
- `craft-db/SKILL.md`: a standing opinion on pooler-safe drivers and bounded transactions, the
  reference index, and new audit-checklist items (driver/pooler, pool construction,
  connection targets, timeouts and roles, the transaction helper, the migration apply path, test
  safety and suites, DB health and retries).
- `access-patterns.md`, `integrity.md`, `schema.md`, `craft-testing/backend-data-testing.md`,
  `craft-audit/recommended-stack.md`, `craft-infra/runtime-health.md`, and
  `craft-infra/scale-resilience.md`, `craft-infra/ci-cd.md`, and `craft-infra/iac.md`: cross-links to the transaction helper and test safety; the
  default Postgres pick names the connection pattern; test migrations use the real guarded runner;
  the Docker-free fallback uses a throwaway local cluster for connection tests; and Postgres
  readiness, timeout, and manual migration release guidance follows the same pool and role rules.

## [0.10.0] (2026-09-11)

Marketplace `0.10.0`; `taxcraft` moves to `0.4.0`; `craftsman` is unchanged at `0.6.0`.

MINOR: a new reference file (`supersession.md`) and a new template land in the tax skill. The
versioning policy above is amended in this release to say what it always meant: for the tax
skill, whose references are its sibling `*.md` files, a new sibling is a new reference.

The problem this release answers: without version control in the workspace, agents preserved a
changed answer by annotating in place — a `§0a Update (date)` block prepended above the old
analysis, strikethrough over the old figure, a paragraph "kept for the audit trail". The
superseded answer then sat physically above the current one and the next reader met the wrong
answer first. The skill had supersession contracts for computed runs and parsed documents, and
none for prose.

- `supersession.md` (new) — single source of truth for how a changed answer is recorded in
  prose. Operative files state one current answer and are rewritten whole; reasoning lives in
  immutable decision memos under `<scope-root>/decisions/`; a memo body is never edited and the
  one permitted later edit is filling `Superseded by`. Correction vs. decision (a memo records a
  changed conclusion, not a changed keystroke). Retain vs. prune in three buckets: acted-upon and
  judgment-changed keep the superseded memo; a placeholder displaced by arriving evidence, with
  nothing acted on in between, is pruned after one closure line in `open-questions.md`. Evidence
  is never deleted. Interruption-safe order of operations. Registers list current positions only.
  Grounded in AU-C §230 / PCAOB AS 1215, which do not require superseded drafts or preliminary
  thinking to be retained.
- `templates/decision-memo.md.template` (new) — labelled header (`Memo ID`, `Issued`, `Scope`,
  `Tax years`, `Supersedes`, `Superseded by`), conclusion first, facts as pointers, authority,
  analysis, alternatives rejected, operative files rewritten, bucket if superseding.
- `SKILL.md` — `## Supersession rule (STRICT)` router summary beside the anti-duplication rule;
  `supersession.md` in the sub-skill table; doctor row updated.
- `naming.md` — "Decision memos": folder, date-first filename, `DEC-<YYYYMMDD>-<scope>-<topic>`
  ID, same-day suffix; IDs never recycled.
- `layout.md` — `decisions/` under `workspace-profile/`, `individual/`, and `entities/<slug>/`,
  listed among the permanent-file folders.
- `templates/tax-elections-and-positions-register.md.template` — `SUPERSEDED` dropped from the
  evidence-status vocabulary; a superseded position's row is removed and its memo carries the
  history; "Elections considered and not made" holds a one-line disposition plus memo ID, not the
  reasoning. Trackers and ledgers (open-items tracker, follow-up log, journal entries,
  `open-questions.md`, `pending-docs.md`) are classified as event records: rows are appended,
  closed, or withdrawn per their own templates and corrected by correcting row, never rewritten.
  The state-versus-event test in `supersession.md` §1 decides which rule a table follows.
- `templates/open-questions.md.template` — `R2` example showing the bucket-(c) closure line.
- `templates/CLAUDE.md.template` — pointer-map entries for `decisions/` at each scope; stays a
  pointer map.
- `accounting-101.md`, `intake.md`, `close-estimate.md` — one-line cross-references: the
  permanent/current split governs prose too; a `tax-summary.md` row edit is a fact update, not a
  supersession event; an estimate rerun is run supersession and needs a memo only if a judgment
  also changed.
- `tools/workspace-doctor` — two new report-only checks with fixture tests:
  `check_in_place_prose_history` (update-block, update/revision, dated-update and
  history-section headings, strikethrough, audit-trail retention prose, in operative Markdown
  under the three workspace roots; fenced code ignored; records folders and append-only logs out
  of scope; CommonMark fences tracked by marker and length) and `check_decision_memo_lineage`
  (unique `Memo ID`, `Supersedes` and `Superseded by` lines present, reciprocal
  `Supersedes` / `Superseded by` pairs within a `decisions/` folder). Both print the
  path and a rule name, never the matched text or an ID. The README's privacy contract now states
  the three bounded content reads the tool performs instead of claiming a single exception.

## [0.9.0] (2026-09-11)

Marketplace `0.9.0`; `craftsman` moves to `0.6.0`; `taxcraft` is unchanged at `0.3.1`.

MINOR, and a correction rather than new work. The `craftsman` content shipped in
[#19](https://github.com/gul-labs/craftsman-marketplace/pull/19) (`ad1b920`, 2026-09-06) added a new
`references/*.md` to an existing skill — `craft-audit/references/claim-verification.md`, 342 lines —
plus guidance in four other skills, but left the version at `0.5.0`. Under the versioning policy at
the top of this file, a new reference file in an existing skill is a MINOR bump.

The version string is what `claude plugin update` compares. An unchanged one makes the update a
no-op that reports success: an installed `craftsman 0.5.0` predating #19 answers *"already at the
latest version"* and keeps serving a `craft-audit` with no claim-verification reference, with
nothing to indicate the plugin is behind. Local installs were refreshed by hand; this bump is what
lets everyone else's update actually resolve.

No skill, reference, trigger, or line of guidance changes here — only the four version fields.

## [0.8.1] (2026-09-11)

Marketplace `0.8.1`; `taxcraft` moves to `0.3.1`; `craftsman` is unchanged at `0.5.0`.

PATCH: guidance edits within existing references plus a new check in the shipped
`workspace-doctor` script; no new skill, reference, or trigger change.

- `entities/partnership.md` — §704(d) year-end ordering vs §731 distribution-date basis (two
  different moments); zero-capital promote interests and Reg. §1.704-2; Item K/Item L blanks are
  facts to resolve, not basis conclusions; entity-scope `carryforwards.json` is mandatory at first
  close and reconciled to filed forms; ownership percentages come from the members schedule, not
  the signature block; tier-2 K-1s (pointer to `naming.md`); interest transfers are a
  fact-gathering exercise (§706(d)/Reg. §1.706-4, §742/§1012 vs §721/§723, §743(b)); unreported
  lower-tier cash gets a classification hold; two K-1 versions (pointer to `parsing.md`);
  extension status is "unverified" until IRS evidence exists — it is not assumed to be a BBA year.
- `entities/disregarded.md` — close step 1a: confirm the SMLLC's external results reach
  consolidated equity; the capital-flow symmetry invariant cannot see a missed P&L balance; no
  parent-side equity-method push-up.
- `reconciliation.md` — tracker-to-filed-form tie in the K-1/capital rec; tier-2 rows never in the
  upstream pivot.
- `naming.md` — tier-2 K-1 location/filename/README as the single home for that rule.
- `parsing.md` — positional/checkbox fields are confirmed from the rasterized page regardless of
  the text-quality gate; two versions of one document are settled by the issuer, not metadata.
- `scenarios/tiered-partnership-se.md` — tier-2 box 14a is that tier's fact; the 1997 proposed
  regulations' (h)(4) exception does not cure authority to contract; case-law/proposed-reg
  positions carry ⚠ and a counsel hold.
- `templates/carryforwards.template.json` — schema 2: `scope` discriminator with per-section
  `_scope`; entity sections (`section_704d_suspended_losses`, `credits_passed_through`, a typed
  per-year `section_6221b_election`); the recipient-basis structures `reconciliation.md` § 5
  already referenced (`partnership_outside_basis`, `scorp_stock_basis`, `scorp_debt_basis`).
  `init.md` prunes by scope at instantiation.
- `tools/workspace-doctor` — new `check_entity_trackers` (missing `carryforwards.json` /
  `books/capital-accounts.md`, entity type from the labelled `Entity type:` field; the one line of
  content the tool reads, documented in the README) with fixture tests (`test_doctor.py`),
  wired into the `taxcraft-evals` CI job so the fixture is a gate and not just a local run.

## [0.8.0] (2026-09-06)

Marketplace `0.8.0`; `taxcraft` moves to `0.3.0`; `craftsman` is unchanged at
`0.5.0`. This release answers the most consistent piece of user feedback on the
tax skill: PDF extraction of W-2s, K-1s, 1099s and 1098s was unreliable. MINOR
because a new shipped tool (`tools/form-parser/`) and new files under
`tools/pdf-extractor/` land; nothing is removed and legacy parsed JSON stays
readable.

### Why it was unreliable

- W-2s, 1099s and 1098s had **no parser at all**. They went through the generic
  extractor and were read freehand from `pdftotext -layout` output.
- The K-1 and return parsers are regexes tuned on one preparer's layout; a K-1
  from a different package silently returned zeros.
- Text was tried before vision even though `parsing.md` itself warned that
  layout text scrambles form columns.
- The "is this real text" gate was *more than 50 characters*. A PDF whose fonts
  carry no ToUnicode map produces long, dense symbol soup that passed it, so the
  image fallback never fired and the regexes returned nothing — quietly.
- There was no PDF fixture corpus, so none of this could regress.

### Added — `tools/form-parser/`

- **A declarative registry** (`doc_types.py`) of nineteen information returns —
  W-2, W-2G, 1099-INT, -DIV, -B (summary), -Composite, -NEC, -MISC, -R, -G, -K,
  -SA, SSA-1099, 1098, 1098-T, 1098-E, 5498, 5498-SA, 1095-A — each with its
  boxes (id, label, kind, label regex), anchor phrases for detection, and the
  arithmetic and tax-law **invariants** an internally consistent copy must
  satisfy: W-2 box 4 = 6.2% of boxes 3 + 7 and under the year's wage base (read
  from `rules/federal-<year>.json`), box 6 inside the Medicare band, 1099-DIV
  1b ≤ 1a, 1099-R 2a ≤ 1 and box 7 present, SSA-1099 box 5 = 3 − 4, 1099-K
  months sum to 1a, 1095-A annual totals tie and APTC ≤ premium each month, and
  seventy-one more. Adding a form is adding a registry entry.
- **`form_parser.py`** runs the new ladder end to end: AcroForm field values
  when the PDF has them (exact, nothing "read"), a vision skeleton the model
  fills from the rasterized pages (`--vision-prompt`), a text pass behind the
  quality gate, a per-field **merge** of the two reads (`--merge`) that lists
  every disagreement under `_extraction.review_required`, and the invariants.
  It emits the field envelope `parsing.md` promised in 0.2.0 (`schema_version:
  2`: value, state, source anchor, confidence, review) and refuses `--write` on
  a CRITICAL finding. A box the extractor did not observe is `NOT_PRESENT`,
  never 0.
- **A fixture corpus** (`fixtures/`): a deterministic pure-Python PDF writer
  produces a text PDF and golden JSON for every registry type, plus a fillable
  (AcroForm) W-2, a scanned W-2, a garbage-text W-2 and a deliberately wrong
  W-2, and `test_form_parser.py` proves the text pass reads every golden value,
  the gate rejects the garbage, the scan yields a vision prompt, and the wrong
  W-2 trips its invariant. `tools/form-parser/templates/` holds
  producer-keyed label overrides for vendor layouts.

### Changed — `tools/pdf-extractor/`

- **Text-quality gate** (`quality.py`): printable ratio, `(cid:N)` share,
  dictionary hit ratio, and `pdffonts` ToUnicode inspection yield `ok`,
  `suspect` (vision pass mandatory) or `garbage` (text discarded). Also detects
  the doc type from anchor phrases.
- **`envelope.py`**: the field envelope and the merge policy — both engines
  agree → 0.95 confidence, one-sided → 0.6, disagree → 0.3 with the alternate
  recorded and the path flagged for review.
- **`acroform.py`** (rung 0) via `pypdf` or `pdftk`, both optional.
- `pdf_extract.py` records producer/creator, page count, AcroForm fields and the
  quality report; `--mode form` returns PNGs *and* gated text; `--json`.
- `compare.py --fields a.json b.json` diffs two parsed documents box by box.

### Changed — `tools/k1-parser/`, `tools/parse-verify/`

- The K-1 parser no longer raises on an image-only or garbage-text PDF; it
  returns the PNG paths and a vision prompt, accepts `--merge`, and records the
  preparer package from the PDF producer with a per-vendor warning naming the
  boxes to confirm individually (1, 2, 4a/4c, 19, Item K, Item L).
- `verify.py` unwraps envelopes everywhere, routes every registry type through
  the declarative invariants, reports an invariant whose inputs were not
  observed as `not_evaluable` (INFO) instead of passing it on a phantom zero,
  and surfaces `review_required` paths as MEDIUM findings.

### Fixed — defects an adversarial review caught before release

Three independent review passes (tax-law correctness of the invariants,
silent-wrong-value paths, doc-versus-code consistency) each returned BLOCK. What
they found, all fixed here:

- **The merge tolerance was a percentage.** At 0.5%, a text read of `58,192` and
  a vision read of `58,483` differed by $291 and were recorded as *agreement* at
  0.95 confidence, never reaching the review list. Two engines reading the same
  printed number must produce the same digits; the tolerance is now half a cent,
  which covers rendering only.
- **An unread box-12 amount compared equal to a printed zero.** `null` and `0`
  are "we could not read it" and "the employer printed zero"; merging them at
  high confidence erased the difference.
- **Unobserved inputs could satisfy an invariant silently.** An absent code list
  summed to zero, a total skipped its unreadable members, and a guard that
  closed because a box was never observed reported nothing at all — which reads
  as "checked, fine". Aggregates now refuse to evaluate over an unreadable box,
  a blank box on a preprinted return still contributes zero, and a guard that
  closes for want of data says so as `not_evaluable`.
- **A text-only read of a form looked final.** A PDF whose text layer carries a
  plausible but wrong character mapping passes every text statistic while
  reporting numbers that were never printed. A single-engine form parse is now
  marked `vision_required`, carries a warning into the written document, and
  exits non-zero.
- **Six invariants would have fired on correctly issued forms.** W-2 boxes 4 and
  6 are the tax actually *collected*, so uncollected tax on tips or group-term
  life legitimately falls below the statutory rate. Both are now bounded on each
  side, with the shortfall allowed only up to the uncollected tax the employer
  reports in box 12 (code A or M for social security, B or N for Medicare) —
  a bare upper bound would have let a box 4 read as $2,000 where $3,100 was
  printed pass in silence. The box 1 versus box 5 deferral rule is gone
  entirely: FICA-exempt wages break it. 1099-R box 5 may exceed box 1; 1098
  box 4 refunds a prior year's interest; a 1095-A month can carry advance credit
  with a zero premium when coverage was terminated for nonpayment. The 1099-B
  gain tie now limits the market-discount adjustment to the realized gain, as
  Form 8949 does.
- **A missing check for the costly 1099-K misread**: box 4 backup withholding
  above box 1a gross is the classic transposition, now HIGH.
- **The Medicare lower bound omitted the additional tax.** A $250,000 W-2 must
  withhold 1.45% plus 0.9% above $200,000. Checking only 1.45% let a box 6 of
  $3,650 stand where $4,075 was withheld, $425 short, in silence.
- **Malformed tokens were salvaged into numbers.** Stripping every `$` and `,`
  before parsing turned `$1$2` and `1,2` into 12 — a fabricated figure that
  compares equal to a real one, which is worse than an unreadable box. Amounts
  are now matched against an anchored pattern, so an EIN, a phone number or a
  mangled token is compared as text.
- **Accounting negatives were read as disagreements.** `(500)` and `-500` are
  the same amount; comparing them as strings put clean reads on the review list,
  and a review list full of false alarms is one nobody reads.
- **`--force` silently bypassed the CRITICAL write block** the docs promised.
  It still overrides, because that is sometimes the right call, but it now
  stamps the override, its date, and every overridden invariant into the written
  JSON, so a forced write cannot be mistaken for a clean one.

### Changed — method and preflight

- `parsing.md` "PDF read discipline" is rewritten around the new ladder: forms
  are read by vision first and cross-checked by gated text; AcroForm is rung 0;
  merge and invariants are rungs 3–4; hosted document-AI services are an
  explicit rung 7 behind the machine-local file, with the "the document leaves
  the machine" disclosure. `intake.md` routes every registry type to
  `form-parser`.
- `dep-check` probes `pdffonts`, `pypdf` and `pdftk`, and gains `--self-test`,
  which runs the fixture corpus on the user's machine so "does the pipeline work
  here, with this poppler build" is answered before a real document is touched.
- CI installs poppler and runs the fixture tests, so a parser change that breaks
  a form fails the PR instead of reaching users.

## [0.7.0] (2026-09-04)

Marketplace `0.7.0`; `taxcraft` moves to `0.2.0`; `craftsman` is unchanged at
`0.5.0`. This release closes the gaps a full C-corporation record-book
remediation exposed, including four statements the skill made that produced a
wrong deliverable.

**MINOR is claimed for a breaking change, which the `0.x` line permits.** The
release adds two routed `scenarios/*.md` files and nine templates, and it
**breaks the persisted stock-issuance artifact format** — renamed enum members
and three new required fields. Under the versioning policy above, breaking
changes may still land in MINOR while the project settles; from `1.0.0` this
would require MAJOR.

### Breaking — stock-issuance artifacts must be migrated

Any `stock-issuance-audit-FY<YYYY>.json` or closing manifest produced before
`0.2.0` will fail validation. `migrate.md` gains **Phase M6b** with the enum
rename table and, more importantly, the fields that must be decided by a human
rather than scripted: `purported_issuance_evidenced` (a reviewed fact, never
inferred from the old status) and the jurisdiction codes and statutory citation
that now bind an authority to the jurisdiction it is claimed to state. Expect
some tranches to derive a different — and more accurate — status afterwards.

### Fixed — guidance that produced a wrong deliverable

- **§531 accumulated-earnings work no longer runs ahead of the §541 personal
  holding company test.** The skill described the two taxes side by side and, at
  the end of the AET section, suggested considering PHC risk "too". That is
  backwards: **§532(b)(1) excludes a personal holding company from the
  accumulated earnings tax entirely**. For an investment-heavy closely held
  corporation — the exact profile the skill called a common trap — the old
  ordering produced a Bardahl working-capital analysis and annual business-needs
  resolutions defending a tax the corporation cannot owe, while the real §541
  exposure went untested. `scenarios/ccorp-tax-reduction.md` now runs the §542
  test first, stops the AET work when the answer is yes, and carries the §565
  consent dividend and the §547 deficiency dividend as the actual cures.
  `entities/c-corp.md` states the precedence at the point of use.
- **The June 30 fiscal-year exception to the Form 1120 deadline.**
  `entities/c-corp.md` stated the general §6072(b) fourth-month rule only, which
  gives a June-30 C corporation a deadline two weeks after the real one. The
  third-month due date, the seven-month extension, and the pre-2026 sunset now
  appear with the rule.
- **The stock-issuance artifact could not express two of its own statuses.** The
  prose defines eight tranche statuses and makes `DISPUTED OR DEFECTIVE` override
  every other post-issuance status, but the persisted schema allowed only four
  values — so the two states the evals exist to protect,
  `PURPORTED ISSUANCE — CONSIDERATION UNVERIFIED` and `DISPUTED OR DEFECTIVE`,
  had to be misreported as `CLOSING_PENDING` or `FACT_CONFLICT`. Both are now
  first-class, derived from a new required tranche fact
  (`purported_issuance_evidenced`) that encodes the prose's own first question:
  does competent evidence show a purported issuance actually occurred? A clean
  gate set with no evidenced issuance is now an error rather than a silent
  `ISSUED_AND_RECONCILED`.
- **Washington was hard-coded into a state-generic schema and validator.** The
  securities-route enum offered only Washington's state routes, the
  reacquired-share capacity rule named only Washington, and the validator raised
  "requires validator extension" for every other state — while the prose makes a
  validated artifact a precondition to reconciling an issuance. A Delaware,
  California, Texas, or New York issuance therefore could not be reconciled at
  all. Routes are now generic (`STATE_REGISTRATION`, `STATE_EXEMPTION`,
  `STATE_NOTICE_FILING`, `STATE_FEDERALLY_COVERED_NOTICE`), the capacity rule
  covers the treasury and non-treasury branches with the arithmetic each implies,
  and the validator checks the shape and source family of an authority — an
  official `.gov` source, a substantive route per state — instead of a
  jurisdiction roster.
- **The shipped audit template carried a plausible fiscal year.** Two annual
  subcontrols shipped with `FY2000` where every other period said `REPLACE`, so a
  filled artifact that missed those two rows would validate with a real-looking
  period. They now carry `FY0000`, and a release check fails on any plausible
  year in the template.
- **§1244(c)(2)(C) is a numerical test, not a business-failure carve-out.** The
  substance was right and the framing invited the wrong reading; it now says so.

### Added — rules that were absent

- **`governance.md` → "Authority Chains and Drafting Integrity"**, twelve rules
  the skill applied nowhere: establish the legal existence date before reading
  any instrument; **authority chains must be acyclic** (disputed shares may not
  elect the director who validates them, a director does not elect himself, and a
  public filing naming an officeholder is a filing rather than an internal
  election); a table of what each filed document does and does not prove;
  execution metadata outranks recitals; **recital integrity as a defect class
  separate from signature dates** ("approved" means signed, no recital of events
  later than the instrument's own effective date, no anachronistic content, "as
  of" is not a licence); ratification is bounded and may not rewrite a recited
  capacity; the three-branch ratification triage with the "within the power of
  the corporation" caveat that may put a pre-existence act outside the statute
  altogether; capacity reconciliation belongs in an incumbency certificate;
  inventory the executed legacy instruments before drafting new policy; bilateral
  instruments need bilateral termination; the never-backdate exposure ladder
  including the **§6664(c) forfeiture**; and the privilege carve-out language.
- **`scenarios/pre-formation-binder.md`** — the formation-vendor binder executed
  before the entity legally existed, as a named fact pattern with recognition
  tells, the three separate defects it contains, a nine-step remediation
  sequence, and the things not to do.
- **`scenarios/information-returns.md`** — payer-side reporting, which existed
  only as two deadline lines and carried no thresholds at all. Thresholds are read
  from `rules/federal-<payment-year>.json` for the **calendar** year of payment
  even for a fiscal-year entity; **Form 8233, not W-8BEN**, supports a
  nonresident individual's treaty claim for US personal services; §861(a)(3)
  sourcing; the corporate exemption and its attorney and medical carve-outs;
  backup withholding and B-notices; the **aggregate ten-return e-file mandate**;
  IRIS/FIRE responsible-official governance; and §6721/§6722 as separate
  penalties on the same failure.
- **`scenarios/ccorp-tax-reduction.md`** gains shareholder-loan pricing under
  **§7872** with the demand-versus-term distinction — §1274(d) publishes the
  rates for debt issued for property and is not the authority for pricing a
  related-party cash loan — and a section stating plainly that **there is no
  constructive-wage rule arising from non-payment alone**.
- **`entities/s-corp.md`** states C→S conversion consequences as conditions with
  their own tests: §1375 requires accumulated C-year E&P, §1362(d)(3) termination
  requires three consecutive years and takes effect the following year, and §1374
  requires conversion-date valuations.
- **`scenarios/accountable-plan.md`**: an unsigned plan is not an arrangement in
  force and its effective date cannot precede execution; an annual reimbursement
  cycle falls outside both safe harbors, because the periodic-statement route
  requires at least quarterly statements.
- **`scenarios/stock-issuance.md`**: the adequacy determination is its own signed
  instrument made before the issuance, carrying the fairness findings in the same
  writing where the subscriber is interested; no retroactive true-up of money that
  arrived before a valid subscription existed; marital-property character is
  conditional and tracing-dependent.
- **`scenarios/corporate-records.md` → "Working registers the record set needs"** —
  the eight running schedules a remediation produces, the rule that registers
  carry evidence-backed statuses only, and the documents a closely held record set
  commonly lacks, including the brokerage trading mandate and the
  securities-counsel gate on an outside adviser.
- **Nine templates**: adequacy-and-fairness determination, incumbency
  certificate, bilateral termination and release, open-items tracker, tax
  elections and positions register, address/agent/titling register, related-party
  transaction policy, records retention schedule, and a compliance calendar built
  around the two clocks a non-calendar-year entity runs.
- **A stated portability rule** (`SKILL.md`). The skill ships publicly and had no
  rule against embedding a user's data; it now carries the three-bucket test, the
  prohibition on hard-coding a jurisdiction into a schema or validator, and the
  instruction to extract the rule and leave the engagement facts behind.

### Corrected after independent review

Three independent Codex reviews were run against this release: a tax and
corporate-law pass, an engineering pass, and a confirmation pass over the
applied fixes. The first two returned NOT APPROVED with 17 and 8 findings; the
confirmation pass found four of the applied fixes had left a contradiction
elsewhere in the skill, and those were fixed in turn.

**Two findings are accepted as designed rather than resolved**, and are recorded
here rather than claimed closed:

- The persisted stock-issuance artifact still carries six status values, not the
  eight in the prose. Pre-closing states are deliberately not persisted, because
  every tranche row requires a closing manifest; `scenarios/stock-issuance.md`
  now carries the full mapping and names the two machine-only values.
- The release assertions in `evals/validate_corporate_records.py` remain literal
  substring checks. They are brittle against rewording and cannot prove a rule
  survived intact. They are a regression tripwire, not a semantic gate.

The corrections that changed a stated rule:

- **An accountable plan does not require a signature to exist.** The release
  said an unsigned plan is "no arrangement". §62(c) and Reg. §1.62-2 ask what
  arrangement actually existed when the payment was made, and Publication 5137
  says the policy need not be written. A missing signature is a governance fact
  and preferred-evidence problem, not a tax conclusion. The annual-cycle rule is
  now tested item by item: an expense substantiated within 60 days is inside the
  fixed-date safe harbor whatever the employer calls its cycle.
- **A stock-adequacy determination need not be a separate instrument.** MBCA
  §6.21's comment says no explicit resolution is required and DGCL §152(a)
  permits the terms in the board resolution. A separate instrument is an
  evidentiary preference. Deferred consideration — notes, future services,
  partly paid shares under DGCL §156 — can also be lawful, so the guidance no
  longer bars issuance before payment in every state.
- **Backdating consequences are not automatic.** §7206 and 18 U.S.C. §1001
  require their own elements, and §6664(c) applies portion by portion under a
  facts-and-circumstances test. One false document is powerful evidence against
  reasonable cause; it does not forfeit relief for unrelated items.
- **The interested person does not eliminate every disinterested route.** Other
  qualified directors, and shares not owned or controlled by the interested
  person, can still supply approval. Fairness is not automatically the only route.
- **Form 1120's deadline is §6072(a), not §6072(b)** — current §6072(b) covers
  partnerships and S corporations — and the June-30 rule is the Pub. L. 114-41
  §2006 transition rather than a current-text exception. The general rule would
  put that deadline a month late, not two weeks.
- **§542(a)(1) is "at least 60%", not "more than 60%".** The §547 deficiency
  dividend has two clocks (90 days to distribute, 120 days for Form 976) and the
  §565 consent dividend creates shareholder-level tax with no cash.
- **§7872 imports its rates from §1274(d)** rather than displacing it, term and
  demand loans have different mechanics, and the §7872(c)(3) $10,000 exception is
  tested rather than assumed inapplicable.
- **A corporate officer is generally an employee under §3121(d)(1)** even when
  unpaid; the narrow regulatory exception needs no-or-minor services *and* no
  remuneration. Status and wage amount are separate questions.
- **§1375 looks to all accumulated E&P at year end**, including AE&P succeeded
  to in a reorganization, and §1374 does not require a separate appraisal of
  every asset.
- **§1244 outcomes are numerical.** The "operating startups pass, holding
  companies fail" summary contradicted the exception stated immediately above it.
- Attorneys' service fees report under §6041/§6041A while gross proceeds are the
  separate §6045(f) rule; §861(a)(3) has its own exceptions and mixed services
  allocate under Reg. §1.861-4; an IRIS Responsible Official needs authority, not
  a corporate office; 1099 recipient dates vary by form; and the retention floors
  for information returns, W-9s, and W-8s are three different rules.
- **Execution evidence is weighed, not ranked.** A trusted e-signature completion
  certificate and an editable PDF timestamp are not the same thing, and an annual
  report proves what was filed rather than good standing.
- **A two-party instrument does not always need bilateral termination**, and a
  mutual release is a separate bargain with carve-outs.
- The shipped stock **audit** template no longer pre-asserts satisfied tax
  positions or a Washington capacity rule under a placeholder jurisdiction; a
  release check fails any JSON template carrying a real jurisdiction's statute or
  URL, or a satisfied tax position. The **closing manifest** template still shows
  verified values, because a manifest exists only for a completed closing; it is
  now labelled a specimen and says so.
- **Binding an authority to its jurisdiction.** Each authority carries the
  two-letter code of the jurisdiction whose law it states, and its source must be
  an HTTPS `.gov` host. Where a host label equals the code, that proves it;
  otherwise a **named person must attest** to the match, recorded in the
  artifact. Substring and path matches are rejected. This closes the reviewers'
  proof-of-concept (a NASA page accepted as Washington authority, including via a
  `/wa/` path segment) without a roster of hostnames, and without rejecting
  legitimate state sites that do not carry their own code such as `mass.gov` and
  `cca.hawaii.gov`.

### Added — taxcraft governance doctrine

Carried forward from the previously unreleased entry; these ship in this release:


Gaps found while running a full C-corporation record-book build end to end:

- `governance.md`: **Conflicting-Interest Transactions in Owner-Controlled Entities** — test each
  statutory route on the facts: an interested sole director cannot supply qualified-director
  approval, only shares he owns or controls are excluded from the qualified-share route, and
  fairness applies where neither approval route is satisfied. Delaware's DGCL §144 is classified
  under its 2025 subsections. What the record should contain, and the fact that a corporate-law
  fairness record is not a §482, reasonable-compensation, or bona-fide-debt conclusion.
- `governance.md`: a **bylaws drafting pattern** — who adopts, no shareholder action before shares
  exist, issuance approval and the adequacy/fully-paid effect, certificate signature requirements
  versus the uncertificated information statement, indemnification in tiers (including the
  shareholder authorization a pre-issuance corporation cannot yet have), officers, and records.
- `governance.md`: **intercompany arrangements between commonly controlled entities** — there is no
  filed §482 "method election"; pricing support is best-method documentation measured against
  Reg. §1.6662-6(d), must exist by the return's filing date, must carry its true preparation date,
  and must be filed as counterparts on both sides. Plus §267(a)(2) timing and the payee-state
  consequence of the charge.
- `scenarios/corporate-records.md`: search the workspace (including the counterparty's folders)
  before recording a cited document as missing, and record `NOT_LOCATED` with the paths searched
  rather than "does not exist"; related-party and intercompany hooks into the new doctrine.
- `scenarios/stock-issuance.md`: the sole-director purchaser conflict route points at the new
  governance section instead of a generic reference.
- `entities/c-corp.md`: **§248/§195 first-year costs** — the Reg. §1.248-1(c) / §1.195-1(b) deemed
  election (no statement required), what is excluded (syndication costs), and the record-book link
  for who actually paid formation costs.
- `evals/corporate-records.md`: new prose cases **E21** (false disinterested-approval recital) and
  **E22** (cited pricing memorandum not in the entity's folder); the validator now pins the new
  doctrine. (Superseded in this release: the suite now runs E1–E27.)

### Fixed — independent review of the governance doctrine

An adversarial corporate-law/tax review of the governance-doctrine commit returned nine findings,
all applied before release:

- the qualified-**share** route survives an interested sole director — only shares he owns or
  controls are excluded (RCW 23B.08.730(2)); the fairness route applies where no unrelated
  qualified shares exist, and no draft may recite that a safe harbor was unavailable unless the
  ownership facts establish it;
- DGCL §144 as amended in 2025 separates director/officer, controlling-stockholder, and
  going-private transactions — classify the transaction before naming a route;
- the fairness route's documentation list is evidentiary, not a set of statutory elements;
- initial bylaws may be adopted by the incorporators **or** the board (RCW 23B.02.060); the
  articles may reserve issuance authority to shareholders (RCW 23B.06.210(1)); officers hold
  offices the bylaws describe, appointed by the board or a duly authorized officer (RCW 23B.08.400);
- advancement takes the statutory **unlimited general obligation** undertaking — unsecured, and
  acceptable without regard to ability to pay (RCW 23B.08.530(2));
- classify the parties federally before applying §482, §6662, or §267: a payment between an owner
  and its own disregarded entity is generally not a transaction between separate taxpayers, and
  neither an agreement nor an invoice makes one;
- Reg. §1.6662-6(d) documentation supports a reasonable-cause defense to the §6662(e)
  net-§482-adjustment penalties — it does not validate the price, create a deduction, or make a
  penalty impossible; services-cost-method use also needs a books-and-records statement of intent;
- "state tax follows the invoice" is replaced by per-jurisdiction classification, nexus, base,
  apportionment, and sourcing analysis, and §267(a)(2) is stated with its predicates;
- the lifecycle value stays `NOT_FOUND` — the only one the schema allows — with a stated search
  scope, and a counterparty-only copy is an internal record-control gap, not a filing defect;
- §248/§195: the deduction/amortization treatment is the **deemed default**; it is the choice to
  capitalize that requires a timely return. Founder-paid formation costs get contribution and
  constructive-payment analysis; abandoned issuance costs go to §165;
- the prose-eval gate is now labelled structure-only — it checks that each case states a mandatory
  result, and does not verify that the result is legally correct.

## [0.6.0] (2026-08-29)

The release that makes this marketplace a two-plugin repository. The marketplace version moves to
`0.6.0`; the plugins version independently from here on, and `craftsman` stays at `0.5.0` because
nothing in it changed. `taxcraft` ships its first release at `0.1.0`.

### Added

- **A dependency preflight for `taxcraft`, and one place that documents it.** The skill needs
  poppler (every PDF is read through `pdftotext`, never by eye) and two Python packages for the
  `evals/` validators. Claude Code installs a plugin's Node dependencies automatically and has no
  pip equivalent, so a fresh install is normally missing all three — and the skill documented the
  fix in three places that could drift apart. `skills/tax/dependencies.md` is now the SSOT: a
  per-layer detection and repair matrix covering plugin-install integrity, the runtime, poppler,
  the validator packages, and the optional fallback rungs (`ocrmypdf`, `bean-check`, `pdfplumber`).
  `skills/tax/tools/dep-check/dep_check.py` is the one-shot preflight that checks every layer and
  prints the platform-correct fix command; it exits 1 on a missing required dependency and never
  installs anything itself. `SKILL.md`, `parsing.md`, and the plugin README now defer to it instead
  of carrying their own copies of the install commands.

  The rule the preflight exists to enforce: propose, never install silently — and **if the user
  declines, stop the task that needed it.** `evals/validate_rules.py` exits 2 on expired tax data,
  so a gate that could not run is not a gate that passed, and stale rules produce confidently wrong
  numbers. No lower-fidelity substitute is permitted either; in particular there is no
  `Read`-on-PDF fallback when poppler is absent.
- **`evals/test_no_skill_writes.py`** — runs the whole eval suite a second time against a read-only
  copy of the skill. An installed plugin is read-only for most users, so anything that writes into
  its own skill directory is a latent failure that only shows up after distribution.


- **`taxcraft` (v0.1.0), a second plugin in this marketplace** — US tax and accounting workpapers,
  unrelated to auditing code. One skill (`tax`) covering 1040 / 1065 / 1120-S / 1120, disregarded
  SMLLCs, quarterly closes and estimates, carryforward and basis tracking, and corporate governance
  records. It does not file returns and it is not tax advice. Named `taxcraft` after checking
  collisions: `tax-pro` clashes with the IRS's own "Tax Pro Account" service and the industry's
  generic `-Pro` suffix; `craft-tax` reads as a Craft CMS plugin and would imply an eleventh
  craftsman audit domain; `taxbench` is taken twice. The marketplace description was widened to
  cover both plugins, and `README.md` gained an "Also in this marketplace" section.
  Three changes were needed to make the skill work as a distributed plugin rather than a
  workspace-local one: the eval harness derived the user's tax workspace from the skill's own
  install path (`ROOT.parents[2]`), which is wrong once the skill lives under `~/.claude/plugins/`
  — it now uses the working directory, overridable with `TAX_WORKSPACE`; a dozen docs and
  templates that pointed readers at `.claude/skills/tax/…` now use skill-relative wording; and one
  real client entity name left in a code comment was scrubbed.
- **`PRIVACY.md`** — the data-handling facts that were only in `SECURITY.md`, restated as a
  standalone policy so the plugin-directory submission has a real Privacy policy URL to point at.
  Adds one thing `SECURITY.md` left implicit: Craftsman transmits nothing, but the agent it runs
  inside sends your code to its own provider regardless, so "Craftsman transmits nothing" is not a
  claim that your code stays on your machine. Linked from `README.md` and `SECURITY.md`.
- **`craftsman` symlink at the repository root**, pointing at `plugins/craftsman`. This is a
  compatibility shim, not part of the plugin layout. A directory-submission made on 2026-08-04 is
  still pending review, and it may have recorded `craftsman` as its "path within repository" —
  which the move to `plugins/craftsman` would have invalidated. The symlink makes both the old and
  new coordinates resolve, so the pending submission stays viable regardless of what was recorded.
  Remove it once that submission is resolved.

### Changed

- **The tools layer no longer assumes the skill lives inside the tax workspace.** `workspace-doctor`
  and the surrounding tooling resolved paths against the skill's own location, which is wrong once
  the skill is installed under `~/.claude/plugins/`. Workspace paths now key off `$TAX_WORKSPACE`,
  falling back to the working directory; skill-owned files resolve through `CLAUDE_PLUGIN_ROOT`.
- **`scripts/check-invariants.mjs` now covers `taxcraft`** — both manifests parse, the three
  version fields agree, every marketplace `source` path exists, the `tax` description fits the
  length budget, and all 38 concrete router-table paths in `SKILL.md` resolve.
- **The reference-pointer checker is scoped by markdown block, not by a character window.** The old
  heuristic measured proximity in characters, which produced false negatives when a pointer sat
  near an unrelated skill's name. Pointers must now be syntactically attached to the skill that
  qualifies them. Three specific gaps closed, each pinned by a fixture — the checker self-tests
  against 11 fixtures before it validates anything.
- **`validate_corporate_records.py` is back in CI.** Its fixture loop needed `entities/test-corp/**`
  files that no clean checkout has. It now builds a `TemporaryDirectory`, points `WORKSPACE` at it,
  and materializes every file the artifact cites — the pattern
  `run_generic_specialist_fixtures()` already used.
- **Rewrote the three manifest descriptions.** Dropped the "Written by a software engineer of 25
  years, including at Microsoft and Amazon" sentence. It was authority-by-assertion in a product
  whose own non-negotiables are "plain-language findings, consequence before jargon" and "evidence
  over assumption, go look" — and "including at" was ungrammatical besides. Ex-FAANG is also close
  to inert as a differentiator in a directory of 2,282 plugins, where `A full worked example is
  included` does more work because a skeptic can verify it. The credential stays on the README,
  where a reader has already opted in, rephrased so it explains the standard rather than just
  asserting it. Characters reinvested in the searchable opener and the scope disclaimers.
- **Reworked plugin keywords.** The old list was half internal structure (`ux`, `frontend`,
  `backend`, `infra`, `lint`) and carried a bare `ai` tag that reads as "this is an AI plugin"
  rather than "this audits your LLM integration". Replaced with tags describing the situation a
  searcher is actually in: `vibe-coding`, `lovable`, `replit`, `bolt`, `v0`, `ai-generated-code`,
  `code-audit`, `llm-integration`, `prompt-injection`, `multi-tenant`.

  Scope note, so nobody re-litigates this later: keywords do **not** reach the Anthropic community
  directory. Zero of its 2,282 catalog entries carry a `keywords` field — the ingestion strips it,
  confirmed against a plugin whose own manifest declares keywords. The catalog keeps `name`,
  `description`, `source`, `homepage`, and sometimes `category`. This change is for the
  self-hosted marketplace, which is the install path the README documents; discovery in the
  directory rides entirely on `description`.

## [0.5.0] (2026-08-24)

### Added

- **`craft-ux` copy and decoration anti-slop catalog.** A new "Copy & Decoration Tells" section
  in `anti-patterns.md`, scoped to landing/portfolio/marketing surfaces: an em-dash ban, an
  eyebrow-count formula (greppable), ~25 production-tested tells (section-number eyebrows,
  scroll cues, fake version footers, decorative status dots), and a premium-consumer
  beige+brass palette tell with grep seeds. `composition.md` gains hero-discipline hard numbers,
  CTA intent/wrap/contrast rules, and layout rhythm caps (zigzag, marquee, split-header, bento
  cell count). `layer-5-motion.md` gains a Forbidden Animation Patterns section (the
  `window.addEventListener('scroll')` ban, GSAP `start: "top top"` pinning). Reference material
  informed by the current upstream `taste-skill`, re-scoped from its absolute-ban voice into
  craft-ux's flag-with-override-path disposition.
- **`craft-ux/references/motion/fluid-gestures.md`** — momentum physics for gesture-driven
  surfaces (sheets, drag, swipe, carousels): velocity handoff, exponential-decay momentum
  projection, rubberbanding, interruptible-spring principles (animate from the presentation
  value, blend velocity on reversal, decompose X/Y springs), Apple-style damping/response
  values, a gesture feel checklist, and material/vibrancy rules — scoped away from plain
  dashboards. Portions adapted from `emilkowalski/skill` (MIT; see `THIRD_PARTY_NOTICES.md`),
  which also prompted a correction to `emil-craft.md`'s Framer Motion hardware-acceleration
  claim to match current upstream docs.
- **`craft-ux/references/starter-kits.md`** — 19 vetted Google Fonts pairings (15 by use case +
  4 SaaS-landing Persuade-mode variants) and 15 palettes in this skill's token roles, every pair
  WCAG-verified (`scripts/verify-palettes.py`, CI-gateable). A mandatory variation protocol
  prevents deterministic "always the same pairing" generation: pairings and palettes are
  independent axes (285 combinations), rotation is required, and brief adjectives override the
  category default. Font/palette research informed by `ui-ux-pro-max` (MIT; see
  `THIRD_PARTY_NOTICES.md`); all values independently re-curated against craft-ux's own bans.
- **`THIRD_PARTY_NOTICES.md`** — MIT notices for the two upstream sources above.
- **Operational readiness in `craft-observability`.** A new `references/operational-readiness.md`
  covers the layer between "the service is instrumented" and "a human can operate it": naming the
  core business transaction and instrumenting its lifecycle, detecting stuck work and terminal
  states whose promised artifact never appeared, committing ops queries as a file rather than
  prose, separating expected business failures from system failures so customer mistakes don't
  bury real bugs in the error tracker, the on-call contract and a five-minute "is it broken?" tree,
  an acceptance drill (success, system failure, business failure, stuck detection, alert delivered),
  and measuring readiness from a source of truth with verified history instead of a currently-green
  check. Six matching audit-checklist items, maturity-aware rather than one-size-fits-all: the
  transaction, stuck-work, and delivery checks apply from day one, while team-shaped requirements
  (a backup operator, an ack convention, an escalation path) are gated on a second person actually
  being able to respond — so a solo pre-launch builder is not handed a pager rotation.
- **Cross-references for the new layer.** `grafana.md` now prefers a deep-link panel over a graph
  known to return no data; `slo-alerts.md` requires retained history behind the SLO window and
  points service-level on-call facts at one place; craft-audit's `recommended-stack.md` gains a
  Tier-1 row for "no way to see whether the core transaction finished".
- **`craft-audit/references/synthesis.md`** — the full step-7 synthesis protocol: findings-file
  validation, the by-hand fallback checklist, path binding, the remediation closure check, dedup,
  and ranking. Extracted from `SKILL.md` rather than newly written.
- **`craft-audit/references/delegation.md`** — the ≤3/>3 `(scope, domain)` threshold, the context
  budget split between orchestrator and subagent, subagent prompt requirements, and the
  write-capability fallback. Also extracted from `SKILL.md`.

### Changed

- **Skill trigger descriptions trimmed 28%** (11,377 → 8,122 characters across the twelve skills).
  Claude Code's skill listing has a character budget of roughly 1% of the context window, shared
  with every other skill the user has installed; on overflow it drops descriptions starting with
  the least-invoked skills, which would strip the trigger keywords from exactly the domain skills
  that rely on ambient matching. Trigger phrasing is preserved and front-loaded; the cross-domain
  boundary arbitration that used to live in the descriptions moved into a new `## Scope boundaries`
  section in the body of `craft-ai`, `craft-backend`, `craft-frontend`, `craft-infra`,
  `craft-security`, and `craft-testing`.
- **`craft-audit/SKILL.md` reduced from 3,941 to ~3,000 words**, back under the router-skill
  ceiling, by extracting the two references above rather than cutting guidance.
- **`drafts/` moved from `craftsman/drafts/` to the repository root**, so the incubator is no
  longer part of the installed plugin payload. It was already excluded from skill loading; now it
  is excluded from what ships.

### Fixed

- **Helper scripts are now addressed through `${CLAUDE_PLUGIN_ROOT}`.** `craft-audit` and
  `craft-lint` previously told the agent to run their `.mjs` helpers at a literal
  `/absolute/path/to/craftsman/...` placeholder. Once the plugin is installed it lives outside the
  audited project, so that path had to be guessed. Four call sites fixed, across both `SKILL.md`
  files and `craft-audit/references/workspace.md`.

## [0.4.0] (2026-08-10)

Released without a changelog entry at the time; see the release notes for `v0.4.0` and commit
`2a29f21` (audit workflow hardening, install documentation, craft-ux supply-chain fix).

## [0.3.2] (2026-08-05)

### Security

- **Hardened public-repository controls.** CI actions are pinned to full immutable SHAs and
  Dependabot now tracks GitHub Actions updates. Published releases and `v*` tags are protected;
  private vulnerability reporting, Dependabot alerts and updates, malware alerts, grouped security
  updates, secret push protection, and CodeQL default setup are enabled in GitHub.

## [0.3.1] (2026-08-05)

### Added

- **Marketplace discovery metadata.** Claude marketplace metadata now carries a release version
  and development category, while the public GitHub listing presents Craftsman as a Claude Code
  and Codex plugin rather than a Claude-only tool.
- **Maintainer-gated open-source governance.** Contributions now have an explicit fork-and-PR
  policy, automatic sole-maintainer ownership assignment, a Contributor Covenant Code of Conduct,
  and a public Discussions space for open-ended feedback.
- **Native Codex presentation mark.** The Codex manifest now provides a lightweight local SVG for
  its composer icon and plugin logo. The GitHub README includes a clearly labelled visual preview
  of the real worked-example report shape.
- **Lint-audit CLI regression check.** CI now proves the helper's help and invalid-path flows do not
  create a `.craftsman/` workspace.

### Fixed

- **Verified Codex installation documentation.** Both READMEs now document the native marketplace
  install flow alongside Claude Code rather than describing Codex as unverified.
- **Unsafe lint-audit argument handling.** `eslint-rule-audit.mjs` validates the positional root
  before creating output and treats `--help` as a non-mutating help request.

## [0.3.0] (2026-08-03)

The response to the first detailed field report from a live production audit: a nine-domain,
107-finding run against a real revenue-carrying app. Every change here closes a gap that run
actually hit.

### Added

- **Shipping-target check in discovery.** A run from a branch behind the default branch reported
  already-shipped fixes as missing. `craft-audit` now compares `HEAD` against the default remote
  branch (or a project-declared deploy branch/commit) before reading any code, and stops to ask
  which tree to audit when behind or diverged. No remote at all is common and not an error. It's
  recorded as "shipping target unknown," and the audit proceeds against the working checkout.
- **Subagent write precondition and the fenced-block fallback contract.** The subagent prompt now
  states outright that the worker must write its own `findings.md` and confirm it did. When a
  harness policy blocks that, the worker instead returns the complete file as one fenced code
  block and nothing else, and the orchestrator persists it verbatim before running validation.
  Transport corruption (HTML entities, truncation) is never patched over with a normalizer:
  a persisted file that fails validation gets re-prompted, not repaired.
- **`scripts/validate-findings.mjs`**, a deterministic implementation of the six-check mechanical
  validation checklist already documented in `workspace.md`. It's now the preferred way to run
  that checklist. Hand-checking remains the documented fallback, which makes "a file that fails
  any check is a blocker" an enforceable rule instead of an aspiration.
- **Optional `Confidence` field** (`verified | inferred | unverified-from-repo`) on a finding,
  appended after `Last-checked`. Absence means `verified`, so every existing `findings.md` stays
  valid unchanged. `unverified-from-repo` covers claims that depend on something outside the repo
  (dashboard config, branch protection, secrets) and must describe the repo gap plus the human
  check needed, without asserting the external condition is true.
- **Semantic cross-domain rollup fallback.** The exact `(scope, class, resource)` key rollup
  produced zero groups on the real 107-finding run even though genuine duplicates existed:
  independent domain passes invent different `class`/`resource` vocabulary for the same defect on
  a first run. A mandatory second pass now groups by what a finding actually cites (file:line,
  route, table, env key) instead of by string match.
- **Repo-native context docs** (`CLAUDE.md`, `AGENTS.md`, `README.md`, applicable `docs/`) added to
  the discovery evidence list, with an explicit re-verify caveat: cite the doc, then check the
  code, never treat it as ground truth on its own. "Documentation contradicts code" is now a
  finding class in its own right.
- **Gated surfaces in `craft-fix`.** Optional, no setup required: a project can declare surfaces
  (payment webhooks, billing math, etc.) via `.craftsman/gated-surfaces.md`, its own
  `CLAUDE.md`/`AGENTS.md`/README, or the user saying so in chat. A finding touching a declared
  surface is never auto-fixed, regardless of severity or how small the diff looks. It's routed to
  a human-approval bucket instead.

### Changed

- The step-5 false-negative guard (verify with grep before accepting a reviewer's "this is
  missing" claim) now has its converse stated: the tree being grepped has to be the tree that
  ships, per the new shipping-target check. A stale checkout makes already-shipped fixes look
  missing just as easily as a bad grep makes a real gap look present.

### Notes

Deliberately declined, and why:

- **A controlled `class` vocabulary per domain.** Would fight context bloat and overfit to one
  large repo; the semantic rollup fallback solves the actual problem (missed duplicates) without
  forcing every future domain into a fixed taxonomy.
- **Mandating `resource` be a repo-relative file path.** Would break re-run matching for findings
  about DB tables and env vars, which aren't files. `resource` keeps meaning "the canonical thing
  it's about," with a file path preferred only where a single file is genuinely the subject.
- **A required `fix-risk` field on every finding.** The plan-first gate and the new gated-surfaces
  gate already cover the dangerous cases; adding a required field to a schema that four other
  things parse wasn't worth it for the marginal cases left over.
- **Making a git remote a hard prerequisite for the shipping-target check.** Local-only projects
  are valid audit targets; no remote is handled as "unknown," not as a blocker.

## [0.2.1] (2026-08-03)

Corrections found after the 0.2.0 tag was cut, so this release brings the published version in
line with what the project actually does.

### Added

- **README Quickstart and Compatibility sections.** Walks a first-time reader from install through
  the trigger phrase, the `.craftsman/` workspace files that appear, and acting on findings via
  `craft-fix`.

### Changed

- README/ROADMAP/CHANGELOG/manifest wording no longer describes the re-run protocol as a compiled
  "fingerprint diff" or readiness grades as "mechanical." Both are agent-executed against a
  written rule, and the text now says so.
- Corrected the worked example's domain count in two places (nine of ten, not four).
- Compatibility section no longer converts an absent minimum Claude Code version into a positive
  guarantee.
- Stale `*-craft` naming corrected to `craft-*` in `ROADMAP.md`, `CONTRIBUTING.md`, and
  `craft-audit/SKILL.md`.

### Fixed

- A re-run whose domain pass didn't execute could mark prior open findings `fixed`, inverting the
  project's "not seen ≠ fixed" rule and contradicting `rerun.md` (which is authoritative). Both
  sites in `workspace.md` now require the pass to have actually run and re-checked the resource.
- The cross-skill pointer check in `scripts/check-invariants.mjs` still matched the pre-rename
  `<name>-craft` form, so it had been passing vacuously since the rename: it validated nothing.
  Corrected to `craft-*`; it now exercises the real pointers.

### Removed

- `displayName` from the plugin manifest, since it imposed a Claude Code v2.1.143 floor for a
  purely cosmetic field.

## [0.2.0] (2026-08-03, public launch)

Dev work (craft-ai graduation) landed 2026-07-15; the version was held back from public installs
until pre-ship cleanup finished, so this entry carries the public-release date.

### Added

- **Graduated `craft-ai`** (10th domain skill) from `drafts/` into `skills/`. LLM-integration
  surface: prompt-injection, key/spend safety, PII-to-model APIs, reliability/evals. Four
  references (`prompt-injection`, `keys-and-spend`, `data-privacy`, `reliability-evals`). Wired
  into craft-audit (discovery applicability, domain code `AI`, load list, emission HEADING_RE) and
  `scripts/check-invariants.mjs`. Worked example marks craft-ai N-A for Invoicely (no LLM surface).

### Changed

- Domain count: nine → ten. Skill total: craft-audit + craft-fix + 10 domains = 12 skills.
- Plugin/marketplace descriptions and README skill table updated for craft-ai.
- `drafts/` empty (no domains currently incubating).

### Removed

- Pre-ship cleanup: internal dogfooding feedback folder and its marker blocks stripped from the
  skills, README, ROADMAP, CLAUDE.md, and `.gitignore` ahead of the public launch pass.

### Released

- **Public launch.** Marketplace and plugin opened to external installs at this version.

## [0.1.0] (2026-07-15)

Dogfooding milestone: fix companion, `craft-` rename, findings emission contract, CI grammar
gates, full nine-domain worked example. Internal dogfooding instrumentation remains by design.

### Breaking (for pre-release installs)

- Renamed all skills to the `craft-` prefix (craftsman-audit → craft-audit, craftsman-fix →
  craft-fix, X-craft → craft-X) for consistent naming and slash-menu grouping.

### Added

- **New skill: `craft-fix`.** An action companion (not a domain; the count stays 9) that drives
  fixes against an existing `craft-audit` workspace: parses a finding ID / domain / "top 5 off the
  climb sequence" invocation, re-verifies each pick's fingerprint against current code, gets explicit
  user approval before editing, gates 🔴 auth/migration/data-handling fixes behind a written plan,
  batches by surface (disjoint file ownership for parallel subagents), and appends a `Fix-attempt`
  annotation without ever setting a finding's status to `fixed` itself. Only a `craft-audit`
  re-run's re-observation of the finding can, per "not seen ≠ fixed". `scripts/check-invariants.mjs` exempts
  `craft-fix` from the domain `## Audit checklist (for craft-audit)` heading requirement.
- **Findings emission contract:** canonical `findings.md` heading grammar + mechanical validation
  before synthesis (path-bound scope/domain, re-prompt on fail, no normalizer). Restated in all
  nine domain skills. Library-monorepo scoping in discovery/workspace.
- **Invariant checks (f):** `scripts/check-invariants.mjs` validates worked-example findings against
  the emission grammar (fail-closed on non-canonical headings, including indent/blockquote/list/
  Setext), requires domain skills to restate the format, and ships regression fixtures.
- **Worked example:** full Invoicely Tier-1 snapshot, all 9 domains under
  `craftsman/examples/craftsman-output/`.
- **Intake cadence (P4):** documented drain protocol in ROADMAP (still temporary pre-ship).
- Packaging and repo-hygiene: `CONTRIBUTING.md`, `SECURITY.md`, issue templates, CI workflow.
- `craft-ai` incubating in `drafts/`, not loaded; graduates per `drafts/README.md`.

### Changed

- Compliance/incident/cost/load/email checks folded into existing domain checklists rather than
  standing up new domains (see `ROADMAP.md` for graduation triggers).
- Root `README.md` rewritten for an external reader.
- `marketplace.json` / plugin descriptions reworded for product framing; `homepage` + `license`.
- `craftsman/README.md`: real marketplace install flow; Codex/Cursor paths labeled experimental.
- `ROADMAP.md` "Removal map" completed for pre-ship instrumentation sites.

### Fixed

- Stale skill count in `CLAUDE.md` (now 10 skills / 9 domains + craft-fix action skill).
- Findings format drift from dogfooding: domain subagents inventing alternate heading shapes.

### Chore

- `.gitignore`: `.remember/` (session memory) excluded from `git add -A`.

## [0.0.1] (baseline dogfooding state)

Baseline state of the plugin as of this changelog's introduction:

- **10 skills**: `craft-audit` (orchestrator) + 9 domain skills (`craft-ux`, `craft-frontend`,
  `craft-backend`, `craft-db`, `craft-security`, `craft-infra`, `craft-observability`,
  `craft-testing`, `craft-lint`), each with a complete `references/*.md` set. (Pre-rename names
  used the older `*-craft` / `craftsman-*` forms.)
- **Orchestrator with a durable workspace.** `craft-audit` discovers project shape, decides
  which domains apply, and plans/tracks a whole-project audit in a `.craftsman/` workspace inside
  the audited project: discovery, applicability, a master tracker with per-domain readiness
  grades, and per-scope/per-domain findings.
- **Re-run protocol.** Fingerprint-based diffing across audit runs: staleness detection against the
  current commit, re-observation and classification of prior findings (open / fixed / regressed /
  new), and a "not seen ≠ fixed" rule that prevents a skipped check from masquerading as a
  resolved one.
- **Worked example.** A complete synthetic `.craftsman/` audit tree ships under
  `craftsman/examples/craftsman-output/` as a teaching artifact (four domains in the original
  snapshot; expanded to nine in 0.1.0).
- **Pre-ship dogfooding instrumentation still present** (by design, not yet removed): an internal
  feedback folder and marker blocks embedded in each skill, both stripped before public launch.
