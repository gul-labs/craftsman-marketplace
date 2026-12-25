# API Design

A handler receives a request, hands typed values to a function that does the work, and returns a typed
response. That keeps business rules testable without HTTP and gives authorization one place to live.

> **Scope split.** This file owns handler structure, the service and query split, collection limits,
> versioning and route rate limiting. Input is `validation.md`, identity is `auth.md`, error bodies and
> status codes are `error-contract.md`, ordering is `side-effects.md`. Queries and indexes are
> **`craft-db`**. The client's caching is **`craft-frontend`** → `data-fetching.md`.

## Contents

- [Handler shape](#handler-shape)
- [Where the logic lives](#where-the-logic-lives)
- [Service function example](#service-function-example)
- [Routes and responses](#routes-and-responses)
- [Collections need a maximum](#collections-need-a-maximum)
- [What fails first at ten times the load](#what-fails-first-at-ten-times-the-load)
- [Changing a published API](#changing-a-published-api)
- [Rate limiting](#rate-limiting)
- [Rate limiter example](#rate-limiter-example)
- [Quick-reject checklist](#quick-reject-checklist)

## Handler shape

Four steps, in this order: context, input, service call, response.

```ts
// Next.js 15+ route handler (params is a Promise). Express 5: (req, res) => res.json(). Hono: (c) => c.json()
export const PATCH = withErrors(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await getRequestContext(request);                        // auth.md
  const { id } = parseInput(InvoiceParams, await params);              // validation.md
  const input = parseInput(InvoiceUpdate, await readJson(request));
  const invoice = await updateInvoice(ctx, id, input);                 // service
  return Response.json({ data: invoice });
});
```

tRPC, Convex and FastAPI replace part of this with their own typed procedures and dependencies: check that
the same four things happen, not that the code looks like this.

## Where the logic lives

- **Service functions** hold business rules, multi-step work and side effects. They take the context as an
  argument.
- **Query functions** hold SQL or ORM calls and no rules (`craft-db`).
- **Follow the folders the project has.** Do not add a second convention.
- **Test each business rule and error branch in service tests,** state transitions and money rules first.
  HTTP tests cover the plumbing: authentication, validation, status codes and the response envelope.

**How strict to be.** Most small apps call the database client in the handler, and in Next.js or on Supabase
that is common and works. The pattern alone is not a finding. Where the same rule is
copied into several handlers, write one 🟢 finding with a count. Make it 🟡 where the copies differ, or
where an inline query carries money logic with no test. A long handler is a hint, not a defect.

## Service function example

```ts
// Service function, Postgres. No framework imports, so a test calls it directly.
export async function updateInvoice(ctx: RequestContext, id: string, input: { notes: string }) {
  return db.transaction(async (tx) => {
    // Tenant and state are conditions of the write. Reading first and writing after would let a payment
    // that lands in between be overwritten.
    const { rows: [updated] } = await tx.query(
      `UPDATE invoices SET notes = $1
       WHERE id = $2 AND tenant_id = $3 AND status <> 'paid' RETURNING id, notes, status`,
      [input.notes, id, ctx.tenantId],
    );
    if (!updated) {
      const { rows: [found] } = await tx.query(
        `SELECT status FROM invoices WHERE id = $1 AND tenant_id = $2`, [id, ctx.tenantId]);
      if (!found) throw new AppError(ErrorCode.NOT_FOUND, "Invoice not found", 404);
      throw new AppError(ErrorCode.CONFLICT, "A paid invoice cannot be edited", 409);
    }
    await tx.query(
      `INSERT INTO audit_log (tenant_id, actor_id, action, resource_id) VALUES ($1, $2, 'invoice.updated', $3)`,
      [ctx.tenantId, ctx.userId, id],
    );
    return updated;
  });
}
```

## Routes and responses

- Nouns in the path, the verb in the method. An action with no natural resource
  (`POST /invoices/:id/void`) is fine. Do not write findings about naming in a working API.
- No state change on `GET`: link previews, prefetching and crawlers call it.
- One response envelope across the API. Extend the one that exists. Without one: `{ data }` for a resource,
  `{ data, meta }` for a collection, `{ error }` for a failure.
- Return named fields, not the database row. A new column such as a password hash or an internal note
  otherwise becomes public on the day it is added. In an audit, report a whole row only when it holds a
  column the caller should not see: a secret, an internal note, another person's private details. Judge it for the
  caller the route is meant for: a row that reaches another tenant because the query is not scoped is the
  leak `craft-security` reports (yours when it is not in the run, or `craft-db`'s where the gap is inside a
  policy, grant, view or SQL function and that skill is in the run), not a second finding of this class.

## Collections need a maximum

A list endpoint without a limit works in the demo and falls over with real data, and it lets anyone copy the
whole table in one request. Every list that grows has a default and a maximum page size, set on the server.

- **Cursor paging** (`?after=…&limit=…`) stays correct while rows are added, and stays fast. Use it for feeds
  and large tables. **Offset paging** is fine for small admin lists.
- Sort by something unique: add `id` as a tiebreaker, or rows repeat and disappear between pages.
- An exact `total` is a full count. Leave it out of cursor responses unless the UI shows it.
- On Supabase the Data API caps rows for the whole project (1,000 by default). `max_rows` in
  `supabase/config.toml` configures the local stack, so the hosted value is `unverified-from-repo`.

This skill records the missing limit. `craft-db` records the slow query or missing index behind it.

## What fails first at ten times the load

Ask this when designing something meant to grow: at ten times the tenants or the data, which query, pool or
hot row fails first? Name one and its reason. In an audit, future scale alone is not a finding.

- **Query:** its cost grows with the table, not with the page (`craft-db` → `indexing.md`).
- **Pool:** connections per instance times instances passes the limit (`craft-db` →
  `connection-pooling.md`).
- **Hot row:** one row that every request updates, such as a tenant's counter or running total. Each writer
  holds its lock until commit, so the others queue. Update it last, in a short transaction. If that is not
  enough and the total may lag, insert one row per event and sum them in a job.

Where a limit must be exact, keep the single row and put the limit in the `UPDATE` itself. The lock alone does
not enforce it: two requests can both read 9, both find it under a cap of 10, and take the count to 11.

```sql
-- Postgres, READ COMMITTED: a writer that waited re-checks WHERE against the committed row
UPDATE tenant_usage
SET    used = used + $2
WHERE  tenant_id = $1 AND $2 <= cap - used
RETURNING used;
```

Validate `$2` as positive, and keep `used` and `cap` non-negative with a `CHECK`: then `cap - used` cannot
overflow, as `used + $2` can. **Zero rows means the amount was not reserved:** stop, roll back, and answer with
the limit error; if the row may not exist yet, tell that case apart. Run it in the same transaction as the
write it guards, so a rollback gives the amount back. Under `REPEATABLE READ` or stricter the waiting writer
fails with `40001` instead, and the whole transaction is retried.

## Changing a published API

An API used only by your own web client, deployed with it, needs no version prefix. One used by a mobile app
or by customers does (`/v1/…`), because old clients stay in use.

Adding optional fields or endpoints is safe. Removing or renaming a field, or changing its type or meaning,
breaks clients: add the new form, announce the old one's end with `Deprecation` (RFC 9745, for example
`@1767225600`) and `Sunset` (RFC 8594), and remove it once its use has stopped.

## Rate limiting

**Who records a missing limit** (one finding per gap):

| Gap | Owner |
| --- | --- |
| A limiter on ordinary routes: sending, search, export, payments, forms behind a login, public read endpoints | this skill |
| Login, signup, reset, one-time codes, credential stuffing, no-login forms that send email or write data | `craft-security` |
| Gateway, CDN or firewall capacity | `craft-infra` |
| Routes that call a paid AI model | `craft-ai` |

This skill also records a limiter that exists and does not work, on any route but those in the `craft-security` row above (that skill reports it as missing) or one that calls a model
(`craft-ai`'s, an IP-only limit there included).

**What a working limiter looks like:**

- **It runs before the work.** Two tiers suit most apps: a wide limit by IP before authentication, and a
  tighter one by user id after it. IP alone punishes shared offices and misses attackers who rotate.
- **Its counter is shared.** The default in-memory store counts per process. On serverless, or with several
  instances, that is close to no limit: use Redis, the platform's limiter or a database table.
- **Its key cannot be forged.** A raw `x-forwarded-for` header is written by the client. Read the address
  your platform sets, and configure the real number of proxies. A fallback such as `"unknown"` puts every
  such client in one bucket, so one of them can block the rest.
- **It answers 429** with `Retry-After` and the usual error body.
- **It leaves verified webhooks alone.** Verify the signature first, because it is cheap, and limit only
  requests that fail. Answering 429 to a payment provider delays real events.
- **It expires fairly.** A sliding window or token bucket avoids the double burst at the edge of a fixed
  window.

Use what fits the runtime: `express-rate-limit`, `@fastify/rate-limit`, `@upstash/ratelimit` on serverless,
the third-party `hono-rate-limiter`, `slowapi` for FastAPI, or the host's firewall rules.

Expensive routes (sending, exports, payments) need their own, much lower limit.

## Rate limiter example

```ts
// express-rate-limit 8, Express 5. It counts in fixed windows: across a window's edge a client gets up to twice
// `limit` (19 requests accepted within 0.3 s in a test with limit 10). Where that matters, use a sliding-window limiter.
import { rateLimit, ipKeyGenerator } from "express-rate-limit";

app.set("trust proxy", 1); // your real number of proxies; `true` lets clients choose their own address
const shared = {
  windowMs: 60_000,
  standardHeaders: "draft-8" as const,
  legacyHeaders: false,
  message: { error: { code: "RATE_LIMITED", message: "Too many requests", status: 429 } },
  // store: a shared store as soon as there is more than one process, one instance per limiter
};
app.use(rateLimit({ ...shared, limit: 300 })); // by IP; the default key handles IPv6
app.use(authenticate);                         // sets req.user
app.use(rateLimit({
  ...shared,
  limit: 100,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? ""), // plain req.ip lets IPv6 users rotate past it
}));
```

The numbers are Craftsman starting defaults for a small app: tune them to your traffic.

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| List endpoint with no maximum page size | Default and maximum on the server |
| Whole row returned to the client | Select or map named fields |
| State change on `GET` | `POST`, `PATCH` or `DELETE` |
| Write filtered by id only | Add tenant and state to the `WHERE`. Where it can change another tenant's record today, the finding is `craft-security`'s when that skill is in the run; where row-level security or a scoped caller still stops it, it is `craft-db`'s one structural finding, not a second one here (yours when `craft-db` is not in the run) |
| Service imports from `express` or `next/server` | Take plain arguments |
| Field removed or renamed in an API that others use | Add the new form, deprecate the old |
| Public form, send or export route with no limiter | Add one before the handler |
| In-memory limiter on serverless or several instances | Shared store |
| Signed-in route limited by IP only | Add a limit keyed on the verified user id |
| Limiter keyed on `x-forwarded-for`, plain `req.ip` or `"unknown"` | Platform address and `ipKeyGenerator` |
