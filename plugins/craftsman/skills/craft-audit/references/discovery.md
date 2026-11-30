# Discovery & Applicability — what is this project, and which surfaces apply?

The audit is only as good as this step. Everything downstream — which domains run, what the plans
say, how findings are scoped — depends on an **evidence-based** read of the project. Guessing here
poisons the whole audit: you'll run craft-db on a static site, or skip observability on a payments
API. Read the artifacts, write down what you found *with citations*, then classify.

> **Pairs with:** `workspace.md` — discovery writes `.craftsman/discovery.md` and
> `.craftsman/applicability.md` using the templates there. `prioritization.md` consumes the
> applicability call to scope the climb sequence.

---

## Contents

- [Principle — cite, don't assume](#principle--cite-dont-assume)
- [Shipping-target provenance](#shipping-target-provenance--is-head-what-actually-ships)
- [What to read (the evidence)](#what-to-read-the-evidence)
- [Determining project shape](#determining-project-shape)
- [Detecting the existing stack](#detecting-the-existing-stack)
- [Codebase-invariant sweep](#codebase-invariant-sweep)
- [Capability profile](#capability-profile)
- [The maturity read — which register does this project need?](#the-maturity-read--which-register-does-this-project-need)
- [Reference calibration (opt-in) — what does this team's own "good" look like?](#reference-calibration-opt-in--what-does-this-teams-own-good-look-like)
- [Classifying which domains apply](#classifying-which-domains-apply)
- [Writing it down](#writing-it-down)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Principle — cite, don't assume

Every claim in `discovery.md` must trace to a file you actually read. "Uses Next.js App Router" is
worthless; "`next.config.mjs` + `app/` directory present, `package.json` `next@15.2`" is evidence.
The whole point of writing discovery down is that the *next* session (or the user) can trust it
without re-deriving it — and can tell when it's gone stale.

If something can't be determined from the repo, say so explicitly ("no CI config found —
deployment process unknown") rather than inventing a plausible answer. An unknown is itself a
finding.

---

## Shipping-target provenance — is HEAD what actually ships?

Auditing whatever `HEAD` happens to be checked out risks hunting phantoms: a real run 27 commits
behind `origin/main` had three of nine domain audits report already-shipped fixes as missing.

- Check: `git rev-parse --abbrev-ref origin/HEAD` (fall back to `origin/main`/`origin/master` if
  unset) for the default branch, then `git rev-list --left-right --count origin/HEAD...HEAD` for
  behind/ahead counts.
- Behind or diverged → **stop and ask** which tree the user wants audited; never silently pick.
- A named deploy branch or production commit (CI config, deploy config, or the project's own docs)
  beats the default branch — prefer it when the project states one.
- No remote, or no git at all → **not an error**; many audited projects are local-only. Record
  "shipping target unknown — audited the working checkout" and continue.
- Record the outcome (which tree, and why) in `.craftsman/discovery.md`.
- Optional: `git worktree add --detach <path> origin/main` audits production from a dirty checkout
  and isolates parallel subagents on a stable tree while the user keeps editing. Offer it, don't
  require it.

---

## What to read (the evidence)

Read these in roughly this order; stop when the picture is clear:

- **`package.json` + lockfile** — dependencies (frameworks, ORM, auth lib, test runner), scripts
  (`dev`/`build`/`start`/`test`/`lint`), package manager (lockfile name: `pnpm-lock.yaml`,
  `package-lock.json`, `yarn.lock`, `bun.lockb`), and workspaces field.
- **Monorepo markers** — `pnpm-workspace.yaml`, `turbo.json`, `nx.json`, `lerna.json`, a root
  `apps/` + `packages/` layout.
- **Framework/build config** — `next.config.*`, `vite.config.*`, `astro.config.*`, `remix.config.*`,
  `svelte.config.*`, `nuxt.config.*`, `tsconfig.json` (path aliases reveal structure). For Next.js
  projects, **record the exact major version** — file conventions changed in v16 (`proxy.ts` replaced
  `middleware.ts`). Never flag a file as wrongly named before confirming the major version it targets.
- **Backend/runtime** — server entry (`server.ts`, `app/api/`, `src/routes`), framework (Express,
  Fastify, Hono, NestJS), serverless config (`vercel.json`, `netlify.toml`, `wrangler.toml`).
- **Data layer** — ORM/query config (`drizzle.config.*`, `prisma/schema.prisma`, `knexfile`),
  migration directories, a `db/` or `schema/` folder. **If multiple DB client packages appear in
  `package.json` (e.g. both `@neondatabase/serverless` and `pg`), read the actual db instantiation
  file** (`apps/*/src/lib/db.ts`, `src/db/index.ts`, the server entry) to confirm which driver is
  actually in use — the most prominent package-name is not always the active connection layer.
- **Infra/deploy** — `Dockerfile`, `docker-compose.yml`, `.github/workflows/`, `fly.toml`,
  `railway.json`, Terraform/Pulumi, `k8s/`.
- **Config & secrets posture** — `.env.example` / `.env.template`, a validated-env module
  (`env.ts`/`env.mjs`, `@t3-oss/env`), what's committed vs ignored (`.gitignore`).
- **Observability** — Sentry/OTel deps, `instrumentation.ts`, logging libs, a `monitoring/` dir.
- **Quality tooling** — `eslint.config.js` / `.eslintrc.*`, `biome.json`, `prettier.config.*` /
  `.prettierrc.*`, `.husky/pre-commit` — read to understand formatter/linter configuration and
  pre-commit quality gates. Also check `tsconfig.json` for `"strict": true` / `"strictNullChecks"`
  and `package.json` → `scripts` for `lint`, `lint:fix`, `format`, `typecheck`, `check`, `quality`.
  Record what exists and what is absent — a missing enforcement layer is itself a finding.
  → `references/quality.md`
- **LLM / AI surface** — deps like `openai`, `@ai-sdk/*`, `@anthropic-ai/*`, `langchain`,
  `llamaindex`, or call sites to model APIs. Presence is evidence for `craft-ai`; absence is an
  honest N-A, not a gap.
- **Repo-native context docs** — root and applicable-scope `CLAUDE.md`, `AGENTS.md`, `README.md`,
  and `docs/` files clearly relevant to discovery already in hand. These encode hard-won facts an
  audit can't derive from source alone — vestigial columns never to filter on, invariants with
  multiple writers, known migration drift, which surfaces are payment-gated. **Treat every claim as
  one to re-verify, not ground truth**: cite the doc, then check the code. Don't recursively crawl
  `docs/` or follow outside-project references — same opt-in boundary as "Reference calibration"
  below. Watch for **documentation contradicting code**: one run's `CLAUDE.md` recorded the business
  had moved to Ancaster, Ontario and flagged "Montreal" in older docs as stale — the UX audit then
  found "Montreal" hardcoded in five places on the live site. The correction was written down and
  never reached the code.
- **Native/mobile signals** — `Package.swift`, `.xcodeproj`, `.xcworkspace`, `*.swift`,
  `SwiftUI`, `UIKit`, `SwiftData`, Core Data, Android/Compose, Flutter, React Native, or other
  platform-native entry points. A rendered interface is not automatically a browser DOM/CSS surface.

---

## Determining project shape

Classify into one of these (it drives applicability and how many audit trees you create):

| Shape | Tells | Audit implication |
| --- | --- | --- |
| **Marketing / static site** | Astro/Next static export, no server routes, no DB dep, mostly content | UX-heavy; backend/db/observability often N-A or thin |
| **Single full-stack app** | One framework, `app/api` or a server + a DB | Most domains likely apply (ai only if LLM surface present) |
| **SPA + separate API** | Client build (Vite/CRA) + a distinct backend service | Audit each side; frontend vs backend split is real |
| **Monorepo (multi-app)** | workspaces + `apps/*` | One audit tree **per app**, plus shared `packages/*`; don't average them together |
| **Library monorepo** | workspaces with multiple publishable `packages/*`, little/no `apps/*` | Prefer one `root` scope; split per-package only when surfaces diverge — see below |
| **Library / package** | single package: `exports` field, no app entry, published to a registry | API-surface + supply-chain heavy; UX/infra often N-A |

For a monorepo, name each app and audit them separately in `.craftsman/audits/` — a marketing site
and a dashboard in the same repo have different bars.

### Scoping a library monorepo

When the repo is a monorepo of publishable libraries/packages (not multi-app):

1. Prefer **one `root` scope** for shared release, CI/quality gates, supply-chain, and workspace-wide
   policy findings.
2. Split **per-package scopes** (`packages/<name>`) only when packages have meaningfully different
   surfaces (different runtimes, public APIs, security postures) or when package-specific findings
   would otherwise be ambiguous under root.
3. Do **not** invent a scope per package by default when they share one release train and one quality
   bar — that multiplies near-identical findings without signal.
4. When both are needed: root holds workspace-wide findings; package scopes hold package-specific
   ones. Fingerprints always use the scope path that owns the resource. When only `root` is used,
   package paths appear in Technical/resource fields (and in the fingerprint `resource=`) rather
   than as separate scopes.
5. Cite evidence (workspace config, package.json `exports`, `apps/` absence) in `discovery.md` for
   the scoping choice.

---

## Detecting the existing stack

Record what's **already chosen** so the audit meets the project where it is (and so
`recommended-stack.md` only fills genuine gaps, never second-guesses a working choice):

- **Auth:** Clerk, Auth.js/NextAuth, Lucia, Supabase Auth, WorkOS, custom JWT, or **none**.
- **DB + access:** Postgres/MySQL/SQLite/Mongo; Supabase/Neon/PlanetScale/RDS; Drizzle/Prisma/raw.
- **Hosting/runtime:** Vercel, Netlify, Cloudflare, Fly, Railway, Render, a container, bare Node.
- **Observability:** Sentry, OTel, a logging lib, Grafana/Prometheus — or nothing.
- **Validation:** Zod/Valibot/Yup at the boundary — or unvalidated input.
- **LLM / AI:** OpenAI / Anthropic / Vercel AI SDK / LangChain / LlamaIndex / similar deps, or
  direct model API call sites — or none. Presence is evidence for `craft-ai`.

"None"/"nothing" is the most important value to record — it's where the recommendation engine and the
highest-severity findings come from.

---

## Codebase-invariant sweep

Treat explicit repository warning language as an auditable contract, not background reading. During
discovery, inventory concrete, repository-local invariants from `must`, `always`, `never`, `do not`,
`only if`, `wrong if`, `invariant`, and similar directives in source, types, constants, helpers,
tests, and repo-native docs already in scope. Focus on correctness/safety contracts—tenant scoping,
paid-through dates, authorization, idempotency, date boundaries, transaction wrappers, and feature
flags—not vague style preferences.

For every candidate, record the source citation, normalized rule, search strategy, every applicable
call site inspected, excluded call sites with a reason, and owning domain. Copy each applicable rule
into the affected domain `plan.md` as a checkbox: **"Inventory all matching call sites; inspect each;
record coverage or emit a finding."** A sampled inspection is never adoption evidence. When the
candidate set is large, derive a bounded search from the helper/type/API and record why it covers the
call sites; if coverage cannot be established, emit one explicit finding rather than claiming it.

---

## Capability profile

Record the capabilities that make a checklist section transferable, with file evidence: for example
`browser-dom-css`, `native-ui-swiftui`, `native-ui-uikit`, `android-compose`, `react-native`,
`sql-postgres`, `sqlite`, `swiftdata`, `core-data`, `document-store`, `server-routes`,
`background-jobs`, `ci`, and `managed-deploy`.

For every `partial` domain, name the compatible checklist sections and the incompatible sections
skipped. Translate the underlying principle only when the platform supplies an equivalent mechanism;
otherwise record **N-A for this capability**, not a generic gap. This prevents browser/CSS and
Postgres-specific rules from being applied by analogy to SwiftUI/SwiftData.

---

## The maturity read — which register does this project need?

The skill's default voice is pitched at the fragile-MVP persona (`SKILL.md`). But the *same* audit run
against a mature, hardened codebase needs a different register — hunting for absent fundamentals that
are demonstrably present produces a useless report. So before planning, make a quick **evidence-based**
maturity call and write it into `discovery.md`. Classify into one:

| Maturity | Evidence (cite the files) |
| --- | --- |
| **pre-Tier-1** | No real auth, unvalidated input, no CI, few/no tests, secrets in client, no error tracking. The MVP case the persona assumes. |
| **partially Tier-1** | Some fundamentals wired (auth exists) but gaps (no per-resource authz, validation only on some routes, thin tests). |
| **post-Tier-1** | Real auth **and** per-resource authz, validation at the boundary, a real DB with constraints/per-resource authz enforced (DB-layer RLS or application-layer tenant scoping), CI, a meaningful test suite, error tracking — all evidenced. |

Read concrete signals, don't guess: presence of a test runner **and** real test files (not just the
dep), a CI workflow that runs them, a validated-env module, an auth lib **plus** authorization checks
in routes (auth installed ≠ authz enforced), migration history, tenant-scoping helpers or RLS policies. **Auth being installed
is not the same as authz being enforced** — verify before crediting it.

This call sets the register `prioritization.md` uses ("Register for mature codebases"). It is a
*register* signal, **not** a license to skip verification — a post-Tier-1 label still requires citing
the files that earned it, and you still confirm the fundamentals actually hold.

**Enterprise-awareness register (B2B/multi-tenant SaaS only).** When the project is, or is clearly
aiming to be, a B2B/multi-tenant SaaS, note in discovery whether SSO/SAML, RBAC beyond owner/member,
and audit logs exist — each with a citation or "absent, no evidence found." Record this as **register
information** ("enterprise buyers will ask for these"), not as a finding or a defect: the absence of
an enterprise feature is a product decision, not an audit gap, and "meet the project where it is"
still applies. This context may inform severity judgment on a *related* security finding (e.g. a
missing-authz bug is worse if the product already sells to multiple orgs) — nothing more; it never
generates a finding on its own.

---

## Reference calibration (opt-in) — what does this team's own "good" look like?

The craft skills supply *generic, stack-agnostic* standards. But a mature author/org usually has prior
art that defines their *real* bar — and a gap in the audited project is often already solved, well, in
code right next door. Calibrating to that beats abstract best-practice: the fix stops being "you should
have observability" and becomes "copy the ~30-line Sentry interceptor your sibling app already ships."

This is **opt-in and gap-triggered**, with a hard boundary on what you may read without permission:

- **Inside the audited project (low risk — do this freely):** the *other* apps/packages in the same
  monorepo are fair game as exemplars. If `apps/web` solves a thing `apps/admin` doesn't, cite it.
- **Outside the audited project (requires explicit user authorization — ask first):** sibling repos in
  the same parent directory or git org, and any in-repo reference codebases the project itself points
  at (e.g. `.private/*-ref`, "studied during development" in `CLAUDE.md`/README). **Do not** auto-crawl
  the parent directory, scan sibling repos, or read `.private/*` references by default — surface that
  these candidates exist and ask before reading them. (They may be private, unrelated, or out of scope.)
- **Gap-triggered, not a diff:** only reach for a reference *after* a concrete finding exists, to source
  a proven fix. Never diff every file against a sibling — that's noise, not calibration.
- **Use it in the Fix, not as a new finding source:** when a reference solves a gap, cite the concrete
  file as a copy-template in that finding's Fix line. This extends `recommended-stack.md`'s "defer to
  what already works" from *this project* to *what this team has proven elsewhere*.

If you do this, record which references you consulted (and that the user authorized any outside-project
reads) in `discovery.md` so the calibration is auditable.

---

## Classifying which domains apply

For each of the ten, mark **applies / partial / N-A** with a reason and capability profile.
`partial` is a promise to list which checklist sections run and which are incompatible. Heuristics:

| Domain | Applies when | Often N-A / partial when |
| --- | --- | --- |
| **craft-ux** | Any rendered UI with a matching UI capability | Pure API/library (N-A); SwiftUI/UIKit/Compose (partial unless a native-equivalent review path is available; browser DOM/CSS rules are N-A) |
| **craft-frontend** | A client app with state/data-fetching/forms | Static content site (partial), API-only (N-A) |
| **craft-backend** | Any server routes / API | Static site with no server (N-A) |
| **craft-db** | A persistent datastore | No DB / external-only data (N-A); read-only content (partial); SwiftData/Core Data/document stores (partial unless the rule is storage-engine neutral; Postgres/RLS/migration syntax rules are N-A) |
| **craft-security** | Auth, user data, any input, any deploy | Almost always applies — rarely N-A |
| **craft-infra** | Anything deployed | Local-only prototype (partial) |
| **craft-observability** | Production traffic, real users, money/data at stake | Static marketing site (partial — error tracking only); throwaway demo (N-A) |
| **craft-testing** | Any code with logic worth protecting — auth, mutations, money, business rules | Pure static content with no logic (partial — a smoke test); throwaway demo (N-A) |
| **craft-lint** | Any project with a configured static-analysis tool | Docs-only repos with no executable code (N-A); non-JS projects (partial only for their actual linter/formatter; ESLint-specific rules are N-A) |
| **craft-ai** | Any LLM integration — chat/agent/RAG, model API calls, tool-use, prompt pipelines (OpenAI/Anthropic/Vercel AI SDK/LangChain/etc.) | No model calls, no LLM SDK, no AI features (N-A) |

`craft-security` should almost never be N-A — if the project takes any input or ships anywhere, it
applies. Bias toward "applies" when unsure; mark N-A only with a concrete reason.

---

## Writing it down

Produce two files (templates in `workspace.md`):

- `.craftsman/discovery.md` — shape, **maturity read** (pre/partial/post-Tier-1, with the files that
  earned it), package manager, frameworks, existing stack, each with a file citation; a "generated at
  \<date\> / \<commit SHA\>" header; an explicit "unknowns" section; the invariant inventory and
  coverage method; and the capability profile. If reference calibration was used, note which
  references were consulted and that any outside-project reads were user-authorized.
- `.craftsman/applicability.md` — the ten-row applies/partial/N-A table with reasons, capability
  evidence, compatible/incompatible checklist sections, and a count the master tracker can quote.

**Usual suspects for the unknowns section.** Some production-critical config never lives in the
repo — pose these as **questions for the human**, not findings: env-var scoping per deployment tier
(does preview hit the production DB?), branch-protection required checks, WAF/bot rules, deployment
protection, secret values. Absence of evidence in the repo is not evidence of absence in production —
a confidently-wrong 🔴 costs more credibility than an honest "I can't see this from here." (One run
asserted 🔴 "preview deployments run against the production database" when the repo only showed that
nothing *established* separation.) Findings of this kind carry **Confidence: unverified-from-repo**
(see `workspace.md`) and must describe the repo gap plus the human check needed — never assert the
external condition is true.

---

## Quick-reject checklist

| Smell in your discovery sweep | Fix |
| --- | --- |
| A claim with no file citation | Go read the file or mark it an unknown |
| Assumed `localhost:3000` / a framework not in `package.json` | Verify from config; never assume |
| DB client claimed from `package.json` when multiple drivers present | Read the actual db.ts/db/index.ts to confirm which driver is instantiated |
| Monorepo audited as one undifferentiated app | Split into per-app audit trees |
| Every domain marked "applies" with no reasons | Justify each; some are genuinely N-A |
| `craft-security` marked N-A on anything that takes input or deploys | Re-classify — it applies |
| No "unknowns" section | Add one; missing CI/deploy info is itself a finding |
| No maturity read — hardened repo audited at MVP register | Add the pre/partial/post-Tier-1 call with file evidence; shift the register (`prioritization.md`) |
| "post-Tier-1" claimed because an auth lib is installed | Verify authz is actually *enforced* in routes — installed ≠ enforced |
| A documented invariant was read but only one caller was sampled | Inventory every applicable call site and record coverage or an explicit gap |
| Browser/CSS or Postgres guidance applied to SwiftUI/SwiftData by analogy | Record capabilities; run only equivalent sections and mark the rest N-A |
| Auto-read sibling repos / `.private/*-ref` without asking | Stop — outside-project references need explicit user authorization; inside-monorepo apps are fine |
| File-naming convention flagged without checking framework major version | Read `package.json` → exact semver first. Example: `proxy.ts` is **correct** for Next.js ≥ 16 — not dead code or a misnamed `middleware.ts`. |
