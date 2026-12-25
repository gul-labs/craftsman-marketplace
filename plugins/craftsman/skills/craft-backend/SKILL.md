---
name: craft-backend
description: >-
  The Craftsman standard for server-side code: API routes, Server Actions, edge functions, request
  validation, authenticating a request, service logic, error responses, incoming webhooks,
  idempotency and duplicate processing, third-party integrations, route rate-limit middleware,
  background jobs, and the sending side of email and SMS. Use when adding, reviewing or fixing
  anything on the server: "add an endpoint", "validate this input", "why is this returning 500",
  "secure this route", "customers get charged twice", "the webhook ran twice", "send the email in the
  background", "call this API from the server", even if no framework is named. Permission policy (who may
  touch which record) and secrets → craft-security. Tables, queries and migrations → craft-db.
  Deployment, cron configuration and edge limits → craft-infra.
---

# Backend Craft

The standard for server code that stays correct when requests are hostile, repeated or half-finished. The framework, ORM, auth provider and error shape come from the project: extend what it
has, add no second style.

## Discover first

- Entry points: route files, functions marked `"use server"`, `supabase/functions/`, webhook
  and cron routes, queue workers, scripts that send or charge. Python: `main.py`, routers,
  Pydantic models.
- One example each of authentication, validation, an error response, a data call.
- Which outside services are called; which move money or send messages.

## The request, in order

1. **Who.** A shared helper authenticates the caller, resolves the tenant and throws on failure, before any
   business query or write. → `references/auth.md`
2. **What.** Every outside input is parsed by a schema at the edge. → `references/validation.md`
3. **Work.** The handler calls a function that takes the caller's context and scopes by it, so the
   permission check cannot be forgotten. → `references/auth.md`, `references/api-design.md`
4. **Effects.** Related database writes go in one transaction. Emails, charges and other network
   calls happen outside it, after the commit or through an outbox. Anything that costs money, sends or
   creates is safe to run twice. → `references/side-effects.md`
5. **Answer.** Failures return one typed error shape with no internals. → `references/error-contract.md`

When building, follow that order and the project's layout, then try the endpoint (ask first if
the user says the code, or a change under review, is not theirs, config files included): valid, invalid,
no session, another tenant's data, and the same request twice. If it deletes, charges, sends or calls a paid
or outside service, use a throwaway local database and stubbed providers, or ask first.

An endpoint added, changed or reviewed also needs `craft-security` → `references/authz.md`
(authorization) and `craft-db` → `references/access-patterns.md` (tenant scoping) applied. That
includes lists, exports and bulk updates. In an audit that includes
`craft-security`, that domain applies them, and a record another user or team can read or change today is its
finding alone. In an audit without it, load both and report each gap here (one inside a database policy, grant, view
or SQL function is `craft-db`'s when that skill is in the run).

## Scope boundaries

- **Who may touch which record,** token criteria, login abuse, secrets, CORS policy → `craft-security`. This
  skill checks that the structure makes the check hard to skip.
- **Schema, constraints, query speed, row-level security, SQL functions** → `craft-db`.
- **Scheduler and worker deployment, platform timeouts, backoff values, edge limits, DNS for email** →
  `craft-infra`. This skill owns what the job does when it runs, and `missing-timeout` on a call to another
  service (email, payment, HTTP; a model call's is `craft-ai`'s when it runs).
- **Failure alerts, logging** → `craft-observability`. **AI spend limits** → `craft-ai`.
- **The legal reading of a gap in marketing email, SMS or consent records** → `craft-compliance`, emit once.
  The mechanisms are ours: suppression check, unsubscribe endpoint, consent events.
- **An action that failed but looks done:** a server answering success is ours. A client ignoring the
  failed response, or a form's server error the user never sees → `craft-frontend`; any other screen
  that says nothing or the wrong thing → `craft-ux`.

## Apps on a hosted backend

A browser app on Supabase, Firebase or Convex has a backend even with no server of its own. The handlers
are `supabase/functions/*`, SQL functions called with `rpc()`, Firebase functions, or public Convex
functions. Read `references/auth.md`, "Edge functions and database functions".

| Checklist items | On a hosted backend |
| --- | --- |
| Authentication, permission structure, input, side effects, outside failures, webhooks, email, rate limits | Apply to every edge function. For `rpc()` functions, check who can execute them and whether they validate arguments. Their SQL defects and repeat safety, like that of direct client writes, are `craft-db`'s (a reachable leak: `craft-security`'s when it is in the run): name them under "Seen outside this domain" (neither in the run: report them here) |
| Error shape, CORS wiring | Apply to edge functions the browser calls |
| Collections | Server routes only; a client query with no limit is `craft-db`'s |
| Layering, Server Actions | N-A: "no server layer". Newer Lovable apps (TanStack Start) have server functions: treat them as Server Actions |
| Body size | N-A: the platform sets it |
| Jobs and schedules | Apply to `cron.schedule` in migrations. A schedule not in the repo is a dashboard setting (below) |
| JWT check per function, bucket limits, API row cap, auth settings | Read `supabase/config.toml` and migrations. A value only in a dashboard is a dashboard setting (below) |

