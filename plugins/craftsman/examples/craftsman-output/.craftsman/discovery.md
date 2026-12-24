# Discovery

> Generated: 2026-12-14 · commit a1bec8f · craft-audit

## Shipping target
`main` at a1bec8f, the branch Vercel deploys (`vercel.json`). `git rev-list --left-right --count
origin/main...HEAD` gave `0 0`. No uncommitted changes.

## Shape
Single full-stack app — Next.js App Router with server routes under `app/api/` and a hosted Postgres.
Evidence: `next.config.mjs`, `app/` directory, `app/api/invoices/[id]/route.ts`, `package.json`
`next@15.2.1`. Not a monorepo (no `pnpm-workspace.yaml` / `turbo.json` / `apps/` layout).

## Maturity
**pre-Tier-1.** Evidence:
- Auth is present but authorization is not enforced: `@supabase/supabase-js` is wired and a session is
  read in `lib/auth.ts:8`, but route handlers do not scope queries to the caller
  (`app/api/invoices/[id]/route.ts` fetches by id with no tenant check).
- No input validation library in `package.json` (no `zod`/`valibot`); request bodies are read raw
  (`app/api/invoices/route.ts:14`).
- No CI workflow (`.github/workflows/` absent).
- No test runner in `package.json` and no test files.
- No error tracking (no `@sentry/*` dependency, no `instrumentation.ts`).

## Toolchain
- Package manager: npm (`package-lock.json`)
- Frameworks: Next.js 15.2.1 App Router, React 19 (`package.json`, versions from `package-lock.json`)
- Build and deploy: Vercel (`vercel.json`, no Dockerfile)

## Existing stack
| Surface | Chosen | Evidence (file) |
| --- | --- | --- |
| Auth | Supabase Auth | `lib/auth.ts:1`, `package.json` `@supabase/supabase-js` |
| Database and access | Supabase Postgres, raw SQL via the `postgres` client | `lib/db.ts:3`, `supabase/migrations/0001_init.sql` |
| Hosting and runtime | Vercel (serverless functions) | `vercel.json` |
| Observability | none | no `@sentry/*`, no `instrumentation.ts` |
| Validation | none | no `zod`/`valibot` in `package.json` |
| AI | none | no model SDK or API call |

## Users and data
- Who uses it and where: small businesses that send invoices, and the customers they bill. No locale
  folders, currency setting, country list or country-naming copy shows which countries are served.
- Email, SMS, billing, uploads, signup: invoice emails (`app/api/invoices/route.ts:34`); signup through
  Supabase Auth (`lib/auth.ts`). No SMS, billing or upload code found.
- Legal pages, trackers, consent tooling: none found. No privacy or terms route under `app/`, and no
  analytics, ad, replay or chat dependency in `package.json`. No font or script is loaded from another
  company.

## Scopes
- `root` — `.` — single full-stack app — the whole product

## Quality tooling
- Lint: framework default only (`.eslintrc.json`), run by a `next lint` script. Warnings do not fail.
- Typecheck, formatter, hooks: no script, config or hook found.
- CI gate: none. Vercel builds on push but does not block a merge.

## Capabilities
- browser-dom-css — `app/(dashboard)/`
- server-routes — `app/api/`
- sql-postgres — `supabase/migrations/0001_init.sql`
- managed-deploy — `vercel.json`

## Invariants
| Rule | Source | Call sites found by | Covered / excluded | Owning domain |
| --- | --- | --- | --- | --- |
| "Every API route must call `requireSession()`" | comment in `lib/auth.ts` | search for exported handlers under `app/api/` | `POST /api/invoices` does not call it (root-BE-002) | backend |

## Unknowns
- No `.env.example` is committed, so the full set of environment variables could not be confirmed. Is
  the Supabase service-role key ever exposed to the browser? (root-SEC-004)
- Which countries do users live in? The answer changes how the compliance findings are rated.
