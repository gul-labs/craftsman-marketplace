# Security Findings — root

> Generated: 2026-12-14 · commit a1bec8f · driven by craft-security · scope: root

## root-SEC-001 · severity 🔴 · status open
**What breaks (plain language):** Anyone logged in can open *any* customer's invoice — including other
businesses' — just by changing the number in the URL. Their private billing data leaks.
**Technical:** No per-resource authorization on `GET /api/invoices/:id` (IDOR / broken object-level
authZ). The handler fetches by id with no tenant scoping. `app/api/invoices/[id]/route.ts:12`.
**Fix:** Scope the query to the authenticated user's org and deny by default
(`where id = $1 and org_id = $2`). See craft-security → `authz.md`.
**Fingerprint:** `scope=root · domain=security · class=missing-authz · resource=GET /api/invoices/:id`
**Last-checked:** 2026-12-14 · a1bec8f

## root-SEC-002 · severity 🔴 · status open
**What breaks (plain language):** Supabase can serve tables straight to anyone holding the app's public
key, which is meant to sit in the browser. With row-level security off, that route skips every check in
your code, so one company's invoices can be read or changed from outside.
**Technical:** No row-level security on `invoices` / `customers`: `supabase/migrations/0001_init.sql`
creates both in `public` and never enables it, and no later migration does. The route handlers use
their own connection (`lib/db.ts:3`), but the data API is a second path. Which roles hold grants
depends on project settings the repo does not show.
**Fix:** Enable row-level security and add owner policies in the same migration, then try it as two
users on a test project. Keep the owner filter in the handlers (`root-SEC-001`), because the server's
own connection may not be subject to the policies. See craft-security → `authz.md`; the SQL method is
in craft-db → `access-patterns.md`.
**Fingerprint:** `scope=root · domain=security · class=no-row-level-security · resource=invoices table`
**Last-checked:** 2026-12-14 · a1bec8f
**Confidence:** inferred

## root-SEC-003 · severity 🟡 · status open
**What breaks (plain language):** The server trusts whatever the browser sends. A malformed or hostile
request body can write bad data or crash the handler — there's no gate at the door.
**Technical:** No schema validation on request bodies; `POST /api/invoices` reads `await req.json()`
and uses fields directly. `app/api/invoices/route.ts:14`. No `zod`/`valibot` in `package.json`.
**Fix:** Validate every request body with a schema at the boundary; reject on parse failure. See
craft-security → `input-output.md` and craft-backend → `validation.md`.
**Fingerprint:** `scope=root · domain=security · class=missing-input-validation · resource=POST /api/invoices`
**Last-checked:** 2026-12-14 · a1bec8f
**Fix-attempt:** 2026-12-16 · c3f0a2d · added a Zod schema for the request body

## root-SEC-004 · severity 🟢 · status open
**What breaks (plain language):** The code cannot show that the database admin key stays out of the
browser. If it did reach the browser, anyone could read or wipe the whole database.
**Technical:** No `.env.example` and no validated env module, and nothing marks `lib/db.ts` as
server-only, so the repo cannot show where `SUPABASE_SERVICE_ROLE_KEY` ends up. To check: (1) in the
Vercel project settings, that no variable with a `NEXT_PUBLIC_` prefix holds this key; (2) in the
deployed site's JavaScript, that the key does not appear.
**Fix:** Make both checks. If the key is exposed, replace it in Supabase and keep the new one
server-only. See craft-security → `secrets.md`.
**Fingerprint:** `scope=root · domain=security · class=unconfirmed-dashboard-settings · resource=app-wide`
**Last-checked:** 2026-12-14 · a1bec8f
**Confidence:** unverified-from-repo

## root-SEC-005 · severity 🔴 · status open
**What breaks (plain language):** The web framework your app runs on is an old release with published
security holes, and attackers scan for these. A stranger can use them to skip checks that run before a
request reaches your code, or to run their own code on your server without logging in.
**Technical:** `package-lock.json` installs `next` 15.2.1. That is older than the 15.2.3 fix for
CVE-2025-29927, where a crafted request header skips Next.js middleware and any access check done
there. It is also older than the fixes for later advisories, among them remote code execution without a
login in React Server Components, which App Router apps like this one use. Vendor list:
`https://github.com/vercel/next.js/security/advisories`.
**Fix:** Upgrade to the current patched release of the 15.x line and re-run the advisory check, then
redeploy: the running build stays exposed until then. See craft-security → `supply-chain.md`.
**Fingerprint:** `scope=root · domain=security · class=vulnerable-framework-version · resource=package-lock.json`
**Last-checked:** 2026-12-14 · a1bec8f
**Confidence:** verified
**Deployment-state:** pending (redeploy after the upgrade)
