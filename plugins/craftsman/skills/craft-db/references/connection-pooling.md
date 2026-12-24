# Connection Pooling

"The app hangs under load" and "too many connections" usually come from here: a pool per request, a pool
size nobody chose, or a transaction left open. **Use one shared pool per process, size it for the
runtime, and put a limit on every wait.**

> **Scope split.** This file owns pool size, pooler and driver behavior, TLS, timeouts, roles and the
> transaction helper. How a platform multiplies instances is `craft-infra` → `runtime-health.md`; storing
> and injecting the URLs is `craft-infra` → `config.md`. Moving off postgres.js is
> `driver-migration.md`. Suites T1–T8 are in `seeding-and-testing.md`.

> **Who these rules bind.** `postgres-standard.md` binds only projects that adopted it. Text marked
> **(adopters)** applies to them alone. Everyone else follows the general rule beside it. For a project
> that did not adopt the profile, report something from this file only when you can name how it fails in
> that repo, and at most three findings in all.

An app that reaches its database only through a data API such as `supabase-js` holds no connections. Skip
this file for it.

## Contents

- [Pool sizing](#pool-sizing): five questions, sizing math
- [Poolers and drivers](#poolers-and-drivers): serverless drivers, choosing the Node driver
- [Connection targets: runtime vs direct](#connection-targets-runtime-vs-direct)
- [Adopter targets](#adopter-targets)
- [Drizzle + node-postgres pool config](#drizzle--node-postgres-pool-config)
- [Pool construction](#pool-construction)
- [Timeouts and roles](#timeouts-and-roles)
- [The transaction helper](#the-transaction-helper)
- [Transaction helper code](#transaction-helper-code)
- [Session state, advisory locks, LISTEN](#session-state-advisory-locks-listen)
- [Connection leak detection](#connection-leak-detection)
- [Health, errors, and retries](#health-errors-and-retries)
- [Transaction-mode pooler gotchas](#transaction-mode-pooler-gotchas)
- [Quick-reject checklist](#quick-reject-checklist)
- [Quick-reject checklist for adopters](#quick-reject-checklist-for-adopters)

---

## Pool sizing

### Five questions for any project

1. Is there one shared pool or client per process, not one per request?
2. Is the database's TLS certificate verified?
3. Does the pool size suit the runtime, counting every instance?
4. Do network calls (HTTP, email, models) stay outside transactions?
5. Do migrations avoid the transaction pooler?

### Pool sizing math

Start small and measure. The model behind the number:

```
pool size ≈ concurrent requests in one instance × share of request time spent holding a connection
```

20 concurrent requests that each hold a connection 25% of the time need about 5.

| Runtime | Starting `max` | Raise when |
| --- | --- | --- |
| One request per instance (AWS Lambda) | 1 | The handler really runs queries in parallel |
| Many requests per instance (Vercel Fluid, Cloud Run) | 2–5 from the formula. At 1, requests in the instance queue behind each other. **(adopters)** Start at 1 and raise to at most 5 with recorded evidence | `waitingCount` stays above 0 and the pooler has room |
| Long-lived server | 5–10 | Wait time shows up in traces |
| Background worker | Its limit on concurrent database work | Callers wait longer than the acquisition timeout |

These are Craftsman starting defaults; tune them to your traffic.

**Count every instance.** Each opens its own pool: `max: 10` across 30 warm instances is 300 clients. The
sum of `max × most instances` over all runtimes must stay below the pooler's client limit. Use an
enforced ceiling (platform concurrency limit, replica count); if nothing enforces one, assume a
conservative number. **(adopters)** Record the calculation and keep it at or below 50% of the limit.

**Without a transaction pooler,** the limit is Postgres `max_connections` (often 100, less on small plans)
minus reserved slots: 3 by default, more on managed providers.

**Workers** may run more jobs than `max` only if a job holds a connection just for its database work.

---

## Poolers and drivers

### Poolers and serverless drivers

In **transaction mode** a pooler lends a server connection to a client for one transaction, then gives it
to someone else. That lets many app instances share a few Postgres connections, and it is the right
default for serverless traffic. State that belongs to a session does not survive it: see
[the gotchas](#transaction-mode-pooler-gotchas). **Session mode** keeps one server connection per client
and supports every Postgres feature.

- **Cloudflare Workers:** use `pg` (above 8.16.3, with `nodejs_compat`) through a Hyperdrive binding.
  Hyperdrive holds the pool, so create the client per request there.
- **HTTP and WebSocket drivers** (`@neondatabase/serverless`) suit runtimes where TCP is unavailable or
  costly. The HTTP mode has no interactive transactions.
- **(adopters)** Either of these needs a reviewed exception, or routes database work through a Node
  service: `postgres-standard.md` §1.1.

### Choosing the Node driver behind a transaction-mode pooler

**Default for a new Node project: `pg` with `drizzle-orm/node-postgres`,** with its `pipeline` option left
off. It sends one query at a time per socket, and survives a connection killed mid-transaction as long
as both error handlers are attached. For adopters it is required.

**postgres.js 3.4.x** has these problems, reproduced on that version:

- **Pipelining.** It writes several queries to one socket when the pool is busy. Behind Supavisor in
  transaction mode this was seen to hang bursts of requests while single requests worked. `max_pipeline: 1`
  does not turn it off on 3.4.x: a second query is still sent before the first is answered (run on 3.4.7),
  and Supabase says its transaction mode does not support pipelining. Move to `pg`, or upgrade.
- **`max_pipeline: 0` breaks every transaction.** Do not use it as the fix.
- **A connection lost inside `sql.begin` disables its pool slot.** With `max: 1`, the pool serves nothing
  until the process restarts. No timeout setting prevents it.

**postgres.js 4.x** rewrote this layer (4.0.0 is from October 2026). Do not report the 3.4.x defects
against it without a reproduction.

**Version unknown** (no lockfile, and a range that allows 3.4): judge as 3.4.x and mark `inferred`.

**Severity on 3.4.x:** 🔴 with observed hangs, stuck slots or mixed-up results; 🟡 when the app runs
concurrent traffic through it. Fix by upgrading and testing with T7, or by moving to `pg` with
`driver-migration.md`. **(adopters)** Move to `pg`.

---

## Connection targets: runtime vs direct

**Any project:** app traffic and migrations need different endpoints when a transaction pooler is in use.
Prisma up to v6 calls the second one `directUrl`. Prisma 7 removed it (8 was not checked): the CLI migrates with
`datasource.url` in `prisma.config.ts`, so the direct URL goes there and the app gives the pooled one to
its driver adapter (verified 2026-12). Other tools use a second variable.

**TLS, any project.** Give the driver an explicit `ssl` object with `rejectUnauthorized: true`, plus the
provider's CA when the system store does not trust it. Remove `sslmode` and other `ssl*` parameters from
the URL, because they can replace the object. `rejectUnauthorized: false` in production is a finding: the
app would talk to an impostor. Loopback uses `ssl: false`. postgres.js leaves TLS off unless `ssl`, or
`sslmode` in the URL, asks for it (from 4.1 `PGSSLMODE` does too, where neither is given), and `require`,
`prefer` and `allow` encrypt without checking the certificate (3.4 and current README, verified 2026-12).

---

## Adopter targets

**(adopters)** `postgres-standard.md` §2 is the rule:

| Variable | Points at | Used by |
| --- | --- | --- |
| `DATABASE_URL` | The approved runtime endpoint: transaction pooler for serverless traffic (Supabase `:6543`), direct or session for a recorded persistent runtime, loopback in dev | Web requests, workers, crons |
| `DATABASE_URL_DIRECT` | Session-mode pooler or the direct host | Migrations, operator scripts, singleton session work |
| `<ROLE>_DATABASE_URL` | The approved runtime endpoint with a narrower login role | An extra pool with other role defaults |

**(adopters) Guards fail closed; never rewrite a port.** The runtime factory refuses any URL that is not
loopback or the approved host and mode. The direct factory refuses the transaction pooler, including a
Supabase `:6543` that arrives through `PGPORT`. Suite T2 covers both. Supabase's dedicated pooler also
uses port 6543, on the database's own host, so compare host and port.

---

## Drizzle + node-postgres pool config

Keep the configuration a pure function, so it can be tested without opening a connection.

```ts
// db/pool-config.ts — node-postgres 8, pure
export function buildPoolConfig(dbConfig: DbEnv): pg.PoolConfig {
  return {
    connectionString: stripSslParams(dbConfig.url),
    ssl: dbConfig.local ? false : { rejectUnauthorized: true, ...(dbConfig.caPem && { ca: dbConfig.caPem }) },
    max: dbConfig.max,                                   // see sizing
    idleTimeoutMillis: 10_000,
    maxLifetimeSeconds: 300,                        // recycle long-lived sockets
    connectionTimeoutMillis: dbConfig.runtime === 'worker' ? 30_000 : 5_000,
    query_timeout: dbConfig.roleStatementTimeoutMs + 5_000, // client backstop only
    keepAlive: true,
    keepAliveInitialDelayMillis: 5_000,             // below the pooler's idle cutoff
    allowExitOnIdle: true,
    application_name: `${dbConfig.project}-${dbConfig.runtime}`, // shows up in pg_stat_activity
    // pipeline: never set — keeps one query in flight per socket
  }
}
```

```ts
// db/client.ts — the singleton
import pg from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import { attachDatabasePool } from '@vercel/functions' // Vercel only

function createPool() {
  const pool = new pg.Pool(buildPoolConfig(readDbEnv()))
  pool.on('error', report)                          // errors on idle clients
  pool.on('connect', (c) => c.on('error', report))  // errors on checked-out clients
  if (process.env.VERCEL) attachDatabasePool(pool)  // closes idle sockets before suspension
  return pool
}

const g = globalThis as { __dbPool?: pg.Pool }
export function getPool() {
  return (g.__dbPool ??= createPool())                 // lazy, one pool per process, HMR-safe
}
export function getDb() {
  return drizzle(getPool(), { schema })
}
```

---

## Pool construction

- **Both error handlers are required.** `pool.on('error')` covers only idle clients. When a checked-out
  connection drops and nobody listens, Node raises an uncaught error and a long-lived process crashes.
- **Shutdown.** Workers call `await getPool().end()` after finishing their jobs on SIGTERM. Scripts call
  `end()` in `finally`. Serverless functions do not end the pool.
- **Named prepared statements** (`.prepare('name')`, `{ name }`) depend on the pooler:
  [the gotchas](#transaction-mode-pooler-gotchas). **(adopters)** Do not use them on pooled connections.
  Drizzle's ordinary queries are unnamed and safe everywhere.

---

## Timeouts and roles

A query with no limit can hold a connection forever. Behind a transaction pooler, a limit set in the URL
or with a plain `SET` may be dropped, or may reach another client. Check any setting with
`SHOW statement_timeout` through the pooler itself. What works:

1. **Role defaults,** applied in a committed migration by a superuser, or by a role with `CREATEROLE` and
   `ADMIN` on the runtime role (it has that on roles it created; a role that only owns the database is refused), so a rebuilt or replaced
   database keeps them:
   ```sql
   -- Postgres
   ALTER ROLE app_runtime IN DATABASE app SET statement_timeout = '10s';
   ALTER ROLE app_runtime IN DATABASE app SET idle_in_transaction_session_timeout = '30s';
   ```
   Keep `statement_timeout` below the shortest request deadline, for example 10 s for a 15 s route.
   Otherwise the platform ends the request and the query keeps running.
2. **Per-transaction limits** with `SET LOCAL`.
3. **A client backstop,** `query_timeout`, a few seconds above the role limit. It stops the client
   waiting; it does not cancel the statement on the server.
4. **Migration sessions** set their own limits before `BEGIN`: `migrations.md`.

**Roles.** The app should not log in as the owner of its tables: an injected query could then drop them,
and row-level security is skipped. **(adopters)** Separate runtime and migration roles are required, and
a worker role when its limits differ.

---

## The transaction helper

**(adopters)** Every transaction goes through one helper; a raw `db.transaction(...)` elsewhere is a
finding. Other projects can use their ORM's transaction function and need this only when a transaction
must have a deadline for the whole operation or an honest answer about an uncertain COMMIT.

One exception for those other projects: Drizzle's `db.transaction` on a `pg` pool that sets `query_timeout`.
When a statement inside the transaction outlasts that client-side limit, `pg` drops the queued `ROLLBACK`
and Drizzle hands the connection back still inside the transaction. The next request's writes on it report
success and are lost when the connection closes (tested on drizzle-orm 0.45, pg 8.23). When `BEGIN` itself
times out, Drizzle never releases the client, and a pool of one stays dead until restart. Check the client
out and destroy it on failure, which covers both. It does not tell you what a `COMMIT` that timed out did:
the write may be saved, so read the record before retrying (the helper below reports that case as unknown).

```ts
// node-postgres + Drizzle 0.45, for a pool that sets query_timeout and does not use the helper below
type Tx = Parameters<Parameters<ReturnType<typeof drizzle>['transaction']>[0]>[0]
export async function inTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const client = await getPool().connect()
  let failed = true
  try {
    const result = await drizzle(client).transaction(async (tx) => {
      const value = await fn(tx)
      await tx.execute(sql`select 1`) // fails with 25P02 if fn swallowed an error Postgres raised: no silent rollback
      return value
    })
    failed = false
    return result
  } finally {
    client.release(failed) // true closes the connection, so it never serves the next request
  }
}
```

What it guarantees, and what it does not:

- **Use only `tx` inside the callback.** A `getDb()` call there needs a second connection. At `max: 1` it
  waits for the connection the transaction holds until the acquisition timeout; with a larger pool it runs
  outside the transaction. Functions called from a transaction take the handle as a parameter.
- **A failed client is destroyed.** `release(true)` closes the connection, so one that timed out or could
  not roll back never serves the next request.
- **Callers see the original error.** ORMs often throw the rollback failure instead, which hides the
  cause. Here it is attached as `rollbackError`. If the deadline wins while rollback is pending, the
  rollback result cannot be reported.
- **A swallowed Postgres error still fails the transaction.** A callback that catches a statement Postgres
  refused and returns normally would otherwise be told "committed" when Postgres rolled everything back
  (Drizzle's own `transaction` does that). The helper's last statement makes it throw `25P02` instead.
  That covers errors Postgres raised, not one raised on the client: a statement that outlasts `pg`'s
  `query_timeout` can still finish on the server, and if the callback swallowed that timeout the write
  was committed and reported as success (tested). A callback rethrows every statement error.
- **A deadline before COMMIT prevents the commit.** The server may need a moment to notice the
  disconnect, so tests check that the change is absent.
- **After COMMIT may have been sent, a failure means "unknown".** The helper may say unknown when nothing
  was committed, but never invites a retry of a committed write. Only a server-reported `40001`, `40P01`
  or constraint error proves an abort. Settle unknown outcomes by idempotency key before any retry.
- **The deadline covers the wait for a connection,** on every Postgres version. From 17 on,
  `transaction_timeout` also ends the transaction on the server. Role timeouts are still needed.
- **`Promise.race` does not stop JavaScript.** Give the `AbortSignal` to long-running work inside `fn`.
- **Savepoints come from nesting:** `tx.transaction(async (sp) => …)` on the `tx` you were given.
- **Await queries one after another inside a transaction.** It has one connection. node-postgres 8 queues
  parallel queries with a deprecation warning, and version 9 removes that.
- **No network calls and no irreversible effects inside.** Commit an intent row, do the external work
  idempotently, then commit completion: `craft-backend` → `side-effects.md`.
- **Tenant context** for RLS uses `set_config('app.tenant_id', $1, true)` inside the transaction. On RDS
  Proxy see the gotchas.

---

## Transaction helper code

The code is a sketch, not proof. Suites T5 and T7 on a loopback Postgres are the test.

```ts
// Drizzle 0.45, node-postgres 8
import { sql } from 'drizzle-orm'
import type { PoolClient } from 'pg'

type Isolation = 'read committed' | 'repeatable read' | 'serializable'
export class TransactionDeadlineError extends Error {}       // COMMIT prevented; server abort may still be pending
export class TransactionOutcomeUnknownError extends Error {} // COMMIT may have been sent

function sqlstateInCauseChain(error: unknown): string | undefined {
  const seen = new Set<unknown>()
  for (let current = error; current && typeof current === 'object' && !seen.has(current); ) {
    seen.add(current)
    const item = current as { code?: unknown; cause?: unknown }
    if (typeof item.code === 'string' && /^[0-9A-Z]{5}$/.test(item.code)) return item.code
    current = item.cause
  }
}
function isConfirmedServerAbort(error: unknown): boolean {
  const code = sqlstateInCauseChain(error)
  // Server-reported serialization/deadlock or deferred constraint rejection at COMMIT.
  return code === '40001' || code === '40P01' || !!code?.startsWith('23')
}

export async function withTransaction<T>(
  fn: (tx: Tx, signal: AbortSignal) => Promise<T>,
  { deadlineMs = 15_000, isolationLevel }: { deadlineMs?: number; isolationLevel?: Isolation } = {},
): Promise<T> {
  if (!Number.isFinite(deadlineMs) || deadlineMs <= 0) throw new RangeError('deadlineMs must be positive')
  const controller = new AbortController()
  const deadlineAt = Date.now() + deadlineMs          // includes time waiting for a pool client
  let phase = 'acquiring' as 'acquiring' | 'running' | 'commit-possible' // `as`: tsc does not see the callback's assignment
  let original: unknown                                  // the error fn threw, before any rollback failure
  let hasOriginal = false
  let failed = false
  let client: PoolClient | undefined
  let acquisition: Promise<PoolClient> | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(phase === 'commit-possible'
        ? new TransactionOutcomeUnknownError('deadline near COMMIT; reconcile before retry')
        : new TransactionDeadlineError(`exceeded ${deadlineMs}ms`))
    }, deadlineMs)
  })

  try {
    acquisition = getPool().connect()
    client = await Promise.race([acquisition, timeout])
    if (Date.now() >= deadlineAt) throw new TransactionDeadlineError('pool acquisition exhausted deadline')
    phase = 'running'
    // drizzle(client) uses this checked-out client for BEGIN/COMMIT and nested SAVEPOINTs.
    const work = drizzle(client, { schema }).transaction(async (tx) => {
      try {
        await tx.execute(sql`select set_config('statement_timeout', ${String(Math.min(deadlineMs, ROLE_STATEMENT_TIMEOUT_MS))}, true)`)
        if (SERVER_VERSION_NUM >= 170000) { // read once at startup: SHOW server_version_num
          await tx.execute(sql`select set_config('transaction_timeout', ${String(deadlineMs)}, true)`)
        }
        const result = await fn(tx, controller.signal)
        // If fn caught a failed statement and returned, Postgres answers COMMIT with ROLLBACK and no error.
        await tx.execute(sql`select 1`) // fails with 25P02 then, so that is never reported as success
        if (Date.now() >= deadlineAt) throw new TransactionDeadlineError(`exceeded ${deadlineMs}ms`) // roll back, don't commit late
        // Drizzle sends COMMIT after this callback returns. Treat this boundary
        // conservatively: a timeout here may be a false unknown, never a false rollback.
        phase = 'commit-possible'
        return result
      } catch (err) {
        original = err
        hasOriginal = true
        throw err
      }
    }, isolationLevel ? { isolationLevel } : undefined)

    return await Promise.race([work, timeout])
  } catch (err) {
    failed = true
    if (phase === 'commit-possible' && !(err instanceof TransactionOutcomeUnknownError)
        && !isConfirmedServerAbort(err)) {
      // A local query_timeout, wrapped socket error, or failed ROLLBACK after
      // COMMIT cannot establish whether the server committed the write.
      throw new TransactionOutcomeUnknownError('COMMIT result unconfirmed', { cause: err })
    }
    if (hasOriginal && err !== original && err instanceof TransactionDeadlineError) {
      // fn already failed; the timer won while ROLLBACK was still pending.
      // Destroy the client, but do not mislabel the timer error as a rollback failure.
      throw original
    }
    if (hasOriginal && err !== original) {
      // drizzle threw the ROLLBACK failure; surface the real error and keep the rollback failure as evidence.
      // ORM errors usually already carry the driver error in `cause`, so never overwrite it.
      if (original instanceof Error) {
        try {
          Object.assign(original, { rollbackError: err })
          if (original.cause === undefined) original.cause = err
        } catch { /* A frozen error cannot carry metadata; never mask the original. */ }
      }
      throw original
    }
    throw err
  } finally {
    clearTimeout(timer)
    if (client) client.release(failed ? true : undefined)
    else if (acquisition) {
      // pool.connect() cannot be aborted. If the deadline won, destroy the
      // client when the pending checkout eventually resolves; never leak it.
      void acquisition.then((lateClient) => lateClient.release(true), () => {})
    }
  }
}
```

---

## Session state, advisory locks, LISTEN

| Need | Where it runs |
| --- | --- |
| Tenant context, per-transaction settings | `set_config(…, true)` or `SET LOCAL` in a transaction |
| Only one runner at a time in request or worker code | `pg_advisory_xact_lock(key)` in a transaction, or a claim row with a unique constraint |
| `pg_advisory_lock`, `LISTEN`, session cursors, temporary tables | One singleton process with its own `max: 1`, `idleTimeoutMillis: 0` pool on a direct or session URL |

- Session locks in request handlers use up session connections, one per instance.
- A dropped session releases its lock while the work goes on. Listen for the client's `error` and `end`
  events and abort the work.
- The lock must cover the whole operation, cleanup included. Keep a fencing value in the data as well, so a
  stale holder's writes are refused.

---

## Connection leak detection

A leak is a connection taken and never returned: an error path that skips `release()`, a script that never
calls `end()`, a transaction left open.

**Signs:** `timeout exceeded when trying to connect`, `too many connections`, the pooler's "max clients
reached", or many `idle in transaction` rows in `pg_stat_activity`.

**First steps for "too many connections":**

1. Look for a pool or client created inside a handler or on each hot reload. Cache it on `globalThis`.
2. Multiply `max` by the number of instances and compare with the limit.
3. Group `pg_stat_activity` by `application_name` and `state` to see who holds connections.
4. Look for network calls inside transactions.
5. Only then raise a limit or add a transaction pooler.

node-postgres shows `pool.totalCount`, `idleCount` and `waitingCount`. A `waitingCount` that stays above 0
means the pool is too small or something holds clients too long.

---

## Health, errors, and retries

**Any project**

- Liveness makes no database call. Otherwise a slow database restarts healthy instances. Probe routing is
  `craft-infra` → `runtime-health.md`.
- Retry `40001` and `40P01` as a whole transaction, at most three times, with a random pause. Retry a
  lost connection only for idempotent work. Do not retry `57014` (canceled) or an unknown COMMIT blindly.
- Log slow queries (500 ms is a starting default) and never log credentials.

**(adopters)**

- Readiness runs `SELECT 1` on the **shared** pool with a 2–5 s client-side budget. A separate client would
  hide an exhausted pool. Protect the detailed response with a monitor secret.
- Emit `db.slow_query`, `db.query_error` and, once at startup, `db.pool_configured` with `max`,
  `application_name` and host. Instrument each client once: wrapping only `pool.query` misses statements
  inside transactions.
- Classify errors in one place: `serialization | deadlock | unique | timeout | connection | other`.
- Inside a Temporal activity add only the transaction retry; the activity's own policy does the rest.

---

## Transaction-mode pooler gotchas

A feature can *leak* (reach the next client), *pin* (hold one backend, so pooling stops), be *rejected*, or
be silently *dropped*. Verified 2026-12; check your pooler's page.

| Feature | In transaction mode | Use instead |
| --- | --- | --- |
| `LISTEN` | Does not work | A singleton listener on a direct or session URL |
| Named prepared statements from the driver | **Work:** PgBouncer 1.21+ with a non-zero `max_prepared_statements` (off by default until 1.24, 200 since), Neon, Hyperdrive, Supabase's dedicated pooler. **Fail:** Supabase's shared pooler | Unnamed statements; `prepare: false` in postgres.js; `pgbouncer=true` for Prisma on Supabase's shared pooler |
| SQL `PREPARE` | Unsafe on all of them | Unnamed statements |
| `SET` | Leaks (PgBouncer, Supavisor) or pins (RDS Proxy) | `SET LOCAL` or `set_config(…, true)` in a transaction, or role defaults |
| `set_config(…, true)` | Correct everywhere, but pins on RDS Proxy | On RDS Proxy, `SET LOCAL` in an explicit transaction. It takes no parameters, so validate the value strictly (a parsed UUID) first |
| Startup options (`options=-c …`) | Dropped (Supavisor), rejected unless allowed (PgBouncer), refused with error `0A000` where unsupported (RDS Proxy) | Role defaults |
| `pg_advisory_lock` | Does not work | `pg_advisory_xact_lock` |
| Temporary tables | Unsafe | A real table with cleanup, or session mode |
| Several queries in flight on one socket | Unsupported on Supabase's shared pooler; test elsewhere | node-postgres defaults |

On RDS Proxy, SQL `PREPARE`, `pg_advisory_lock` and temporary tables pin the session instead: the client
keeps one backend until it disconnects, so pooling stops for it.

---

## Quick-reject checklist

**Any project**

| Pattern | Fix |
| --- | --- |
| Pool or client created per request (outside Hyperdrive) | One per process, cached on `globalThis` |
| `rejectUnauthorized: false`, or `sslmode` in the URL beside an `ssl` object | One explicit, verified `ssl` object |
| Only `pool.on('error')`, in a long-lived process that holds a client (a transaction, `pool.connect()`): a connection lost meanwhile crashes it, 🟡, or 🟢 where the host restarts it | Add `pool.on('connect', (c) => c.on('error', …))` |
| HTTP, email or model call inside a transaction | Move it out; use an outbox |
| `db` used inside a transaction callback | Use `tx` |
| Migrations through the transaction pooler | Direct or session URL |
| Plain `SET` or `set_config(…, false)` on a pooled connection | `SET LOCAL` in a transaction, or role defaults |
| `pg_advisory_lock` or `LISTEN` on a pooled connection | Transaction lock, or a singleton on a direct URL |
| Named prepared statements on a pooler that does not support them | Unnamed statements |
| postgres.js 3.4.x with `max_pipeline: 0` | Transactions fail; upgrade or migrate the driver |
| Blind retry of a lost connection or an unknown COMMIT | Retry idempotent work only; reconcile first |
| Script or worker that never closes its pool | `end()` in `finally`, or after drain |

---

## Quick-reject checklist for adopters

**(adopters)**

| Pattern | Fix |
| --- | --- |
| postgres.js or a Neon HTTP driver on any path | `pg` (`driver-migration.md`), or a reviewed exception |
| `pipeline: true`, or a named `.prepare('…')` | Remove |
| Serverless `max` above 1 with no recorded evidence; no fleet budget | Start at 1; record the budget |
| Code that rewrites the pooler port | A guard that fails closed |
| No suspension helper on Vercel | `attachDatabasePool(pool)` |
| Runtime and migrations share a role and the runner sets no timeouts | Separate roles; session limits before `BEGIN` |
| Raw `db.transaction(...)` outside the helper | Route it through the helper |
| Readiness that opens its own connection | `SELECT 1` on the shared pool with a short budget |
