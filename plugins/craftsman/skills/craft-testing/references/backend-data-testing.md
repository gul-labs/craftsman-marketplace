# Backend and Data Testing

For a project that owns its server. Test against a real database, the real migrations and the real
handler, assert what was persisted, and fake only third-party services. A mocked database erases the
failures you are testing for: the wrong query, the missing column, the constraint, the unapplied
migration.

Schema and query design belong to craft-db, the API contract to craft-backend, and the definition of
a vulnerability to craft-security; this file writes the tests. Hosted backends: `hosted-backends.md`.
Python: `python-testing.md`. Version facts verified 2026-12 (Vitest 5 needs Node 22.12 or later,
Testcontainers 12 needs 22.22): check the installed majors.

## Contents

- [A real database](#a-real-database)
- [Sample: disposable Postgres](#sample-disposable-postgres)
- [Isolation between tests](#isolation-between-tests)
- [Factories](#factories)
- [Routes and handlers](#routes-and-handlers)
- [Server Actions and tRPC](#server-actions-and-trpc)
- [Proving an authorization fix](#proving-an-authorization-fix)
- [Third-party calls and retries](#third-party-calls-and-retries)
- [Contract tests](#contract-tests)
- [Migrations](#migrations)

## A real database

Start one disposable Postgres per run, at the production major version. Testcontainers does this
with Docker; Vitest's `globalSetup` runs once in the main process, so all files share it.

Without Docker, start a throwaway local cluster (`initdb`, `pg_ctl`) on a free loopback port. PGlite
covers relational behavior only: not the pool, driver, timeouts, locks or the migration runner.
SQLite is not a stand-in for Postgres. Never point tests at a remote host, even one called "test".

For a project that adopted the Craftsman Postgres profile, the connection rules and suites T1 to T8
are in craft-db `seeding-and-testing.md`. T1 to T4 and T8 need no database and run in `quality:ci`;
T5 to T7, and tests that use the Postgres below, run in `quality:full`.

## Sample: disposable Postgres

```ts
// Vitest 5 + Testcontainers 12: test/db.global.ts (listed in globalSetup)
import { PostgreSqlContainer } from '@testcontainers/postgresql'
import { execFileSync } from 'node:child_process'
import type { TestProject } from 'vitest/node'
import { assertLoopbackTestUrl } from './assert-loopback' // throws unless the host is loopback

declare module 'vitest' {
  interface ProvidedContext { databaseUrl: string }
}

export default async function setup(project: TestProject) {
  const major = process.env.POSTGRES_MAJOR
  if (!major) throw new Error('set POSTGRES_MAJOR to the production major version')
  const container = await new PostgreSqlContainer(`postgres:${major}-alpine`).start()
  try {
    const url = assertLoopbackTestUrl(container.getConnectionUri())
    execFileSync('pnpm', ['db:migrate'], { // the repo's own migrate script and package manager
      // only what the migrator needs, so no inherited production URL or secret reaches it
      env: { PATH: process.env.PATH, HOME: process.env.HOME, DATABASE_URL: url, DATABASE_URL_DIRECT: url },
      stdio: 'inherit',
    })
    project.provide('databaseUrl', url)
  } catch (err) {
    await container.stop()
    throw err
  }
  return async () => { await container.stop() }
}
```

```ts
// Vitest 5: test/db.env.ts (listed in setupFiles, runs in each worker)
import { inject } from 'vitest'
// Cover every database variable the app reads: one left out keeps its inherited, possibly real, value.
process.env.DATABASE_URL = inject('databaseUrl')
process.env.DATABASE_URL_DIRECT = inject('databaseUrl')
```

The container's user is a superuser: it skips row-level security and never lacks a grant. Where the
production app connects as a narrower role (the Craftsman Postgres profile requires one) or relies on
row-level security, create that role in `globalSetup` before the migrations, with the name they grant
to: a login role that owns no tables and has no `SUPERUSER` or `BYPASSRLS`. Provide its URL as
`DATABASE_URL`, and keep the container's user for migrations, factories and cleanup.

## Isolation between tests

A database that tests share and mutate makes the suite order-dependent. Reset between tests with 1 or
2, picked per test file, and for parallel files add 3 as well.

1. **Rollback** (fastest): each test runs in a transaction that is never committed. It works only if
   the code under test uses that same connection, and not for code that commits on its own.
2. **Truncate** after each test: `TRUNCATE TABLE … RESTART IDENTITY CASCADE`. Works for any code path.
3. **A database or schema per worker** inside the one server, for parallel files. Name it from
   `VITEST_POOL_ID`, refusing any value that is not all digits because it goes into an SQL identifier,
   and apply the migrations to each one. Keep rollback or truncation inside each worker, or a test can
   succeed by reading a row an earlier test left there.

```ts
// Vitest 5 + drizzle-orm (node-postgres): rollback isolation
import { afterEach, beforeEach } from 'vitest'
import { drizzle } from 'drizzle-orm/node-postgres'
import { Client } from 'pg'

let client: Client
let db: ReturnType<typeof drizzle>

beforeEach(async () => {
  client = new Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  await client.query('BEGIN')
  db = drizzle(client)
})
afterEach(async () => {
  await client.query('ROLLBACK')
  await client.end()
})
```

Prisma: truncate between tests, with a database or schema per worker when files run in parallel. Awaiting `prisma.$transaction(callback)` in
`beforeEach` while the callback waits for `afterEach` deadlocks: the test never starts.

## Factories

Each test inserts the rows it needs, parents first, inside its isolation boundary; no global
`seed.sql` that every test leans on. Values are synthetic (`test-design.md`, "Test data").

```ts
// drizzle-orm + Faker: insert real rows, return them
export async function makeUser(db: Db, over: Partial<NewUser> = {}) {
  const [user] = await db.insert(users).values({
    id: crypto.randomUUID(),
    email: faker.internet.email({ provider: 'example.test' }),
    tenantId: crypto.randomUUID(),
    ...over,
  }).returning()
  return user!
}
```

Call `faker.seed(42)` in a `beforeEach`, or in a file listed in `setupFiles`, which runs in each
worker; `globalSetup` does not. If a factory must disable a constraint to insert, the data is wrong.

## Routes and handlers

Drive the real handler with a real request and a real session, then read the database. A status-only
assertion misses the row written under the wrong owner; a faked `req.user` skips the code that
decides who gets in.

```ts
// supertest + Vitest: Express, Fastify, Hono behind a server
test('POST /invoices persists the invoice for the caller', async () => {
  const user = await makeUser(db)

  const res = await request(app)
    .post('/invoices')
    .set('authorization', signSession(user))
    .send({ amount: 250 })

  expect(res.status).toBe(201)
  const rows = await db.select().from(invoices).where(eq(invoices.tenantId, user.tenantId))
  expect(rows).toMatchObject([{ amount: 250, status: 'draft' }])
})
```

A Next.js route handler can be imported and called with a `Request`, with two limits. It does not run
`proxy.ts` or `middleware.ts`, so a route protected only there succeeds with no session: the handler
should check for itself (name it under "Seen outside this domain" in an audit). And `cookies()` or `headers()` throw outside a request:
mock `next/headers`, use `next-test-api-route-handler`, or test against the started app.

## Server Actions and tRPC

Anyone can call a Server Action with a direct POST, so it must read the caller's identity from the
session and never trust one in its input. Fake the session, not the action or the database.

```ts
// Next.js App Router Server Action · Vitest 5 · drizzle-orm
import { expect, test, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import { createInvoice } from '@/app/actions/invoices'
import { getSession } from '@/lib/auth'
import { db } from '@/lib/db'
import { invoices } from '@/schema'
import { makeUser } from './factories'

vi.mock('@/lib/auth', () => ({ getSession: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() })) // needs a Next request scope

test('createInvoice takes the tenant from the session, not the input', async () => {
  const caller = await makeUser(db)
  const victim = await makeUser(db)
  vi.mocked(getSession).mockResolvedValue({ userId: caller.id, tenantId: caller.tenantId })

  const forged = { amount: 250, tenantId: victim.tenantId } // extra fields can be POSTed
  const { id } = await createInvoice(forged)

  const [row] = await db.select().from(invoices).where(eq(invoices.id, id))
  expect(row?.tenantId).toBe(caller.tenantId)
})

test('createInvoice refuses an anonymous caller', async () => {
  vi.mocked(getSession).mockResolvedValue(null)
  await expect(createInvoice({ amount: 250 })).rejects.toThrow('Unauthorized')
})
```

An action that uses a user or tenant id from its input without checking the caller's right to it
(session, membership or role) is a security defect, not a testing one: name it under "Seen outside
this domain" for craft-security.

A tRPC router is called through a caller, with the context you supply:

```ts
// tRPC 11 · Vitest 5
import { expect, test } from 'vitest'
import { appRouter } from '@/server/routers'
import { createCallerFactory } from '@/server/trpc' // = initTRPC.context<Context>().create().createCallerFactory
import { db } from '@/lib/db'

const createCaller = createCallerFactory(appRouter)

test('invoices.create refuses an anonymous caller', async () => {
  const caller = createCaller({ db, session: null })
  await expect(caller.invoices.create({ amount: 250 })).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
})
```

## Proving an authorization fix

Two tenants with real data; sign in as A; ask for B's record; assert the refusal and that nothing
leaked or changed.

```ts
// supertest + Vitest: cross-tenant read (IDOR) regression
test("a caller cannot read another tenant's invoice", async () => {
  const alice = await makeUser(db)
  const bob = await makeUser(db)
  const invoice = await makeInvoice(db, { tenantId: bob.tenantId, amount: 999 })

  const res = await request(app).get(`/invoices/${invoice.id}`).set('authorization', signSession(alice))

  expect(res.status).toBe(404) // 404, not 403: do not confirm the row exists
  expect(res.body).not.toMatchObject({ amount: 999 })
})
```

Remove the tenant check and watch it fail before trusting it. Add one per authorization fix.

## Third-party calls and retries

Fake the provider at the network with MSW (`frontend-testing.md`, "Fake the network with MSW"), so
your client, retries and parsing run for real. A lost response does not mean the charge failed; only
the same idempotency key on every attempt prevents a second charge, so assert the key.

```ts
// MSW 3 · Vitest 5 · drizzle-orm (MSW 2: onUnhandledRequest)
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

const msw = setupServer()
beforeAll(() => msw.listen({ onUnhandledFrame: 'error' }))
afterEach(() => msw.resetHandlers())
afterAll(() => msw.close())

const STRIPE = 'https://api.stripe.com/v1/payment_intents'

test('a retry after a lost response reuses the idempotency key', async () => {
  const keys: (string | null)[] = []
  msw.use(http.post(STRIPE, ({ request }) => {
    keys.push(request.headers.get('idempotency-key'))
    if (keys.length === 1) return HttpResponse.error() // the charge may still have gone through
    return HttpResponse.json({ id: 'pi_123', status: 'succeeded' })
  }))
  const order = await makeOrder(db, { status: 'pending' })

  await chargeOrder(db, order.id)

  expect(keys).toHaveLength(2)
  expect(keys[0]).toBeTruthy()
  expect(keys[1]).toBe(keys[0]) // same key: the provider will not charge twice
  const [row] = await db.select().from(orders).where(eq(orders.id, order.id))
  expect(row).toMatchObject({ status: 'paid', paymentIntentId: 'pi_123' })
})
```

A key minted once per job run still passes that test and still charges twice when the job re-runs.
Add a second one: lose the response to every attempt of the first run, so it fails before the success
write, then run `chargeOrder` again with the provider answering. Assert that every call in both runs
carried the same key and that the order ends `paid`. Do not fake the crash by setting a paid order back
to `pending`: the payment id it leaves behind can hide the bug.

The same shape covers a replayed webhook (one row written) and a failed call (nothing marked
complete). The outbox and idempotency design is craft-backend `side-effects.md`.

## Contract tests

When two sides deploy separately, give both one schema (Zod or similar) for the payload: the provider
test parses its real response with it, the consumer builds fixtures from it. Consumer-driven
contracts (Pact) earn their cost only across teams or repositories. One codebase deployed as a unit
needs an integration test through the boundary, not a contract suite.

An outside API you cannot change will not adopt your schema (use its published one if it has one),
and local fixtures stay green after the vendor changes its response. Once the critical paths hold, parse real responses from its sandbox or
test mode with the schema your code relies on, in a scheduled job outside the merge gate.

## Migrations

Build the test schema by running the real migration files through the runner production uses,
including steps outside a transaction (`CREATE INDEX CONCURRENTLY`). A hand-written `schema.sql` or
`db push` is a second source of truth that drifts, and hides a migration that will not apply. For a
migration that transforms data, seed the old shape, run it and assert the new one.
