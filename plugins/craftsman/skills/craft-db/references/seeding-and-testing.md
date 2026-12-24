# Seeding and Testing

**A seed must be safe to run twice and unable to reach a shared database. A test must leave nothing behind
for the next one.**

> **Scope split.** This file owns seeds, per-test isolation, what a test may connect to, and the suites
> T1–T8. What to test and the test server are `craft-testing` → `backend-data-testing.md`. Query and RLS
> rules are `access-patterns.md`.

Examples use Postgres, Drizzle and vitest. The rules hold for other stacks.

## Contents

- [Idempotent seed scripts](#idempotent-seed-scripts)
- [FK-aware insertion ordering](#fk-aware-insertion-ordering)
- [What NOT to put in seeds](#what-not-to-put-in-seeds)
- [Per-test transaction rollback with Drizzle + vitest](#per-test-transaction-rollback-with-drizzle--vitest)
- [Test database safety](#test-database-safety): the guard, and suites T1–T8
- [T7 sketches](#t7-sketches)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Idempotent seed scripts

Give seed rows fixed ids and skip the ones that exist. A random id never conflicts, so every run would add
new rows.

```ts
// db/seeds/index.ts — Drizzle 0.45, node-postgres
import { assertLoopbackUrl } from '../assert-loopback'
import { getDb, getPool } from '../client'
import { workspaces } from '../schema'
import { seedUsers } from './users'
import { seedInvoices } from './invoices'

async function seed() {
  assertLoopbackUrl(process.env.DATABASE_URL) // demo accounts must never reach a shared database
  await getDb().insert(workspaces).values([
    { id: 'ws_seed_acme', name: 'Acme Corp', slug: 'acme' },
  ]).onConflictDoNothing()
  await seedUsers()      // needs workspaces
  await seedInvoices()   // needs workspaces and users
}

seed()
  .catch((err) => { console.error(err); process.exitCode = 1 })
  .finally(() => getPool().end())  // process.exit() would skip this
```

`assertLoopbackUrl` is under [Test database safety](#test-database-safety). If the seed reads its URL some
other way, check that value.

**Data that production needs** (plans, currencies, roles) is not a seed. Put it in a migration, or in a
separate script that creates no accounts.

---

## FK-aware insertion ordering

Insert parents before children: lookup tables and workspaces, then users, then what they own, then join
tables.

**Two tables that point at each other:** insert the first row with its link NULL, insert the second, then
update the first. If both links are NOT NULL, declare one foreign key `DEFERRABLE` and start the
transaction with `SET CONSTRAINTS ALL DEFERRED`. That statement does nothing for constraints that are not
deferrable, and `NOT VALID` does not help, because new rows are still checked.

---

## What NOT to put in seeds

Seeds are committed and run in CI, so assume everyone can read them.

| Do not commit | Use |
| --- | --- |
| Real names, emails, phone numbers, or a copy of production rows | Invented people at `example.com` |
| Ids copied from production | `ws_seed_acme`, or for UUID columns `00000000-0000-4000-8000-000000000001`. That form has valid version and variant digits, so strict validators such as Zod 4 accept it |
| Random ids | Fixed ids |
| Real API keys | An obvious placeholder |
| A plain-text password | The hash of a test password, made once with the app's own hashing library |

```ts
// Run your app's hash function once for the test password and paste its output here.
const TEST_LOGIN_HASH = '<output of the hash function>'
```

A seeded login with a known password is a way in, which is why the seed refuses any database that is not
local.

---

## Per-test transaction rollback with Drizzle + vitest

Run each test inside a transaction and roll it back. It uses a real database, so constraints and generated
SQL are tested too, and there is nothing to clean up.

```ts
// tests/helpers/db.ts
import pg from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import * as schema from '../../db/schema'
import { assertLoopbackUrl } from '../../db/assert-loopback'

const connectionString = assertLoopbackUrl(process.env.TEST_DATABASE_URL)
export const testPool = new pg.Pool({ connectionString, max: 1 })
export const testDb = drizzle(testPool, { schema })
```

```ts
// tests/helpers/withTestTransaction.ts — vitest, Drizzle 0.45, node-postgres
import { sql } from 'drizzle-orm'
import { testDb } from './db'
type TestTx = Parameters<Parameters<typeof testDb.transaction>[0]>[0]
type TestFn = (tx: TestTx) => Promise<void>
const expectedRollback = Symbol('test transaction rollback')

export async function withTestTransaction(fn: TestFn): Promise<void> {
  try {
    await testDb.transaction(async (tx) => {
      await fn(tx)
      // A rollback never checks deferred constraints, and hides a statement error the callback swallowed.
      await tx.execute(sql`set constraints all immediate`)
      // Only this private sentinel is expected; callback and rollback errors must fail the test.
      throw expectedRollback
    })
  } catch (err) {
    if (err !== expectedRollback) throw err
  }
}
```

```ts
// tests/invoices.test.ts
it('creates the invoice for the right tenant', async () => {
  await withTestTransaction(async (tx) => {
    const created = await createInvoice(tx, { tenantId: 'ws_seed_acme', amountCents: 10_000 })
    const [row] = await tx.select().from(invoices).where(eq(invoices.id, created.id))
    expect(row.tenantId).toBe('ws_seed_acme')
  })
})
```

- **Every call in the test uses `tx`.** A query on the module-level `db` runs outside and is not rolled
  back. So service functions take the database handle as a parameter.
- **A service that opens its own transaction cannot be isolated this way.** Its helper checks out another
  connection, so its writes are committed, or it waits on the test's locks. Split it: `createInvoiceTx(tx, …)`
  holds the logic and is tested here, and a thin wrapper opens the transaction. Or give those tests their
  own database and truncate it between runs.
- **Apply the repo's real migrations first,** in vitest's `globalSetup`:

```ts
// tests/globalSetup.ts — use the repo's own package manager and script
import { execFileSync } from 'node:child_process'
import { assertLoopbackUrl } from '../db/assert-loopback'

export function setup() {
  const url = assertLoopbackUrl(process.env.TEST_DATABASE_URL)
  execFileSync('pnpm', ['db:migrate'], {
    // A minimal environment, so no inherited production URL can reach the migrator.
    env: { PATH: process.env.PATH, HOME: process.env.HOME, DATABASE_URL: url, DATABASE_URL_DIRECT: url },
    stdio: 'inherit',
  })
}
```

**Supabase:** run `supabase test db` against the local stack, and test RLS as two different users:
`access-patterns.md`.

---

## Test database safety

Small teams often have one database for everything. A test that can reach it will write to it one day: an
end-to-end run, a forgotten `.env` file, a "just this once" check.

```ts
// db/assert-loopback.ts — node-postgres
import { parse } from 'pg-connection-string'

export function assertLoopbackUrl(url: string | undefined): string {
  if (!url) throw new Error('database URL is missing')
  const host = parse(url).host // honours a ?host= override, which new URL() misses
  if (!host || !['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error('refusing a database that is not local')
  }
  return url
}
```

- **Tests never connect to a remote host.** Do not add a flag that turns the check off; it is only as safe
  as whoever sets it.
- **Pick the engine by what the test proves.** PGlite (in-process) is enough for queries, constraints and
  tenant filters. Pools, timeouts, locks, connection loss and the real migration runner need a local
  Postgres of the production major version: a container, or a throwaway `initdb` cluster.
- **End-to-end suites get their own temporary database.** A test schema inside the production database is
  still the production database.
- **(adopters of the profile)** The app's URL resolver also throws under a test runner, and unit tests
  cannot create a real pool: suites T2 and T3.

### Database test suites T1–T8

**For a project that adopted `postgres-standard.md`.** Do not report missing suites anywhere else; other
projects can borrow T5 to T7 when they write their own transaction helper or fight connection hangs.

The IDs are the same in every adopting project, so an audit can check for them by name. T1–T8 are required;
even a project with no application transactions yet tests the transaction
helper. Only a genuinely inapplicable subcase (for example, T7(d) when there
is no session-lock module) may be marked *n/a* with a one-line reason.

| ID | Suite | What it asserts | Runs on | Gate |
| --- | --- | --- | --- | --- |
| T1 | `db-pool-config` | `buildPoolConfig(dbConfig)` equals the standard: `max`, timeouts, `application_name`, the SSL object, and pipelining off. With `pg` mocked, the factory attaches both error handlers and calls the platform suspension helper when on serverless | unit | `quality:ci` |
| T2 | `db-url-guards` | The runtime factory refuses any remote host/mode outside the project's approved target (which may be direct/session for a recorded persistent runtime); the direct factory refuses the transaction pooler (including Supabase `:6543` supplied by `PGPORT`); the test runner refuses non-loopback after effective driver URL parsing, including a loopback URL with a remote `?host=` override; SSL params are stripped from URLs | unit | `quality:ci` |
| T3 | `no-db-in-unit-tests` | A TypeScript runtime-import graph rejects unit-test paths to modules importing `pg`, `postgres`, `drizzle-orm/node-postgres`, or `drizzle-orm/postgres-js`, except registered lazy singletons on a justified allowlist. A guard in every unit-test setup fails if a registered singleton instantiates a real pool. The singleton creates its pool only on first use | unit | `quality:ci` |
| T4 | `db-forbidden-patterns` | Lint rules (typed where needed). No `postgres`/`drizzle-orm/postgres-js` import; no `pipeline: true`; no `db.transaction`/`pool.connect` outside the helper modules; no named `.prepare(`; no SQL `SET <guc>` other than `SET LOCAL`/`SET CONSTRAINTS`/`SET TRANSACTION`; no `set_config(…, false)`; no `pg_advisory_lock` or `pg_try_advisory_lock` outside the session-lock module. Scope: runtime source; migrations and scripts listed as exclusions | lint | `quality:ci` |
| T5 | `db-transaction-helper` | Pool acquisition is inside the deadline, including a late-checkout cleanup test; per-transaction settings apply; callback throw preserves the original error and the mutation is absent after confirmed cleanup; a failed rollback keeps `rollbackError`; a pre-COMMIT timeout prevents commit and destroys the client on PG ≥ 17 and older versions; a fault in the callback-to-COMMIT gap is conservatively unknown; a sent COMMIT with a lost or locally timed-out reply is unknown even through Drizzle's `cause` chain; server-reported `40001`/`40P01` or deferred constraint rejection is a known abort; nested `tx.transaction()` rolls back to its savepoint without affecting the outer transaction | loopback PG plus fault injection | `quality:full` |
| T6 | `db-migrations` | The exact registered chain applies from zero with the real runner, including non-transactional steps, with no SQL rewritten for the test. The runner sets its session timeouts before `BEGIN` | loopback PG | `quality:full` |
| T7 | `db-resilience` | Run with pool `max: 1`, so "the next query" can only succeed on a replacement client. (a) `pg_terminate_backend` mid-transaction returns `true`; the transaction rejects; its mutation is absent; the old backend PID is gone from `pg_stat_activity`; no uncaught exception after an event-loop turn; the next query succeeds on a new PID. (b) A deadline-expired client is never reused (a new PID, and the old one gone). (c) A 20-query `Promise.all` burst on one checked-out client, concurrent with transactions, completes with ≤ 1 query in flight per socket. (d) If a session-lock module exists, connection loss aborts the protected operation | loopback PG | `quality:full` |
| T8 | `db-budget` | Each runtime's pool `max` × instance ceiling fits the recorded pooler client limit and adopted safety budget (50% initial target, or a measured explicit project decision) | unit | `quality:ci` |

The migration drift check (`drizzle-kit generate` produces no diff) and a
migration-index test also run on every commit; they need no database. In
Drizzle 0.x the index is `meta/_journal.json`; in v1 it is the set of
migration folders, each with its SQL and snapshot.

---

## T7 sketches

**T7(a), sketch** (pool created with `max: 1`; `probe` is a separate `pg.Client` for assertions):

```ts
// vitest, node-postgres 8, loopback Postgres
it('connection loss mid-transaction rejects, persists nothing, and the pool recovers', async () => {
  const uncaught: unknown[] = []
  const onUncaught = (e: unknown) => uncaught.push(e)
  process.on('uncaughtException', onUncaught)
  let victimPid: number | undefined
  try {
    await expect(withTransaction(async (tx) => {
      await tx.insert(markers).values({ id: 'terminated-tx' })
      const { rows } = await tx.execute(sql`select pg_backend_pid() as pid`)
      victimPid = Number(rows[0].pid)
      const killed = await probe.query('select pg_terminate_backend($1) as ok', [victimPid])
      expect(killed.rows[0].ok).toBe(true)              // the kill itself must succeed
      await tx.execute(sql`select 1`)                     // this is what must fail
    })).rejects.toThrow()

    await new Promise((r) => setImmediate(r))             // let late socket errors surface
    expect(uncaught).toEqual([])

    const gone = await probe.query('select 1 from pg_stat_activity where pid = $1', [victimPid])
    expect(gone.rowCount).toBe(0)                         // old backend is gone
    const persisted = await probe.query(`select 1 from markers where id = 'terminated-tx'`)
    expect(persisted.rowCount).toBe(0)                    // nothing committed

    const { rows } = await db.execute(sql`select pg_backend_pid() as pid`)
    expect(Number(rows[0].pid)).not.toBe(victimPid)       // max: 1 → proves a replacement client
  } finally {
    process.off('uncaughtException', onUncaught)
  }
})
```

**T7(c), counting queries in flight.** Put a tiny TCP proxy between the pool
and Postgres. It counts frontend `Parse`/`Query` messages against backend
`ReadyForQuery` per socket and records the maximum, counting from after the first
`ReadyForQuery` (the startup handshake sends one with no query). The burst runs on one
checked-out client: through `pool.query` each call holds its own client, so the count is 1
with pipelining on as well. Anything above 1 means the
driver pipelined. The same counter, pointed at an in-process fake wire server,
makes a fast unit-level variant that needs no database.

---

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Random ids in seeds, or inserts with no conflict handling | Fixed ids and `ON CONFLICT DO NOTHING` |
| Seed that can run against a remote database | `assertLoopbackUrl` first |
| Real people or production rows in seeds | Invented data |
| Test calls `db` instead of `tx` | Take the handle as a parameter |
| Test database is dev, staging, production or a schema inside one | A temporary local database |
| Pool, lock or timeout behavior tested on PGlite or mocks | Local Postgres at the production major version |
| Migration test that edits the SQL first (drops `CONCURRENTLY`) | Run the exact files with the real runner |
| **(adopters)** Missing T1–T8 suite, or a whole suite marked n/a | Add it; only a subcase that cannot apply may be n/a |
