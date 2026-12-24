# Discovery and applicability

What is this project, and which craft domains apply? Every later step depends on this read. A wrong
stack or a missed surface is repeated in every plan built on it. Read the files, write what you found
with citations, then classify.

Results go in `.craftsman/discovery.md` and `.craftsman/applicability.md` (formats in `templates.md`).

## Contents

- [Cite what you saw](#cite-what-you-saw)
- [Is this checkout what ships?](#is-this-checkout-what-ships)
- [What to read](#what-to-read)
- [Project shape and scopes](#project-shape-and-scopes)
- [The existing stack](#the-existing-stack)
- [The project's own rules (invariants)](#the-projects-own-rules-invariants)
- [Capability profile](#capability-profile)
- [The maturity read](#the-maturity-read)
- [Borrowing from the team's own good code](#borrowing-from-the-teams-own-good-code)
- [Classifying which domains apply](#classifying-which-domains-apply)
- [Unknowns](#unknowns)

---

## Cite what you saw

Every claim names the file that proves it: not "uses Next.js App Router" but "`next.config.mjs` and
`app/` present, `next@15.2` in `package.json`". The next session relies on this file without checking
it again. If the repo cannot answer, say so ("no CI config found, deployment process unknown") and
list it under Unknowns.

## Is this checkout what ships?

An audit of a stale branch reports problems that production does not have. In one real run, 27
commits behind the default branch, three of nine audits reported fixes that had already shipped as
missing.

1. Refresh first: `git fetch --quiet origin`. This updates only git's record of the remote, never the
   user's files. If it fails (offline, no access), record "remote not refreshed, shipping target
   unconfirmed", tell the user, and do not describe the checkout as current.
2. Find the default branch: `git rev-parse --abbrev-ref origin/HEAD`, otherwise `origin/main`,
   otherwise `origin/master`. If CI, the deploy config or the project's docs name a deploy branch or a
   production commit, use that instead.
3. Compare: `git rev-list --left-right --count <base>...HEAD`. The left number is how many commits the
   checkout is behind; the right is how many it has that `<base>` does not.

| Result | Do |
| --- | --- |
| `0 0` | Continue. |
| Ahead only | Continue, and tell the user you are auditing work that has not been merged. |
| Behind or diverged | Ask which tree to audit, because the answer changes what is true. |
| No remote, or no git | Not an error. Record "unknown — audited the working checkout" and continue. |

Also run `git status --porcelain`. If there are uncommitted changes, list the files under "Shipping
target", so the next run knows what this one saw.

If the user wants production audited from a busy checkout, offer `git worktree add --detach <path>
<base>`, which gives the audit a stable tree while they keep working.

## What to read

Read in this order and stop when the picture is clear. Skip what the stack does not have.

- **JavaScript or TypeScript manifest and lockfile:** `package.json` (dependencies, scripts,
  workspaces) and `pnpm-lock.yaml`, `package-lock.json`, `yarn.lock` or `bun.lock` (older Bun
  projects: `bun.lockb`). More than one for the same install is a finding: ask which package manager
  is real. Apps in one repo that are installed separately each have their own, and that is fine.
- **Python:** `pyproject.toml`, `requirements*.txt`, `uv.lock` or `poetry.lock`, the app entry
  (`main.py`, `app/main.py`), `alembic/versions/`, the pytest config, and `templates/` for pages
  rendered on the server.
- **Other languages:** the equivalent manifest, lockfile and entry point (`go.mod`, `Gemfile`,
  `composer.json`, `Cargo.toml`, `pom.xml`).
- **Monorepo markers:** `pnpm-workspace.yaml`, `turbo.json`, `nx.json`, `lerna.json`, a root `apps/`
  and `packages/`.
- **Framework and build config:** `next.config.*`, `vite.config.*`, `astro.config.*`,
  `svelte.config.*`, `nuxt.config.*`, `tsconfig.json`. Record the exact major version. File
  conventions change between versions: `proxy.ts` is correct in Next.js 16 and later, where it replaced
  `middleware.ts`. Check the version before calling any file misnamed.
- **Server:** the entry point, route folders (`app/api/`, `src/routes`), the framework, and serverless
  config (`vercel.json`, `netlify.toml`, `wrangler.toml`).
- **Hosted backend:** `supabase/migrations/` (row-level security policies), `supabase/functions/`,
  `supabase/config.toml`, `firestore.rules`, `convex/`. For TanStack Start, server functions and API
  routes in the app source. Rules set only in a dashboard cannot be seen from the repo.
- **Data layer:** `drizzle.config.*`, `prisma/schema.prisma`, migration folders, `db/` or `schema/`. If
  several database clients are installed, open the file that creates the connection to see which one is
  used.
- **Deploy:** `Dockerfile`, `docker-compose.yml`, `.github/workflows/`, `fly.toml`, `railway.json`,
  Terraform or Pulumi, `k8s/`.
- **Config and secrets:** `.env.example`, a validated config module (`env.ts`, `@t3-oss/env`), and what
  `.gitignore` covers. Do not open `.env` files.
- **Observability:** Sentry or OpenTelemetry packages, `instrumentation.ts`, logging libraries.
- **Quality tooling:** see `quality.md`. Record what is absent as well as what exists.
- **AI features:** `openai`, `@ai-sdk/*`, `@anthropic-ai/*`, `langchain`, `llamaindex`, or direct calls
  to a model API.
- **Legal exposure:**
  - privacy, terms and cookie pages;
  - analytics, advertising pixels and session replay, and any consent tool;
  - fonts and scripts loaded from another company's host;
  - email and SMS providers, billing and subscriptions;
  - upload handlers, signup forms (especially any age or birth date field), AI features;
  - signs of who the product serves: locales, currencies, country lists, phone and address formats,
    tax handling, stated audience. These decide which rules can apply at all.
- **Native apps:** `app.json` or `eas.json` (Expo), `Package.swift`, `.xcodeproj`, `*.swift`,
  Android or Compose, Flutter.
- **The project's own docs:** `README.md`, `CLAUDE.md`, `AGENTS.md`, and the parts of `docs/` that bear
  on the above. They hold facts the code does not show, such as columns never to filter on. Check each
  claim against the code before relying on it. Where they disagree, that is often a finding: one
  project's docs recorded a move to a new city while the live site still named the old one in five
  places.

## Project shape and scopes

| Shape | Signs | What it means for the audit |
| --- | --- | --- |
| **Marketing or static site** | static export, no server routes, no database | Mostly ux; backend and db usually N-A. Trackers and forms still bring in compliance |
| **Single full-stack app** | one framework with server routes and a database | Most domains apply; ai only with an AI feature |
| **Browser app on a hosted backend** | Vite or React client using `@supabase/supabase-js`, Firebase or Convex, with no server of its own; look in `supabase/` | The database rules are the access control, so security and db are the core of this audit. Backend applies if there are edge or server functions, otherwise partial (hosted API surface only) |
| **Browser app plus separate API** | a client build and a distinct backend service | Audit each side |
| **Monorepo with several apps** | workspaces and `apps/*` | One scope per app and per shared package worth auditing alone, plus `root` for shared CI, lockfile, lint and deploy config |
| **Monorepo of libraries** | several publishable `packages/*`, few or no apps | One `root` scope by default |
| **Library or package** | an `exports` field, no app entry | Public API and supply chain; ux and infra often N-A |
| **Native or Expo app** | `app.json`, `.xcodeproj`, Gradle files | See "Expo and React Native" below |

Do not average the apps of a monorepo together: a marketing site and a dashboard have different bars.
Folder rules for scopes are in `workspace.md`, "Layout".

### Scoping a library monorepo

Use `root` for release, CI, supply chain and shared policy. Open a scope for a package only when its
runtime, public API or security posture really differs, or when its findings would be unclear under
`root`. One scope per package by default produces the same finding many times. With `root` alone, name
the package in Technical and `resource`. Record in `discovery.md` why you chose the scopes.

## The existing stack

Record what is already chosen, or "none", for:

- **Auth:** Clerk, Auth.js/NextAuth, Better Auth, Lucia, Supabase Auth, WorkOS, custom.
- **Database and access:** engine, host, and ORM or raw queries.
- **Hosting:** Vercel, Netlify, Cloudflare, Fly, Railway, Render, a container.
- **Observability, validation, AI:** the library or provider.

The audit judges what is there. "None" matters most: it is where the gravest findings and the
suggestions in `recommended-stack.md` come from.

## The project's own rules (invariants)

Projects write their safety rules down: "always filter by org", "never call this outside a
transaction". Search source, types, tests and the docs already read for `must`, `always`, `never`, `do
not`, `only if` and `invariant`. Keep rules about correctness and safety: tenant scoping, paid-through
dates, authorization, idempotency, date boundaries, transactions, feature flags. Leave out style.

For each rule, record the source, the rule in one line, how you found the call sites, which are
covered or excluded and why, and the domain that owns it. It then goes into that domain's plan as an
item covering **every** call site, because the one that was missed is the defect. If there are too many
to list, search on the helper, type or API that they share and say why that finds them all. If
coverage cannot be shown, report that as a finding rather than claiming it.

## Capability profile

List what the project has that makes a checklist section relevant, with a file for each:
`browser-dom-css`, `native-ui-swiftui`, `native-ui-uikit`, `android-compose`, `react-native`,
`sql-postgres`, `sqlite`, `swiftdata`, `core-data`, `document-store`, `hosted-backend`,
`server-routes`, `background-jobs`, `ci`, `managed-deploy`.

A checklist section runs only where its capability exists or the platform has a real equivalent.
Otherwise it is N-A for this project, not a gap. Do not apply browser CSS or Postgres rules to a
SwiftUI app by analogy.

## The maturity read

| Level | Evidence |
| --- | --- |
| **pre-Tier-1** | No real auth, unvalidated input, no CI, few or no tests, secrets in the client, no error tracking |
| **partially Tier-1** | Some of these exist with gaps: auth but no check on each record, validation on some routes, thin tests |
| **post-Tier-1** | Auth **and** authorization on every record (database policies or scoped queries), validation at the boundary, constraints in the database, CI, a real test suite, error tracking |

Cite the files behind the level. Installed is not the same as enforced: a login library does not show
that routes check ownership, and a test runner does not show that there are tests. The level sets the
tone and what to lead with (`prioritization.md`). It never excuses a check.

**Products sold to businesses or teams:** also note whether single sign-on, roles beyond owner and
member, and audit logs exist. This is background, not a finding. Lacking an enterprise feature is a
product decision, though it can bear on the severity of a related defect.

## Borrowing from the team's own good code

When a finding exists and the team has already solved the same thing well, the best fix is "copy what
`apps/web/lib/auth.ts` does". Look for such code only after you have the finding, and cite the file in
its Fix line.

- **Inside this project,** including other apps in the monorepo: look freely.
- **Outside it,** such as sibling repos or a private reference folder the docs mention: say that it
  exists and ask before reading. It may be private or unrelated. Record the permission in
  `discovery.md`.

## Classifying which domains apply

Give every craft domain a verdict, the evidence, and a reason. `partial` names the checklist sections
that run and those that are skipped. When unsure, choose applies. N-A needs a concrete reason.

| Domain | Applies when | Partial or N-A when |
| --- | --- | --- |
| **craft-ux** | There is a rendered interface | API or library: N-A. Expo/React Native, SwiftUI, UIKit, Compose: partial (states, tokens, component contracts and accessibility intent apply; browser DOM, CSS and viewport rules do not) |
| **craft-frontend** | A client app with state, data fetching or forms | Static content site: partial. API only: N-A |
| **craft-backend** | Any server routes, API, or edge or server functions | Browser app on a hosted backend with no functions: partial (hosted API surface only). Static site: N-A |
| **craft-db** | A persistent datastore, hosted ones included | Read-only content: partial. SwiftData, Core Data, document stores: partial (engine-neutral rules only; Postgres, row-level security and SQL migration rules are N-A). No datastore: N-A |
| **craft-security** | Auth, user data, any input, or any deploy | Almost never N-A |
| **craft-infra** | Anything deployed | Local-only prototype: partial |
| **craft-observability** | Real users, or money or data at stake | Static site: partial (error tracking only). Throwaway demo: N-A |
| **craft-testing** | Logic worth protecting: auth, changes to data, money, business rules | Static content: partial (a smoke test). Throwaway demo: N-A |
| **craft-lint** | JavaScript or TypeScript code | Biome instead of ESLint: partial (audit `biome.json`). No JS/TS code, or docs only: N-A. Missing or unenforced ruff, flake8 or mypy is then an infra finding (`quality.md`) |
| **craft-ai** | Any call to a language model: chat, agents, retrieval, generation | No model calls: N-A |
| **craft-compliance** | Any product with end users: it collects personal data, runs analytics or trackers, sends email or SMS, takes payments, hosts user uploads, or has an AI feature | Internal tool, or an API with no end-user interface: partial (data rights and messaging sections only). Library, command-line tool, docs repo: N-A |

**Expo and React Native:** frontend, security, testing and observability apply, and compliance as
above. Infra is partial (`eas.json`, `app.json`, store builds and over-the-air updates in place of web
deploys). An `EXPO_PUBLIC_` variable ships inside the app in plain text where client code uses it. A
secret behind that prefix that no client code reads may not have leaked: `craft-security` →
`secrets.md`, "What may be in the browser", has the test.

## Unknowns

Some critical settings never live in the repo: which database a preview deployment uses, required
branch checks, firewall rules, deployed secret values, vendor agreements. Write these as questions for
the user. A gap in the repo is not proof of a gap in production. One run asserted that previews wrote
to the production database when the repo only failed to show that they did not, and a confident wrong
🔴 costs the whole report its credibility. If a finding depends on such a setting, mark it
`unverified-from-repo` (`workspace.md`).
