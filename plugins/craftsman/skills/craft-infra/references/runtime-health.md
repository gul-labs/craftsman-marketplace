# Runtime Health

How a running service says it is alive and ready, how it stops without dropping requests, what the
runtime model does to database pools, and how scheduled and queued work is deployed. Pool sizing
math and driver settings belong to `craft-db` → `connection-pooling.md`; job idempotency belongs to
`craft-backend` → `side-effects.md`; alerting belongs to `craft-observability`.

## Contents

- [Which runtimes need probes](#which-runtimes-need-probes)
- [Health and readiness](#health-and-readiness)
- [Graceful shutdown](#graceful-shutdown)
- [Connection pools and the runtime model](#connection-pools-and-the-runtime-model)
- [Scheduled jobs and queue workers](#scheduled-jobs-and-queue-workers)
- [Quick-reject checklist](#quick-reject-checklist)

## Which runtimes need probes

| Runtime | Readiness and drain |
| --- | --- |
| Long-lived process or container (Fly, Render, Railway, ECS, Kubernetes, Cloud Run, a VM) | Apply this file |
| Serverless functions, Workers, static sites | No orchestrator reads a readiness probe: N-A. Instead, one public URL should prove the app and its database work: the deploy-time check reads it here, and the outside uptime check is `craft-observability`'s |

## Health and readiness

| | Health (liveness) | Readiness |
| --- | --- | --- |
| Question | Is the process broken beyond repair? | Should this instance get new requests now? |
| On failure | The orchestrator restarts it | Traffic stops, the process stays up |
| Checks | The process responds; no external dependencies | Cheap checks of required dependencies (`SELECT 1`, `PING`), startup finished, not draining |

One endpoint doing both restarts healthy instances whenever a dependency blips, which makes an
outage worse.

- Where a load balancer routes on readiness, a saturated instance (request queue or concurrency
  limit full) also answers `503`, so new work goes elsewhere. Set the threshold well above normal
  load: if every instance reports busy at once, nothing is served.
- `2xx` is healthy, `503` is not. Answer well inside the probe timeout (Kubernetes defaults to 1 s,
  every 10 s, 3 failures), and do not cache the response.
- Probes sit before user-session middleware. A readiness response that shows dependency detail is
  private (a monitor secret or a private network); never expose database errors or pool counts.
- **Know what the platform does with the URL.** Some route traffic on it, some only use it at
  deploy time or to restart, and an outside monitor only alerts. On Fly, `http_service.checks`
  stop routing; top-level `[checks]` do not. Say in the finding which of these the config achieves.

**For a project that adopted `craft-db`'s `postgres-standard.md`:** `/health/live` does no database
work. `/health/ready` is protected by `HEALTH_MONITOR_SECRET` and runs `SELECT 1` on the **shared**
pool with a 2 to 5 s client-side budget, returning pool counts; a fresh client can report healthy
while the real pool is exhausted. If the platform's probe cannot send the secret, point it at
liveness, add an authenticated readiness monitor, and record that traffic still reaches an instance
whose database is down. Where traffic must be gated on the database, use a provider-supported
private or authenticated check and verify that a failing one removes the instance.

Other projects keep their framework's route names; the requirement is the split above.
In an audit, liveness with no readiness route is a finding only where traffic is shared between
instances: a single instance has nowhere else to send a request.

## Graceful shutdown

Without it, every deploy gives some users a `502` or a reset connection. On `SIGTERM`:

1. Set a draining flag so readiness returns `503`. Where a load balancer routes on that probe, keep
   serving until it notices, but cap the wait so that steps 2 and 3 still fit the platform window
   below; if they do not fit, shorten the probe interval or lengthen the window. Cloud Run already
   sends new requests elsewhere, so skip the wait. On Kubernetes a short `preStop` sleep covers the
   routing delay, and it counts against the grace period.
2. Stop accepting connections and let in-flight requests finish (`server.close()` in Node, which
   also closes idle keep-alive connections on supported releases; `Shutdown(ctx)` in Go). A
   connection that is busy at that moment stays open and can go on serving its client: while
   draining, end keep-alive on each response (`res.shouldKeepAlive = false`; tested on Node 26).
3. Close the database pool, cache and queue consumers.
4. Exit, with a hard deadline shorter than the platform's kill timeout.

The server must actually receive the signal: run it as the container's main process. `next start`
already finishes in-flight requests and `after()` callbacks on `SIGTERM`, so do not add a handler
that exits early.

Platform windows (verified 2026-12):

- **Kubernetes:** 30 s by default (`terminationGracePeriodSeconds`).
- **Cloud Run:** 10 s, then `SIGKILL`.
- **Vercel Functions** (Node.js, Bun, Python, Rust): `SIGTERM` before an instance stops, up to
  500 ms (30 s for container images). A short handler that closes a pool or flushes telemetry is
  valid; do not rely on it for work that must finish.
- **AWS Lambda:** not a drain signal; clean up per invocation.
- **Cloudflare Workers:** no process signal; nothing to add.

## Connection pools and the runtime model

The runtime decides how many pools exist. Total connections are instances × pool size, and that
must stay below what the database or pooler allows.

- **Serverless and autoscaling containers multiply pools.** Use the provider's pooled endpoint
  (Supabase transaction pooler, Neon pooled string, RDS Proxy, PgBouncer), one lazy process-level
  pool per instance, and a small `max`, raised only from measured pool wait. A pool or client built
  inside the request handler is a finding.
- **Long-lived servers** keep one pool per process; the fleet budget still applies.
- **Cloudflare Workers:** connect through a Hyperdrive binding, which holds the pool; with `pg`
  (8.16.3 or later) and `nodejs_compat`, create a client per request.
- **Vercel Edge runtime:** move the route to the Node.js runtime.
- **Set the timeouts; the defaults wait.** `pg`: `connectionTimeoutMillis` defaults to none,
  `idleTimeoutMillis` to 10 s. postgres.js: `connect_timeout` 30 s, `idle_timeout` never, `max` 10.
  Other drivers and ORMs: check their own defaults.

**For a project that adopted `postgres-standard.md`:** functions start at `max: 1`, normally no
higher than 5, with the fleet budget recorded. Its driver is `pg`, so an edge or Workers runtime
that needs Postgres routes through a Node service or records a reviewed exception.

**Exhaustion** shows as acquire timeouts and `too many connections` with a flat median and a rising
tail. Raising `max` moves the problem to the database: first look for unreleased clients and for
transactions held open across HTTP calls, and count connections in `pg_stat_activity`.

## Scheduled jobs and queue workers

- **Use a scheduler outside the request process** (platform cron, Kubernetes `CronJob`, a queue's
  scheduler). An in-process timer such as `node-cron` or `setInterval` does not run on serverless or
  scale-to-zero hosts, runs once per instance when there are several, and misses ticks on restart.
- **Assume a run can be missed or repeated** (Vercel says both happen, and does not retry a failed
  run; verified 2026-12). Make each run safe to repeat and able to catch up.
- **Prevent overlap** with a lock or the scheduler's setting (`concurrencyPolicy: Forbid`).
- **Notice silence:** each success pings a heartbeat or updates a timestamp that is alerted on. A
  missing one is `craft-observability`'s finding (`no-job-heartbeat`).
- **Check the host's limits.** Vercel Hobby crons run once a day at most. GitHub `schedule:` runs
  can be delayed or dropped, and are disabled after 60 days without activity in a public repo.
- **An HTTP cron endpoint** rejects callers that lack its secret; an open one is a
  `craft-security` finding.

**Queue workers:** delivery is at least once, so handlers are idempotent; the visibility or lease
timeout exceeds the slowest job; worker concurrency fits the database connection budget; the worker
finishes or returns its job on `SIGTERM`; scale-to-zero latency is acceptable for the job.

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| One endpoint for liveness and readiness on a long-lived service | Split them |
| Liveness queries the database | Move dependency checks to readiness |
| Readiness detail public, or behind user login | Private monitor access; liveness open |
| Process exits mid-request on deploy | Drain on `SIGTERM` with a deadline |
| Pool or client created per request | One lazy process-level pool (Workers with Hyperdrive excepted) |
| No acquire or connect timeout | Set it and the idle timeout |
| In-process scheduler on serverless or several instances | Platform scheduler |
| Lease shorter than the job | Lengthen it |
| Job not safe to run twice | Idempotency (`craft-backend` → `side-effects.md`) |
