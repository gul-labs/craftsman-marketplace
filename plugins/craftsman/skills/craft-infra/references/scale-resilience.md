# Scale and Resilience

Every outbound call is a place where a slow dependency can take the whole app down. Bound each call,
retry only what is safe to repeat, limit what one client can consume, and know which of these
survive on the runtime you have.

Login-abuse policy belongs to `craft-security`, route middleware to `craft-backend`, LLM spend to
`craft-ai`; platform and edge capacity limits belong here. Idempotency belongs to `craft-backend` →
`side-effects.md`. An audit's missing timeout on a call to another service (email, payment, any HTTP
client) is `craft-backend`'s `missing-timeout`, or `craft-ai`'s on a call to a model provider when that skill is in the run: hand it on (run alone, report it). The platform's own
request, function and health-check timeouts are this skill's.

## Contents

- [Identify the runtime](#identify-the-runtime)
- [Distance to the database](#distance-to-the-database)
- [Timeouts](#timeouts)
- [Retries](#retries)
- [Circuit breakers](#circuit-breakers)
- [Platform and edge limits](#platform-and-edge-limits)
- [Load check before launch](#load-check-before-launch)
- [Quick-reject checklist](#quick-reject-checklist)

## Identify the runtime

Look for `vercel.json`, `netlify.toml`, `wrangler.jsonc`/`wrangler.toml`, `serverless.yml`, SAM or
CDK Lambda definitions, `sst.config.ts`, `supabase/functions/`, `fly.toml`, `render.yaml`,
`railway.toml`, `Dockerfile`, `docker-compose.yml`, and adapter packages.

| State held in process memory | Long-lived | Serverless and Workers |
| --- | --- | --- |
| Breaker state, rate counters, concurrency limiter, metrics registry | Works per process | Per instance, can vanish at any time: it limits nothing globally |
| Request or user data in module scope | A leak risk | A leak risk: concurrent requests share an instance |

**Never keep request or user data in module scope.** Vercel's Fluid compute (default for new
projects) and Workers isolates run several requests in one process, so another user's request can
read it. Caching clients and configuration there is fine.

## Distance to the database

A function far from its database pays the round trip on every query, which looks like slow queries. Check
this before building caches or precomputed tables:

- **Match the function's region to the database's.** On Vercel, functions in a new project default to `iad1`
  (Washington, D.C.) wherever the database is; the Edge runtime instead runs near the visitor, which can be
  far from the database. Set `regions` in `vercel.json` or the function region in the dashboard
  ([Vercel's region docs](https://vercel.com/docs/functions/configuring-functions/region), checked 2026-12).
- **Measure from the deployed staging environment, against the staging database:** time `SELECT 1` through
  the app's pool, then one representative read-only query. Where the call is metered (function compute, or a
  database that bills for waking), get the owner's authorization first. A laptop measures its own distance to
  the database, and a preview deployment may lack staging's variables or database.

## Timeouts

Set one on every outbound call; many clients wait indefinitely by default.

- `fetch`: `signal: AbortSignal.timeout(5_000)`. SDKs and other clients have their own options; use
  the one the repo's client documents, for both connecting and responding.
- Keep it shorter than the effective request deadline, so the app can answer with an error instead of being
  cut off. That deadline is the shortest limit on the path: the function's own, or a gateway, proxy or client
  in front that gives up sooner. Dependency calls made one after another, their retries and the waits between
  them share it, so their total has to fit below it with time left to respond.
- On Vercel the function's limit is `maxDuration`, which can be at or below the plan's maximum; a function that
  reaches it before responding returns a 504 instead of your error
  ([Vercel's duration docs](https://vercel.com/docs/functions/configuring-functions/duration), checked
  2026-12). Where to set it: `iac.md`.
- Databases: a server-side statement timeout on the role, plus a separate connection-acquire
  timeout (`craft-db` → `connection-pooling.md`; a transaction pooler can drop or leak session
  settings).
- Queues: a processing deadline or visibility timeout.

Name the values in config or one constant.

Also cap how many calls run at once against a slow or rate-limited dependency (`p-limit`, the
queue's prefetch setting), so a backlog cannot exhaust memory, sockets or connections. The cap is
per process.

## Retries

- Retry only idempotent operations, or writes whose idempotency key the receiver is documented to
  honor: an ignored key means a second charge. Send the same key on every attempt, and stop before the
  receiver forgets it (Stripe API v1 may drop a key after 24 hours).
- Retry only transient failures: network errors, timeouts, `429`, `502`, `503`. Not other `4xx`.
- Exponential backoff with full jitter, a delay cap and a small attempt limit (Craftsman starting
  default: 3 on a request path, tuned to the request's time budget).
- Honor `Retry-After` when the server sends it.
- Use the SDK's built-in retry or the library already in the repo, and check you are not stacking
  two layers of retries.

## Circuit breakers

Require timeouts everywhere. Add a breaker when a failing dependency would pile up requests and take
other features with it; a small app with one instance and short timeouts rarely needs one.

On long-lived services an in-process breaker works (`opossum`, Resilience4j, Polly). On serverless,
in-process state is per instance, so use a short timeout plus a concurrency cap, or keep the state
in a shared store or gateway. An API gateway that only throttles is not a circuit breaker. AWS App
Mesh is discontinued; do not propose it.

## Platform and edge limits

Without a limit in front of the app, one script can use up its capacity or its budget. Use what the
host offers before building anything (verified 2026-12):

| Host | Control | Caveat |
| --- | --- | --- |
| Vercel | WAF rate-limiting rules in the Firewall | Counted per region; Hobby allows one rule |
| Cloudflare | WAF rate-limiting rules; the Workers rate-limiting binding | Approximate; the binding counts per location |
| Own proxy | nginx `limit_req`, the load balancer's limiter | Per proxy unless shared |
| Any other host | A request limit its config or docs show | With none shown, N-A unless a proxy or CDN is in front. A connection or concurrency limit is not a request limit |

Dashboard rules are not in the repo and follow the dashboard-settings rule (craft-audit `workspace.md`):
in the reply under "Stated, not checked" when the repo's docs say one is on, otherwise in the one
`unconfirmed-dashboard-settings` finding. Where the only dynamic endpoints are a managed backend with its own
limits and no function of the project's spends money per call, this is N-A. Counters you write
yourself live in a shared store, not process memory, and a refused request gets `429` with
`Retry-After`. Under overload, refuse some requests quickly rather than timing out all of them.

## Load check before launch

From the first paying customers on, run one short load test (k6, autocannon or the tool in the repo)
against the critical path. Craftsman starting default: 50 to 100 concurrent users, tuned to the expected traffic.
It exists to find pool exhaustion and latency collapse early, not to benchmark. Run it against
staging with third-party and paid calls stubbed, and ask before running any load against a live
system.

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Outbound call with no timeout (in an audit this is `craft-backend`'s finding, or `craft-ai`'s on a model call when it runs: hand it on) | Add one, shorter than the request limit |
| Retry without jitter or a cap | Full jitter, attempt and delay limits |
| Retrying non-idempotent writes or all errors | An idempotency key the receiver honors, the same on every attempt; retry transient errors only |
| In-memory breaker or limiter expected to be global on serverless | Shared store, gateway or platform rule |
| User data cached in module scope | Keep it in the request |
| Public endpoints with no platform limit where the host offers one | Add the platform rule |
