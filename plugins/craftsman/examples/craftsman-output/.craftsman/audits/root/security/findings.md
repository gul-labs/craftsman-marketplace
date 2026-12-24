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
key, which is meant to sit in the browser. Row-level security is off on your invoice and customer
tables, so if that key has been given access to them, which the code cannot show, one company's
invoices can be read or changed from outside, skipping every check in your code.
**Technical:** No row-level security on `invoices` / `customers`: `supabase/migrations/0001_init.sql`
creates both in `public` and never enables it, and no later migration does. The route handlers use
their own connection (`lib/db.ts:3`), but the data API is a second path. The missing row-level
security is seen in the migration; the outside access is inferred, because which roles hold grants on
these tables depends on project settings the repo does not show.
**Fix:** Enable row-level security and add owner policies in the same migration, then try it as two
users on a test project. Keep the owner filter in the handlers (`root-SEC-001`), because the server's
own connection may not be subject to the policies. See craft-security → `authz.md`; the SQL method is
in craft-db → `access-patterns.md`.
**Fingerprint:** `scope=root · domain=security · class=no-row-level-security · resource=invoices table`
**Last-checked:** 2026-12-14 · a1bec8f
**Confidence:** inferred

## root-SEC-003 · severity 🟡 · status fixed (merged into root-BE-004)
**What breaks (plain language):** The server trusts whatever the browser sends. The gap is still there;
it is tracked as `root-BE-004`.
**Technical:** No schema validation on request bodies (`app/api/invoices/route.ts:14`). Request input
not parsed by a schema is backend's finding when that domain is in the run, so this record moved.
**Fix:** Tracked in `root-BE-004`. See craft-backend → `validation.md`.
**Fingerprint:** `scope=root · domain=security · class=missing-input-validation · resource=POST /api/invoices`
**Last-checked:** 2026-12-14 · a1bec8f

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
security holes, and attackers scan for these. A stranger can use one of them to run their own code on
your server without logging in.
**Technical:** `package-lock.json` installs `next` 15.2.1. That is older than the fixes for published
advisories, among them remote code execution without a login in React Server Components, which App
Router apps like this one use (CVE-2025-66478, fixed for this line in 15.2.6). The older middleware
bypass, CVE-2025-29927, is not counted here: deployments on Vercel were not affected by it. Vendor
list: `https://github.com/vercel/next.js/security/advisories`.
**Fix:** Upgrade to the current patched release of the 15.x line and re-run the advisory check, then
redeploy: the running build stays exposed until then. See craft-security → `supply-chain.md`.
**Fingerprint:** `scope=root · domain=security · class=vulnerable-framework-version · resource=package-lock.json`
**Last-checked:** 2026-12-14 · a1bec8f
**Confidence:** verified
**Deployment-state:** pending (redeploy after the upgrade)