Direct table access from the browser is governed by row-level security. With no functions at all, this domain
is N-A: say so, and name any ignored `error` result or unbounded client list under "Seen outside this
domain". Dashboard settings are not one finding each: those the repo's docs state are set go under
"Stated, not checked" in the reply, the rest in one 🟢 `unconfirmed-dashboard-settings` finding
(`workspace.md`).

## Reference index

Read only the files your applicable items point to.

- `references/auth.md`: auth helper, permission structure, tenant, Server Actions, edge functions, webhooks
- `references/validation.md`: parsing at the edge, coercion, unknown fields, body size, uploads
- `references/error-contract.md`: error shape, codes, status codes, exception mapping
- `references/side-effects.md`: ordering, outbox, idempotency, outside calls, jobs, schedules, email and SMS
- `references/api-design.md`: handler and service split, collection limits, growth, versioning, rate limiting

## Severity in this domain

- 🔴 Money or data is wrong, or a stranger gets in: double charge on retry or double click, unverified
  payment webhook, an unauthenticated handler or action that reads private data or writes, success answered
  for a failed payment, save or deletion the user relies on, and an open route with no limiter that
  spends money per call (SMS, email; login, signup and reset limits are `craft-security`'s).
- 🟡 Users are degraded or the team is exposed, nothing lost today: invalid input answers 500, internals in
  error bodies, any other false success, a double click that only creates a duplicate record, jobs that
  vanish silently, an unbounded list, a missing limiter elsewhere.
- 🟢 Hygiene: layering, two error shapes that both work, schedules kept outside code.

Between two levels, choose 🔴 if an outsider can reach data, money or accounts, or data can be lost,
otherwise the lower one.

## Audit checklist (for craft-audit)

`craft-audit` turns this list into the `plan.md` todo list. Skip an item that does not apply, with a one-line
reason in `plan.md` (no plan file: under "Skipped checks" in your reply).

Reading rule: open a reference only for an item that applies. Read its opening (down to the Contents list), the sections the item names, its Quick-reject checklist if it has one, and any other section whose heading names something this project has; list the headings with `grep -n '^##' <file>`. A pointer with no § means the whole file. Samples and walkthroughs elsewhere are for building and fixing.

Write findings as craft-audit `workspace.md`, "Canonical findings.md emission format", defines:

`## <scopeLabel>-BE-<NNN> · severity <🔴|🟡|🟢> · status <open|fixed|regressed|wontfix (reason)|fixed (merged into <ID>)>`

Fields in this order, with exact labels: `**What breaks (plain language):**` · `**Technical:**` ·
`**Fix:**` · `**Fingerprint:**` · `**Last-checked:**`, then optional `**Confidence:**`
(`verified | inferred | unverified-from-repo`, absent means `verified`), then optional
`**Deployment-state:**` when the fix counts only once live, then optional `**Fix-attempt:**`, written by whoever fixes it (craft-fix or a person), never by an audit. Number NNN per scope and domain.

- One finding per defect: list the first five places, then a count. Different defects in one file stay
  separate.
- A serious problem that belongs to another domain gets no finding here. Name it with file, line and
  consequence under "Seen outside this domain" in your reply, never in `findings.md`, unless an item makes it yours.
- A finding needs a consequence for a user or the owner at the project's current stage, shown in the repo.
  Preferring another setup is not one.
- Check items by reading code. If the deciding value is outside the repo, use
  `unverified-from-repo`, not a guess.
- Each item's slug is its suggested fingerprint `class`.

- [ ] **Authentication.** List every handler, action and function. Each calls the shared helper before any
      query or write, or is marked public; login, signup and password reset are public by nature.
      A session or API-key lookup in the database is fine, as is repeating the helper call. Flag unchecked
      nullable helpers and ids taken from the request as identity (either, where it lets a user act on
      another's record, is `craft-security`'s), and Next.js apps that check the login only in `proxy.ts` or `middleware.ts`
      (`missing-authn`; a permission check made only there is `craft-security`'s, or yours when it is not in the run) → `references/auth.md § The shared helper, § Finding the auth mechanism,
      § Tenant resolution, § Quick-reject checklist` (Next.js: also `§ Next.js proxy and runtimes`; hosted:
      `§ Edge functions and database functions`)
- [ ] **Permission check cannot be skipped.** Follow client-supplied ids to the query. A record another user
      or team can read or change today is `craft-security`'s alone: name it with file and line, first under
      "Seen outside this domain", and write no finding for that gap. Flag 🟡, once, a structure where nothing
      requires the caller's context, only for a gap nobody can reach today, such as a helper that skips the
      check but has no exposed caller (`authz-check-skippable`). If `craft-security` is not part of this
      run, apply the two standards under "The request, in order", lists, exports and bulk updates included,
      report the reachable records too (a gap inside a database policy, grant, view or SQL function is `craft-db`'s when that skill is in the run), and say in the report that no security audit ran → `references/auth.md
      § Making the authorization check unskippable, § Tenant resolution`
- [ ] **Server Actions** (Next.js and similar; else N-A). Search for `use server`. Each action, or
      the server-only function it calls, reads the session, checks ownership, parses its arguments and
      returns only needed fields. A page-level check does not count. Class by what is missing
      (`missing-authn`, `authz-check-skippable`, `missing-input-validation`); a reachable ownership gap, or a permission check made only in middleware or Proxy, follows the
      item above; a query RLS still scopes is `craft-db`'s when it runs → `references/auth.md § Server Actions`
- [ ] **Input.** Body, query, path, action and function arguments go through a schema. Flag casts, raw bodies
      given to the ORM and missing maximums. A price, plan or role taken from the request is
      `craft-security`'s finding (yours when it is not in the run): name it under "Seen outside this domain" (rule: `craft-security` →
      `references/authz.md`) (`missing-input-validation`) → `references/validation.md § Parse at the edge,
      § What to parse, § Coercion and unknown fields`
- [ ] **Uploads and body size** (N-A when the platform sets the limit and there are no uploads). Direct-to-storage uploads: bucket limits and a path fixed to the user. Self-hosted: a cap at
      the HTTP layer (`missing-upload-limit`) → `references/validation.md § Body size` (uploads: also `§ File uploads`)
- [ ] **Error contract.** Invalid input is a 4xx, not a 500. No stack, SQL or provider message reaches the
      client. One shape across routes; RFC 9457, FastAPI's `detail` and `422` count as one. On Express 4,
      flag async handlers whose rejections nothing catches (`wrong-error-status`, `error-internals-leaked`,
      `inconsistent-error-shape`, `unhandled-async-error`) → `references/error-contract.md § Status codes,
      § Where the handler is registered, § What must not reach the client` (JSON API: also `§ The envelope`;
      a shared error mapper: also `§ The code registry, § Mapping exceptions to responses`)
- [ ] **Repeats are safe.** For each endpoint and job that charges, sends, creates or toggles: what happens on a
      double-click, a retry, and a timeout after the provider acted? Look for a unique constraint or a key
      scoped to the caller. Flag timeouts recorded as failures, and read-then-act status checks
      (`side-effect-no-idempotency`). A resend the user asks for, behind a limiter, is no finding. A balance or counter changed by read-then-write is `craft-db`'s
      `lost-update-race`: name it under "Seen outside this domain" →
      `references/side-effects.md § Idempotency keys, § Handlers that run twice` (own key table: also `§ Idempotency record in Postgres`)
- [ ] **Order of effects.** Network calls and enqueues to a separate queue come after commit. A queue in the
      same database may enqueue inside. Flag promises without `await` in serverless handlers
      (`side-effect-before-commit`, `unawaited-side-effect`) → `references/side-effects.md
      § Order: commit, then act, § No queue yet, § The outbox`
- [ ] **Outside failures are noticed.** Search for unread `{ error }` results (`supabase-js`, Resend),
      unchecked `response.ok`, `catch` blocks that continue, outside calls with no timeout (`fetch`, email or SMS SDK calls a request or job waits on; a model's: Scope), and local state that says
      "cancelled" or "paid" without the provider (`false-success` when the caller is told it worked,
      otherwise `outside-failure-ignored`; `missing-timeout`) → `references/side-effects.md § Outside calls,
      § Quick-reject checklist`
- [ ] **Incoming webhooks** (N-A if none, except paid access if the app sells subscriptions). The signature is verified the provider's way (usually the raw body, unparsed) before any
      write, old timestamps are refused where the scheme has them, and the event id is stored under a unique
      constraint together with the work. No reliance on order; 2xx only after storing
      (`webhook-not-verified`, `side-effect-no-idempotency`). Paid access ends when the subscription ends:
      cancel and expiry events are handled, or access is checked against the live status (`entitlement-not-revoked`). An event row committed before an effect that calls another service is this item's (the retry is skipped as seen); before an effect made only of database writes it is `craft-db`'s `non-atomic-write`, named under "Seen outside this
      domain" (an inbox a worker drains, marking each row done with its effect, is neither) → `references/auth.md § Incoming webhooks,
      § Webhook handler example, § Quick-reject checklist`
- [ ] **Jobs and schedules** (N-A if none). Handlers tolerate a second run, a schedule runs once per window,
      it is defined in the repo, HTTP cron routes check a secret, and exhausted retries raise an alert
      (`job-not-repeatable`, `schedule-not-in-repo`, `unprotected-cron-route`, `silent-job-failure`; a worker
      whose error tracking never starts is `craft-observability`'s `no-error-tracking`: hand it on) →
      `references/side-effects.md § Handlers that run twice, § Scheduled work`
- [ ] **Email and SMS** (N-A if none sent). Bounces and complaints are suppressed by the provider (then OK) or
      by the app. If it sends marketing: every send path checks the suppression list, unsubscribe works
      without login, consent is stored with a timestamp. A mechanism that exists but fails is a finding here;
      one that is missing altogether goes to `craft-compliance` under "Seen outside this domain"
      (`no-email-suppression`, `marketing-email-no-unsubscribe`, `missing-consent-record`) →
      `references/side-effects.md § Email and SMS`
- [ ] **Rate limiting.** Sending, exports, payments and signed-in forms have a limiter before the handler, with a
      shared counter and a key the client cannot forge. Signed-in routes are limited by the verified user id; an
      IP-only rule does not. A platform or firewall rule counts if its key does. Login limits, and no-login forms that send or write,
      belong to `craft-security`, edge capacity to `craft-infra`, model routes to `craft-ai` (an IP-only limit there included); a limiter that
      exists but does not work, off those routes, is recorded here (`missing-rate-limit`, `rate-limit-ineffective`) →
      `references/api-design.md § Rate limiting`
- [ ] **Collections and responses.** Server lists that can realistically grow large have a server-side
      maximum; a platform row cap counts as one, and then the defect is a list it cuts off silently, 🟡.
      Responses name their fields instead of returning whole rows. No state change on `GET`
      (`unbounded-list`, `excess-data-in-response`, `state-change-on-get`) → `references/api-design.md
      § Routes and responses, § Collections need a maximum,
      § Changing a published API`
- [ ] **CORS wiring** (N-A when only the same origin calls the API). The middleware runs on the routes that
      need it, before authentication, so preflight requests succeed. Which origins are allowed:
      `craft-security` → `references/headers-cors.md` (`cors-wiring-broken`)
- [ ] **Consistency and layering.** One validation library, one auth helper, one error shape. Inline queries
      alone are no finding; a rule copied into several handlers is 🟢, 🟡 where copies differ; untested
      money logic 🟡 (`inconsistent-layering`) → `references/api-design.md § Where the logic lives`
