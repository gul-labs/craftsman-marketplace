# Applicability

> Generated: 2026-12-14 · commit a1bec8f · craft-audit
> 10 of 11 domains apply.

| Domain | Verdict | Capability evidence | Sections that run / are skipped | Reason |
| --- | --- | --- | --- | --- |
| ux | applies | browser-dom-css, `app/(dashboard)/` | all | A dashboard people work in |
| frontend | applies | browser-dom-css, `app/(dashboard)/invoices/` | all | Data fetching, forms and state |
| backend | applies | server-routes, `app/api/` | all | Routes handle auth, validation and changes to data |
| db | applies | sql-postgres, `supabase/migrations/0001_init.sql` | all | Tenant data: invoices and customers |
| security | applies | server-routes, `lib/auth.ts` | all | Auth, many customers' data, public input, a live deploy |
| infra | applies | managed-deploy, `vercel.json` | all | Deployed; config, release and health in scope |
| observability | applies | server-routes, `app/api/` | all | Invoices and payment status to protect, nothing instrumented |
| testing | applies | server-routes, `app/api/` | all | Auth and money paths worth protecting; no tests today |
| lint | applies | `tsconfig.json`, `.eslintrc.json` | all | TypeScript and React code |
| ai | N-A | none | none | No model SDK, no model API calls |
| compliance | applies | server-routes, `lib/auth.ts`, `app/api/invoices/route.ts:34` | terms, privacy, data requests, remote fonts, accessibility exposure and human checks run; tracker, messaging, billing, content, children and AI items skipped | Accounts, customers' personal data and outgoing email |
