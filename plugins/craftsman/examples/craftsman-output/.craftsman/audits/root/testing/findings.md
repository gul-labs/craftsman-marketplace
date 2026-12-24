# Testing Findings — root

> Generated: 2026-12-14 · commit a1bec8f · driven by craft-testing · scope: root

## root-TEST-001 · severity 🟡 · status open
**What breaks (plain language):** The app has no automated tests. A one-line change can break sign-in,
corrupt amounts, mark the wrong invoice paid or show one company's invoices to another, and nothing
will catch it before a customer does.
**Technical:** No `vitest`/`jest`/`playwright` in `package.json`; no `*.test.*` / `*.spec.*` files.
The first three to write cover sign-in (`lib/auth.ts`), creating an invoice and marking it paid
(`app/api/invoices/route.ts` and the change on the dashboard; no payment provider is involved, so this
is the write users would least forgive losing) and keeping two companies' data apart.
**Fix:** Add a runner and a `test` script, naming the new dependency before installing it, with made-up
data on a disposable local database. (1) A browser test: a seeded user signs in and sees their own
data, and a wrong password does not get in. (2) A server test: creating and marking paid change only
the right invoice, and a signed-out caller is refused (`root-BE-002` will fail it until fixed). (3) A
second company's user and a signed-out caller cannot read, change or delete the first one's invoice.
See craft-testing → `strategy.md`.
**Fingerprint:** `scope=root · domain=testing · class=no-tests · resource=app-wide`
**Last-checked:** 2026-12-14 · a1bec8f

## root-TEST-002 · severity 🟡 · status open
**What breaks (plain language):** Nothing would notice if one company could open another's invoices,
through your server (`root-SEC-001`) or straight from the database with the app's public key
(`root-SEC-002`). Even after you fix both, the next change can reopen either one.
**Technical:** No test of who may use `GET /api/invoices/:id`, and none of the database's access rules
on `invoices` / `customers` (`supabase/migrations/0001_init.sql`). A test through the route says
nothing about the second path, which never touches your handlers.
**Fix:** Test each path with two companies' users. Through the route: A asking for B's invoice id gets
403/404, never data. Against the database, on a local Supabase stack only: with the publishable key,
two signed-in users and a signed-out client cannot read, change or delete rows that are not theirs.
See craft-testing → `hosted-backends.md` and `backend-data-testing.md`.
**Fingerprint:** `scope=root · domain=testing · class=no-access-control-tests · resource=invoices table`
**Last-checked:** 2026-12-14 · a1bec8f

## root-TEST-003 · severity 🟡 · status open
**What breaks (plain language):** Even if someone adds tests locally, CI never runs them — and today
there's no `test` script at all. Broken checks never block a merge.
**Technical:** `package.json` has no `"test"` script; no CI workflow invokes tests (see also
`root-INFRA-002`). A green Vercel build does not mean tests passed.
**Fix:** Add a `test` script + runner, then wire it into the PR quality gate. See craft-testing →
`strategy.md` and craft-infra → `ci-cd.md`.
**Fingerprint:** `scope=root · domain=testing · class=ci-does-not-run-tests · resource=package.json`
**Last-checked:** 2026-12-14 · a1bec8f
