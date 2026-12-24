# Authentication & Authorization

**Authentication (authN)** proves who the caller is. **Authorization (authZ)** decides what they may
do to a specific object. Identity is established once per request; authorization is checked again at
every resource. A valid session is necessary and never sufficient.

> **Scope split.** This file owns the authorization policy, the review of login flows, and the
> criteria a token check must meet. `craft-backend` → `auth.md` owns the wiring: where verification
> runs and how the principal and tenant reach the handler. Hiding a button is UX, not a control.

---

## Contents

- [Find where authorization lives](#find-where-authorization-lives)
- [Enforce at the resource, every request](#enforce-at-the-resource-every-request)
- [When the browser talks straight to the database](#when-the-browser-talks-straight-to-the-database)
- [Supabase](#supabase)
- [Firebase](#firebase)
- [Convex](#convex)
- [IDOR and tenant scoping](#idor-and-tenant-scoping)
- [Roles and the source of truth](#roles-and-the-source-of-truth)
- [Reviewing the login flow](#reviewing-the-login-flow)
- [Login abuse limits](#login-abuse-limits)
- [Token verification](#token-verification)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Find where authorization lives

Decide this first, because it decides what to read:

| What you find | Where authorization is enforced |
| --- | --- |
| Route handlers, controllers, Server Actions, tRPC or GraphQL resolvers | In each handler, against the loaded object |
| `createClient(` from `supabase-js` in browser code, or any PostgREST data API | In table grants and row-level security (RLS) policies |
| Firebase client SDK in browser code | In the rules files named in `firebase.json` |
| Convex | Inside each public `query`, `mutation` and `action` function |

Many projects have two of these. Audit each path to the data; the weakest one decides.

---

## Enforce at the resource, every request

Global middleware (a path matcher, `proxy.ts`) runs before anything knows which record is touched, so it
cannot make the decision. A guard on the route that loads the record and checks its owner before the handler
runs does make it, and is not a finding.

- **Authorize the object, not the route.** Load the record scoped to the caller (see "IDOR and tenant
  scoping"), or load it and confirm ownership.
- **Deny by default.** A handler that can't prove the caller is entitled refuses. New endpoints,
  fields and actions start closed.
- **Check on every request.** Permissions change while sessions live on, so don't cache an "allow"
  across a session.
- **Every verb and every field.** Read, list, write and delete are separate permissions. An
  admin-only field in an update body must be rejected for everyone else (mass assignment): look for
  `req.body` or parsed form data spread straight into an update call.
- **Server Actions are public endpoints.** An exported function in a `"use server"` file can be called
  with a direct POST, and a check on the page around it does not cover it. Search for `"use server"`
  as well as route files. An action that takes a user or tenant id as an argument and trusts it is 🔴.
- **Global middleware or Proxy alone is not authorization.** A guard on the route that loads the record and checks its owner is a handler-level check, as above. (Where the only check there is the login, the class is `missing-authn`, the shared name
  `craft-backend` also uses, so the two merge; `authz-check-skippable` is for a permission check
  made only there.) A matcher that skips a path also skips the
  Server Actions called from it, and the Next.js team no longer treats a Proxy bypass as a
  vulnerability, because the check belongs next to the data (verified 2026-12). A private page or
  action protected only there is a finding.
- **Route matchers on localized apps.** `/dashboard` can be protected while `/de/dashboard` is open.
  Read the installed matcher's own pattern syntax, then request one protected path per locale signed
  out (expect a redirect or 401) and one public path (expect 200). Report only a path you showed to
  be open, as `missing-authn`. If the app can't be run, mark the finding `inferred`.
- **Same answer for "missing" and "not yours".** Usually `404` for both, so ids can't be probed.
- **One shared policy function, called in each handler.** `can(user, action, resource)` keeps the rules
  testable. It still needs the object, so it can't move up into middleware.

---

## When the browser talks straight to the database

On Supabase, Firebase and similar backends the browser reads and writes data itself. There is no
handler in between, so **the grants and access rules are the authorization**. Don't mark the check N-A
and don't ask for a rewrite to a server layer: this is a working design when the rules are right.

This section applies whenever the browser holds the project's public key or config, even if the
app's own code only signs users in there and loads its data through server routes: anyone can take
the key from the page and call the data API with it, so a table with row-level security off is
readable all the same, unless the `anon` and `authenticated` roles hold no `SELECT` grant on it (with only
`INSERT`, strangers can add rows but not read them: say that instead). A key with a public
prefix counts even when only server code imports it today. When no migration grants or revokes, assume the
platform's default grants on tables in `public` and mark the finding `inferred`.

**Boundary with craft-db.** Craft-security owns "can user A read or change user B's data", including
whether RLS is on and what each policy allows. Craft-db owns schema, policy performance and migration
quality. A rule that exposes data is emitted once, here, with class `no-row-level-security` or
`missing-authz`.

---

## Supabase

Read `supabase/migrations/*.sql` in order and work out the final state of each table. Then check:

- **RLS is on for every table in an exposed schema** (`public` unless `supabase/config.toml` says
  otherwise). With RLS off, anyone holding the public key can use the table to the extent of its
  grants. Private data in such a table is 🔴, unless the `anon` and `authenticated` roles hold no grant on it. A policy without `enable row level security` on its table
  does nothing.
- **Read each policy's condition; don't count policies.** `using (true)` or `auth.uid() is not null`
  looks configured and separates nobody (unless a policy created `as restrictive` on the same table, for the same command, still
  limits rows to the tenant for every role the loose policy lets in). `using (true)` is correct only for data meant to be public,
  and without a `to` clause it includes signed-out visitors. An `insert` policy needs a `with check`
  that ties the row to the caller. On `update`, a missing `with check` falls back to the `using`
  condition, so it is not a hole by itself, but `with check (true)` lets a user hand rows to someone
  else, unless column grants keep them from writing the owner column. Permissive policies for the same command combine with OR, so one loose policy undoes the other
  permissive ones; a policy created `as restrictive` still applies on top, to `using` and to `with check` alike, and
  where one limits rows to the tenant neither a loose policy nor `with check (true)` is a leak between
  tenants (rows private to one member still need an owner condition). A restrictive
  policy binds only the commands and roles it names (members of those roles included): one written `to
  authenticated` does nothing for `anon`. Which commands a policy reaches is wider than its name: Postgres
  also applies `select` policies to a write that reads the row (a `where` clause, `returning`, an upsert).
  So before you report a write as reachable past a restrictive policy, or dismiss one because of it, check
  the statement against the "Policies applied by command type" table in the Postgres `create policy` page;
  where the repo does not settle it, the finding is `unverified-from-repo`. A loose policy that
  also lets `anon` in (no `to` clause, `to public` or `to anon`) is then still the leak, where `anon` holds a
  grant on the table.
- **RLS protects rows, not columns.** If users may insert or update their own `profiles` row and that row
  holds `role`, `plan` or `credits`, they can make themselves admin or upgrade for free, unless column
  grants, a trigger or a `with check` on the value already stop it. Move those columns
  to a table users can't write, or revoke table-wide `insert` and `update` and grant each on the safe
  columns only, so a new row gets the column defaults for the rest.
- **No decision rests on `user_metadata`**, because users can edit it. Use `app_metadata` or a
  membership table.
- **Views and functions can skip RLS.** A view over rows that are not meant to be public, which `anon` or `authenticated` can read, needs `security_invoker = true` (Postgres 15+) or a filter on the caller in its own query; one only a server role can read needs neither, but the route that returns its rows is still traced like any other query: it must scope them to the caller. A
  `security definer` function that `anon` or `authenticated` can call needs its own check of the
  caller where it reads or changes anything that is not meant to be public: without one, the exposure is
  the finding here. Its `search_path` should be fixed too, but a
  missing one on a function whose caller check holds is `craft-db`'s `unpinned-search-path`, not a
  second finding here.
- **Storage.** A public bucket serves any file to anyone with the URL, whatever the policies say.
  Private files need a private bucket and policies on `storage.objects` that check the owner.
- **Edge Functions** (`supabase/functions/`) are ordinary handlers. One that uses the secret or
  `service_role` key skips RLS, so it must check the caller and filter by them. `verify_jwt = false` in
  `config.toml` is right for a public endpoint, a signed webhook, or a function whose own code verifies the
  caller (a user token or a secret key). Read the handler before you report it. Left on, it does not prove
  a signed-in user: a request that carries only the project's public key passes it (Supabase's function
  auth page, read 2026-12), so the handler still has to read the user.
- **Keys.** The public key (`sb_publishable_…`, or the legacy `anon` key) in browser code is expected.
  The secret key (`sb_secret_…`, or legacy `service_role`) reachable from client code is 🔴 → `secrets.md`.

Settings changed in the dashboard are not in the repo. When no migration shows the state of a table,
don't state that RLS is missing: list it in the one `unconfirmed-dashboard-settings` finding
(craft-audit `workspace.md`, which also says when to rate it higher). Give the user this query for the
SQL editor:

```sql
-- Supabase / Postgres 15+. Read-only. Any row with rls_on = false needs a reason.
select c.relname as table_name, c.relrowsecurity as rls_on, count(p.policyname) as policies
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policies p on p.schemaname = n.nspname and p.tablename = c.relname
where n.nspname = 'public' and c.relkind in ('r', 'p')
group by 1, 2
order by 2, 1;
```

The project's Security Advisor page lists the same gaps plus unsafe views. It checks structure, not
whether a rule is the right one. Whether new tables are exposed automatically depends on the project's
default grants, which Supabase changed during 2026 (verified 2026-12; check the project).

**Fixing it.** Turning RLS on with no policy blocks the app, so ship the policies in the same
migration and exercise the signed-in screens on a test project first. **Prove it** there too: signed in
as user A with the public key, request user B's row and expect nothing back. Then try to update it, and
read the row again as user B to confirm it did not change: a Supabase update returns no rows by default,
even when it worked. Don't probe the production database.

---

## Firebase

`firebase.json` names the rules files. Flag `if true`, rules that check only that someone is signed in,
and test-mode rules left in place. A correct rule compares `request.auth.uid` with the owner in the
path or document, and checks the incoming data on writes. In Realtime Database, access granted on a
parent path can't be taken away on a child. Server libraries bypass the rules, so code that uses them
is an ordinary handler. If no rules file is in the repo, the rules fall under the same
dashboard-settings finding.

---

## Convex

Convex has no row rules. Every exported `query`, `mutation` and `action` can be called by anyone, so
each needs `ctx.auth.getUserIdentity()` plus an ownership check, exactly like a route handler.
Functions meant only for other functions should be `internalQuery`, `internalMutation` or
`internalAction`.

---

## IDOR and tenant scoping

The trace does not stop at the query the route runs. Where that query reads a view, calls a SQL function or
leaves the filtering to a row-level security policy, read that SQL too: a route that filters by tenant still
leaks when the view under it joins in another tenant's rows.

The most common and most damaging access bug: a signed-in user reads or changes another customer's
data by supplying its id. (IDOR; OWASP calls it Broken Object Level Authorization.) **An id from the
client is a request, not proof of ownership.**

- **Scope every query by the user or tenant from the verified session:**

  ```ts
  // Prisma-style; use the repo's own data layer
  db.invoice.findUnique({ where: { id: params.id } })                                        // wrong
  db.invoice.findFirst({ where: { id: params.id, workspaceId: session.workspaceId } })       // right
  // Prisma drops a filter whose value is `undefined` (tested on 7.10: the "right" line then returned another
  // tenant's row), so refuse the request before the query when the session carries no tenant.
  ```

- **Treat ids and fields from request bodies, headers and AI tool-call arguments the same way.** If a
  body carries `workspaceId`, confirm the caller is a member of it. (Who reports a model-supplied id: the
  note at the end of this list.)
- **Don't take a price, plan, discount, credit amount or role from the client.** The browser says which
  product; the server looks up what it costs. Grant paid access from the payment provider's verified
  webhook, not from the success-page redirect. A checkout that charges an amount from the request body
  is 🔴.
- **Make the scope structural.** A filter each developer must remember gets forgotten once. The shared
  query helper and the RLS backstop behind a server are `craft-db` → `access-patterns.md`.
- **Check the full chain on nested resources:** the task belongs to the project, the project to the
  workspace, the user to the workspace.
- **Unguessable ids are not authorization.** They leak through links, logs and referrers.

A record that another user or team can read or change today is this skill's finding alone:
`craft-backend` and `craft-db` hand it on. One exception in an audit: an id the model supplied to a
tool handler, or returned to the route that called it, used without an owner check is `craft-ai`'s
finding when that skill is in the run (owner table, findings format); name it under "Seen outside this
domain".

---

## Roles and the source of truth

- **Decide from the server's own store at request time**, not from a `role` field the client sends. A
  signed token claim is trustworthy for what was true when it was issued; for anything that may have
  been revoked since, check the store.
- **Default for an MVP:** a role column on the membership (or user) and one plain
  `can(role, action, resource)` function, plus ownership checks. Reach for a policy library (CASL is
  the default) only when that function has become hard to read, because early abstraction hides bugs.

---

## Reviewing the login flow

If a managed provider (Clerk, Auth0, Supabase Auth, Firebase Auth) runs login, check its settings, not
its internals; what the repo can't show goes in the one dashboard-settings finding. If the app runs
its own login:

- **Passwords** are stored with argon2id, scrypt or bcrypt, never in plain text or with a fast hash
  such as SHA-256 (🔴). At least 15 characters when the password is the only factor, 8 with a second
  factor, checked against a common-password list. No forced symbols and no scheduled resets (NIST SP
  800-63B-4).
- **Session cookies** are `HttpOnly`, `Secure` and explicitly `SameSite`; prefer a `__Host-` name.
  Issue a new session id at login and when privileges change, and end other sessions on password change.
- **Reset, invite and magic links** are random, stored hashed and single-use. Craftsman's starting
  default is a one-hour life for reset and magic links, because a mailbox is often read later by
  someone else. Invites can live for days.
- **The answer is the same whether or not the account exists**, on login, signup and reset.
- **OAuth login** uses the code flow with PKCE, checks `state`, and matches redirect URLs exactly.
- **Admin accounts** have a second factor or a passkey.

---

## Login abuse limits

Login, password reset, one-time codes and token endpoints need a limit per IP and per account. A route of
the app's own that forwards to a hosted provider is judged by the rule further down: one limit of its own,
by client address or by account, is enough there.

- **Key the account limit on the identifier the caller typed, normalized, whether or not the account
  exists.** Keying on `userId` leaves unknown emails unthrottled and reveals who has an account.
- **Slow attempts down progressively instead of locking the account**, or anyone can lock a customer
  out by typing wrong passwords.
- Managed providers usually do this for a sign-in that goes from the browser straight to the provider.
  Their settings are often not in the repo. One the project's docs state is on goes under "Stated, not
  checked"; any other joins the one `unconfirmed-dashboard-settings` finding. Neither is a
  `missing-rate-limit`. A route of the app's own is the next rule, and needs no dashboard to judge.
- **A sign-in or password-reset route of the app's own that forwards to a hosted provider needs its own
  limit,** keyed on the client address or the account: the provider's per-address limit counts your
  server's address, not the visitor's, unless the route forwards the visitor's address and the provider documents that its rate limit counts that forwarded address (then this is not a finding; forwarding used only for risk scoring does not count). Report it as `missing-rate-limit` here, not as a dashboard setting.
- **A limit that cannot work counts as missing.** A counter kept in instance memory on serverless, where
  instances start and stop per request, or a key the caller can forge (a client-set header), stops nobody:
  report `missing-rate-limit` for that login route and say why the limiter does not count. In-memory
  counters on a small fixed number of replicas still cap attempts (the cap times the replicas): no finding.
- **Emit once.** Craft-security owns this policy, a login limiter that does not work included. In-app middleware for other routes is
  `craft-backend`, edge capacity is `craft-infra`, model spend is `craft-ai`.

---

## Token verification

**First find out who verifies.** If a provider's SDK does it, confirm that its verifying call runs on
every protected path, and don't report settings it handles internally. What to flag in every case is a
**decoded but unverified token whose contents are trusted**: `jwtDecode(`, a bare `decode(`,
`verify_signature: False`, or Supabase's `getSession()` in server code, which reads the cookie without
checking it (`getClaims()` or `getUser()` verify; verified 2026-12).

For verification the app does itself:

- **Pin the algorithm and key**, reject `alg: none`, and use a maintained library. An unpinned
  algorithm lets an attacker sign with the public key.
- **Check `exp`, `iss` and `aud`**, or a token minted for another service is accepted here.
- **Short access tokens, rotated refresh tokens.** Craftsman's starting defaults: access 15 minutes and
  at most an hour; refresh 30 to 90 days. Shorten them for sensitive products. Replace the refresh token
  on every use. If an already-used one appears, **revoke every token descended from that login** and ask
  for a new sign-in: rejecting only the old token leaves a thief who refreshed first still signed in.
  Allow a few seconds' grace for parallel tabs.
- **Instant logout needs server state:** a session record, or a token version checked against the store.
- **Claims are readable by whoever holds the token.** Store an id, not personal data or secrets. The
  signing key is a secret → `secrets.md`.
- **The library must run where the check runs.** Next.js 15 and earlier run `middleware` on the Edge
  runtime by default, which lacks Node's `crypto` module (use `jose` or the provider SDK). Next.js 16
  renamed it `proxy` and runs it on Node.js (verified 2026-12; check the installed version).

---

## Quick-reject checklist

Flag with `file:line` and the fix:

| Pattern | Fix |
| --- | --- |
| Table with private data in an exposed schema, RLS off | Turn it on and add owner policies in the same migration |
| `using (true)` or "signed in" policy on private data | Compare the row's owner or tenant with the caller |
| Users can write `role`, `plan` or `credits` on their own row | Move them to a table users can't write, or grant inserts and updates on the safe columns only |
| Permission checked only in global middleware, Proxy or on the page (a login check only there: `missing-authn`; a route guard that loads the record and checks its owner is a handler-level check, not this row) | Authorize the object in the handler or Server Action |
| Query by client id with no owner or tenant filter, where no caller check and no row-level security stops it (one a handler-level caller check still stops is `craft-db`'s structural finding; one only global middleware or Proxy stops is the row above) | Scope by the session's user or tenant |
| Tenant id from body or header used as the authority | Use the session's tenant, or verify membership |
| Amount, plan or role read from the request body | Look it up server-side from an id |
| Request body spread into an update | Allow-list writable fields per role |
| Nested route checks only the last id | Verify the whole parent chain |
| `403` for "not yours" but `404` for "missing" | Same response for both |
| Token decoded, not verified, and trusted | Call the verifying function; pin the algorithm; check `exp`, `iss`, `aud` |
| Reused refresh token only rejected | Revoke the whole token family |
| Login limit keyed on `userId`, or a hard lockout | Key on the typed identifier; slow down progressively |
| UUID treated as the access control | Scope the query anyway |
