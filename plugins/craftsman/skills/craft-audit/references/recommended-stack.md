# Recommended stack: defaults for a real gap

> **Last reviewed: 2026-12** for the auth picks. Tools, prices and maintainers change within months. If
> this date is more than six months old, check that a pick is still current before quoting it.

The domain skills teach what good looks like without naming products. This file is the one place that
names them, for a user who has a genuine gap and no way to compare ten options. Use it in step 7, when a
finding says something is missing altogether.

## Three rules

1. **Never replace something that works.** Audit the login library, database or host they have.
   Recommend a tool only where the surface is absent. Telling someone to swap a working Auth.js for
   another product costs them a week and their trust.
2. **Match the tier.** Offer Tier 2 tooling only after Tier 1 is cleared (`prioritization.md`).
3. **Point to the skill that says how to use it well.** A tool wired badly is one more dependency.

## Tier 1: safe to have real users

Picks favour low setup and hosted services, because this user does not want to run servers.

| Gap | Default | Alternatives | How to do it well |
| --- | --- | --- | --- |
| **No real auth** | Clerk (hosted, quick to wire) | Supabase Auth (if already on Supabase), Better Auth, WorkOS | craft-security `authz.md`, craft-backend `auth.md` |
| **No real database** | Hosted Postgres on Supabase or Neon, connected with node-postgres (`pg` and `drizzle-orm/node-postgres`, pipelining off) through the provider's pooled endpoint for the app, and a direct or session URL for migrations | PlanetScale, RDS, Railway Postgres | craft-db `schema.md`, `integrity.md`, `connection-pooling.md` |
| **Unsafe SQL, or no reviewed migrations** | Drizzle ORM and drizzle-kit, for Postgres | On another engine, keep a working ORM and add parameterized queries and reviewed migrations | craft-db `access-patterns.md`, `migrations.md` |
| **No input validation** | Zod at every boundary (Python: Pydantic) | Valibot, ArkType | craft-backend `validation.md` |
| **No error tracking** | Sentry | — | craft-observability `sentry.md` |
| **Secrets in the client, or unchecked config** | A validated env module (`@t3-oss/env`, or a small one of your own) | — | craft-infra `config.md`, craft-security `secrets.md` |
| **No tests at all** | Vitest for logic and one Playwright test of the path that makes money (Python: pytest) | The runner already in the framework template | craft-testing `strategy.md` |
| **Nothing checks code before it ships** | One CI workflow that runs lint, typecheck, tests and build | The host's own checks | craft-infra `ci-cd.md` |
| **No error, empty or loading states** | A pattern, not a tool | — | craft-ux `layer-4-states.md` |
| **No way to see that the main transaction finished, or that a job is stuck** | Committed queries and one tested alert, not a tool | — | craft-observability `operational-readiness.md` |

**Already on Auth.js or Lucia, and it works?** Keep it. Auth.js still gets security patches, from the
Better Auth team. Lucia was deprecated in March 2025, so note that as a risk to plan for.

**The error, empty and loading row matters** because not every gap needs a package.

**Raw SQL is not a gap.** Parameterized queries with reviewed migrations behind a clear boundary are a
sound access layer. The gap is the missing safeguard, and an ORM is one way to close it.

## Tier 2: scale and a larger team

| Gap | Default | How to do it well |
| --- | --- | --- |
| **No metrics** | A hosted service first (Grafana Cloud, Datadog); running Prometheus and Grafana yourself is real work | craft-observability `grafana.md` |
| **No service targets or alerts on them** | Define targets, then alert on burn rate | craft-observability `slo-alerts.md` |
| **No distributed tracing** | OpenTelemetry to your existing backend | craft-observability `serverless-vs-server.md` |
| **No structured logging** | A structured logger (pino) and log aggregation | craft-observability `logging.md` |
| **Coarse access control** | Fine-grained roles or a policy layer | craft-security `authz.md` |
| **No audit trail** | An append-only audit log | craft-db `integrity.md` |
