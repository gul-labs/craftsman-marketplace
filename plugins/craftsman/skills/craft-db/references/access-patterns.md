# Access Patterns

How queries are scoped, shaped and paged. The rule that matters most: **something structural must stand
between a request and another customer's rows on every read and write.** Which mechanism that is
depends on who can reach the database, so settle that first.

> **Scope split.** Indexes for these queries are in `indexing.md`, column definitions in `schema.md`,
> transactions and foreign keys in `integrity.md`. Who is allowed to do what is `craft-security` →
> `authz.md`. Where the tenant id comes from in a request is `craft-backend` → `auth.md`.

## Contents

- [Who can reach the database](#who-can-reach-the-database)
- [Row-Level Security (RLS)](#row-level-security-rls)
- [Server-only projects](#server-only-projects): the tenant-scope helper, RLS behind a server, or no RLS
- [A correct RLS table and how to test it](#a-correct-rls-table-and-how-to-test-it)
- [Soft-delete filtering](#soft-delete-filtering)
- [Query shape](#query-shape): column selection, N+1, pagination
- [Keyset cursor queries](#keyset-cursor-queries)
- [Raw SQL in Drizzle](#raw-sql-in-drizzle)
- [Relational queries in Drizzle](#relational-queries-in-drizzle)
- [Writes: updates and deletes](#writes-updates-and-deletes)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Who can reach the database

| Case | How to tell | Primary control |
| --- | --- | --- |
| **The client app queries it directly** | `createClient(` in browser or mobile code, then `.from('table')` | **RLS and grants.** No query helper can exist here, so do not ask for one |
| **Only your server queries it** | Connection string or service key used only in server code | **The tenant-scope helper.** RLS is an optional second layer behind it |
| **Both** | A browser client plus server routes or edge functions | Both rules apply, each to its own path. A server client that uses the service-role key skips RLS, so its queries need the helper rule |

---

## Row-Level Security (RLS)

> **Who reports it.** The first table below, and any query that lets one person reach another's data
> (a missing tenant filter in server code is `no-tenant-scoping`, not a row-level security class), is
> emitted by `craft-security`. Under `craft-audit`, name it with file and line under "Seen outside this domain". When
> craft-db runs with no security audit, report it here, with the class of the item that found it (`no-row-level-security` for a table with RLS
> off, `rls-policy-too-open` for an open policy) and `no-tenant-scoping` for a server query with no tenant
> filter, or `authz-check-skippable` where its only permission check sits in middleware or Proxy (a reachable
> server-side query that lets one tenant reach another's rows, whether it has no tenant filter or
> trusts a tenant id from the caller, is `craft-backend`'s when that skill is in the run and
> craft-security is not: name it there. A gap inside a policy, grant, view or SQL function stays here). craft-db
> emits the defects in the second table, except one that is the way a caller reaches another tenant's rows
> today: that is `craft-security`'s finding alone when it is in the run, and craft-db names it under "Seen
> outside this domain".

### When the client queries the database directly

Verified 2026-12 against Supabase's
[RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security). Two layers decide
access: **grants** say which role may run an operation on a table at all, and **policies** say which rows.
Both are needed, and neither replaces the other.

**Auditing from the repo.** Read `supabase/migrations/*.sql` in filename order, because a later file can
undo an earlier one. Work out each table's final state. Useful searches, case-insensitive: `create
table`, `enable row level security`, `disable row level security`, `create policy`, `true)`, `security
definer`, `create view`, `grant`. Drizzle projects may declare policies in the schema with `pgPolicy`.

**Exposure and policy gaps** (`craft-security`)

| Pattern | Why it matters |
| --- | --- |
| No `enable row level security` on a table in an exposed schema (`public` by default) | Anyone holding the public key can use whatever the grants allow |
| `using (true)` for `anon` or `authenticated` on private data | Looks configured, separates nobody. Permissive policies for the same command are combined with OR, so one of them undoes the other permissive ones. A policy created `as restrictive` still applies on top, but only for the commands and roles it names (members of those roles included): where one limits rows to the tenant for the same command and every role the loose policy lets in, this is not a leak (one written `to authenticated` does nothing for `anon`; Postgres also applies `select` policies to a write that reads the row, so check the statement against the "Policies applied by command type" table in the Postgres `create policy` page before deciding either way). Fine for data meant to be public |
| `with check (true)` on insert or update | A user can create rows as someone else, or hand their row to another account, unless a restrictive policy's check on the same command limits the new row to the tenant for the same roles, or column grants keep those roles from writing the owner column |
| `auth.uid() is null or …` in a policy | Every request without a user id matches |
| A policy reads `user_metadata` or `raw_user_meta_data` | Users can edit it. Use `app_metadata` or a membership table |
| No `to` clause | The policy applies to every role, `anon` included |
| A view over private rows, readable by `anon` or `authenticated`, without `with (security_invoker = true)` and with no filter on the caller (`auth.uid()`) in its own query | It runs as its owner, and the owner is usually the tables' owner or a role that bypasses RLS, so the policies do not apply to the reader |
| A materialized view a client role can read | RLS cannot apply to it. Revoke the grant or move it out of the exposed schema |
| A `security definer` function that `anon` or `authenticated` can call | It runs as its owner, which bypasses RLS when the owner owns the tables or has `bypassrls` (the usual case), and every role may execute it by default. It needs its own caller check, or `revoke execute … from public, anon, authenticated` |
| A public storage bucket holding private files | Public buckets serve downloads without checking policies. Use a private bucket with policies on `storage.objects` |

**Schema and migration defects** (craft-db)

| Pattern | Why it matters |
| --- | --- |
| Policies, grants or tables that exist only in the dashboard | A rebuilt or staging database comes up without them |
| `auth.uid()` without `(select …)`, or a policy column with no index led by it | The policy runs or scans for every row, so lists slow down as the table grows. 🟡 on a list that grows, else 🟢; no finding when no query runs through the policy |
| A `security definer` function without a safe `search_path`. Safe is `set search_path = ''` with every table, view and type in the body written with its schema, or trusted schemas with `pg_temp` written last | A caller may redirect the names inside it. An empty path alone is not enough: Postgres still looks for a bare table name among the caller's temporary tables first. 🟢 when no exposure follows |
| RLS switched on in one transaction, policies in a later one (usual for two migration files, but Drizzle applies all pending files in one) | The app is blocked in between. Ship both together |
| RLS on, but no policy for a command the client runs | Broken rather than exposed. Inserts fail; updates and deletes report success and change nothing. Compare with the client's `.insert`, `.update`, `.upsert` and `.delete` calls. An update also needs a select policy |

An update policy with only `using` is not a hole: Postgres applies the same expression to the new row.

**New tables may need explicit grants.** Supabase stopped exposing new `public` tables to its data API
automatically: the default for new projects from 2026-05-30, for all projects from 2026-10-30. Tables
created earlier keep their old, wide grants. A missing grant shows up as error `42501`.

**State that is not in the repo.** Dashboard changes leave no file. When migrations are missing or
incomplete, mark the finding `unverified-from-repo` and give the user this query for the SQL editor:

```sql
-- Supabase / Postgres 15+: what each client role can reach
select c.oid::regclass as object, c.relkind, c.relrowsecurity as rls_on,
       (select count(*) from pg_policy p where p.polrelid = c.oid) as policies,
       (select string_agg(r || ' ' || op, ', ' order by r, op)
        from unnest(array['anon', 'authenticated']) r,
             unnest(array['select', 'insert', 'update', 'delete']) op
        where case op when 'delete' then has_table_privilege(r, c.oid, op)
              else has_any_column_privilege(r, c.oid, op) end) as client_grants  -- one column is enough
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f')
order by 1;
-- then read the rules themselves. A RESTRICTIVE row grants nothing: it only narrows what the
-- PERMISSIVE rows allow (see the `using (true)` row above)
select tablename, policyname, permissive, roles, cmd, qual, with_check from pg_policies where schemaname = 'public';
```

---

## Server-only projects

### The tenant-scope helper

For queries a server owns. "Tenant" means whatever owns a row: a workspace, an organization, or the
signed-in user in a consumer app.

> **Who reports it.** A record that another user or team can read or change today is `craft-security`'s
> finding alone when that skill is in the run: name it, with file and line, under "Seen outside this
> domain" and write no `no-tenant-scoping` finding for that route or query. With craft-security out of the run
> and `craft-backend` in it, `craft-backend` reports it and craft-db names it the same way, except a gap
> inside a policy, grant, view or SQL function (one called through `rpc()` included), which craft-db reports
> when craft-security is not in the run. Run with
> neither, report it. The
> class stays here only for a gap nobody can reach today, such as a table with no tenant column behind a
> scoped service.

One shared function, repository or ORM extension adds the tenant condition to every query on a
tenant table. Look for `db/helpers.*`, `repositories/`, a Prisma `$extends`, a SQLAlchemy base query or
a Rails default scope. It must:

1. Take the tenant id from the server's session, never from the request body.
2. Make the id a required argument, so forgetting it is a type error and not a leak.
3. Filter soft-deleted rows by default, if the project uses soft delete.

```ts
// Drizzle 0.45, Postgres
export function findInvoice(db: Db, tenantId: string, id: string) {
  return db
    .select({ id: invoices.id, status: invoices.status, amountCents: invoices.amountCents })
    .from(invoices)
    .where(and(eq(invoices.tenantId, tenantId), eq(invoices.id, id), isNull(invoices.deletedAt)))
    .limit(1)
}
```

**In an audit,** a missing helper is one structural finding, 🟡 even when every hand-written filter is correct
today, because the next query that forgets it leaks. Functions that each take the tenant id as a required
argument, as in the sample, are that helper. The finding is written only when it covers at least one query that is not already a reachable leak reported
by `craft-security` (by `craft-backend` when no security audit is in the run). A query without the filter through which a user can read or change another tenant's record today is `craft-security`'s alone when it is in the run; one that row-level security or a scoped caller still stops, or that nothing calls yet, stays in this structural finding, which lists those queries; one whose only protection is a permission check in Next.js middleware or Proxy (a matcher or a direct call can miss it) is left out of it: that is `craft-security`'s `authz-check-skippable`, or `craft-backend`'s when no security audit is in the run (a gap inside a policy, grant, view or SQL function stays this skill's); when neither skill runs, report it here under that same class, still outside this finding. A query behind a router's own middleware that loads the record and checks its tenant (Express, Hono) has a scoped caller: it stays in this finding. For a query this finding does list, `craft-backend` writes no `authz-check-skippable` finding, wherever the query sits: a query function, a service, inline in a route. In a small app, add
the helper and move the exposed queries first; the rest can follow as files are touched.

**Look where the filter usually goes missing:** background jobs, cron handlers, webhooks, admin
scripts, exports, and vector similarity searches. A nearest-neighbor query needs the tenant condition
in the same statement, before results are ranked; filtering afterwards returns too few rows or another
customer's document. With a pgvector HNSW index that is still not enough: the index picks its candidates
first and the condition is applied after, so a tenant with 1% of the rows got 0 of 10 results in a test.
Run `SET LOCAL hnsw.iterative_scan = 'relaxed_order'` in the transaction (pgvector 0.8 and later, tested),
or give each tenant a partial index or a partition.

### When only your server queries the database

RLS is a second layer that catches the query that skipped the helper.

- **Pair `ENABLE` with `FORCE ROW LEVEL SECURITY`** if the app connects as the table owner. Without
  `FORCE`, policies do not apply to the owner.
- **Superusers and `BYPASSRLS` roles skip policies even with `FORCE`.** Check `rolsuper` and
  `rolbypassrls` in `pg_roles` for the app's role.
- **Set the tenant inside the transaction,** with `select set_config('app.tenant_id', $1, true)`. A plain
  `SET` behind a transaction pooler can reach the next customer on that connection.

```sql
CREATE POLICY tenant_isolation ON invoices
  USING      (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
```

Keep the `true` and the `nullif`. Without `true`, a query with no tenant set raises an error. After a
transaction ends, a reused connection returns an empty string for the setting, and casting that to `uuid`
also fails, which shows up as random 500s. In this form an unset tenant matches no rows.

### Auditing a project that deliberately chose *not* to use RLS

This applies only when no client reaches the database directly. Many sound multi-tenant systems run
without RLS, and adding it late touches every table and connection, so do not demand it. Ask instead:

> **What is the named compensating control, and does it run in CI?**

The usual control is a structural test: walk every query module and require, for each exported function
that touches a tenant table, a tenant filter or a known scope helper. Credit it when:

1. It is mechanical and runs in CI, not a script someone remembers to run.
2. Exceptions are on an allowlist keyed by `file::exportName`, each with a written reason.
3. Its scope includes jobs and queue workers, where scoping is lost most often. If it skips them, that is
   the finding.

A decision record explaining why RLS was declined is useful context, but it protects no rows.

Report a sound scan as a guardrail that exists, and name what it cannot see: dynamic or raw SQL,
modules outside its walk, a filter that is present but wrong. It is not equal to RLS, which Postgres
enforces on every row however the query arrives. If there is no control at all, recommend the scan first,
because it needs no schema or pooler change, and then weigh RLS.

---

## A correct RLS table and how to test it

A correct table, all in one migration:

```sql
-- Supabase, Postgres 15+
alter table public.notes enable row level security;
revoke all on table public.notes from anon, authenticated;
grant select, insert, update, delete on table public.notes to authenticated;

create policy notes_select on public.notes for select to authenticated
  using ((select auth.uid()) = user_id);
create policy notes_insert on public.notes for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy notes_update on public.notes for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy notes_delete on public.notes for delete to authenticated
  using ((select auth.uid()) = user_id);

create index idx_notes_user_id on public.notes (user_id);
```

`(select auth.uid())` runs once per statement instead of once per row. The policy column needs an index
that starts with it.

**Prove it.** Test each table as two different users: the second reads nothing of the first's, and cannot
change it. Supabase runs such tests with `supabase test db`. A denied read, update or delete matches zero rows
without an error, so assert on the rows, not on the absence of an exception.

---

## Soft-delete filtering

Only for projects that use soft delete; do not ask a hard-delete schema to adopt it. In an audit that
includes `craft-security`, the flag on an account's own deletion is that skill's: reads and sends that
still show, email or text a deleted account go in its one deletion finding, and this skill keeps the
filter on every other record (a removed post, an archived project).

- **The scoping helper filters deleted rows by default.** Recovery and admin queries opt out visibly.
- **Counts use the same filter as the list,** or totals and plan limits are wrong.
- **Unique rules must ignore deleted rows,** or a removed user can never be invited again. The form
  differs by engine: `schema.md` "Soft-delete column shape".
- **Children need a decision.** `integrity.md` "Foreign keys and on-delete strategy".
- **Soft delete hides, it does not erase.** The row is still personal data. A purge job must remove it
  later: `integrity.md` "Retention jobs".

---

## Query shape

### Column selection

Select the columns the caller uses. This matters in two cases, and only these are findings: the row
is one the caller may see, goes to a client and holds secret or personal columns the caller should not get
(password hashes, tokens, a teammate's private fields), or
the table has large text, JSON or binary columns and the query returns many rows. A default Prisma or
Drizzle select on a small internal read is not worth reporting. A row the caller may not see at all is
`craft-security`'s access finding, not a column finding.

### N+1 avoidance

One query for a list, then one more per row. Look for a query inside a loop, `.map()`, a list item
component or a GraphQL field resolver. Fix it with a join, or a second query with `IN`:

```ts
// Drizzle 0.45. The joined table needs the tenant condition too.
const rows = await db
  .select({ id: invoices.id, status: invoices.status, clientName: clients.name })
  .from(invoices)
  .leftJoin(clients, and(
    eq(invoices.clientId, clients.id),
    eq(clients.tenantId, tenantId),
    isNull(clients.deletedAt),
  ))
  .where(and(eq(invoices.tenantId, tenantId), isNull(invoices.deletedAt)))
```

- **Scope both sides.** With a condition on `invoices` only, one wrong `client_id` shows another
  customer's client name. A composite foreign key makes that link impossible: `integrity.md`.
- **Do not join two one-to-many relations at once.** 100 line items and 50 payments become 5,000 rows.
  Use one batched query per relation.
- **`supabase-js`:** embed the relation, `.select('id, status, clients(name)')`, instead of a call per row.
- **GraphQL:** batch with DataLoader, one loader per request.

### Pagination

Every list that can grow has a limit. `supabase-js` returns at most 1,000 rows by default
(`api.max_rows`) with no error, so an unpaged read used for a mailing or an export silently skips
people. Page it with `.range()` and a stable order.

**Do not run a count before the list just to know whether another page exists:** it adds a round trip and
a full count. Fetch `limit + 1` rows, return `limit`, and treat the extra row as "there is more". The next
cursor comes from the last row you return, not from the extra one.

**Keep `limit + 1` within the row cap.** With a page size of 1,000 under a cap of 1,000, the extra row never
arrives and the list ends early with no error. The largest page is the effective cap minus one: 999 at
Supabase's default. Check the hosted project's own setting.

**Approximate totals are for platform-wide reporting only.** `SELECT reltuples FROM pg_class WHERE oid =
'public.orders'::regclass` reads the planner's estimate without a count. It covers every tenant's rows,
soft-deleted ones included, and row-level security does not scope it, so serve it only to staff authorized
to see the whole platform, never to a tenant's own admin. Label it approximate, and show `-1` as unknown,
not as a number. `VACUUM`, `ANALYZE` and a few DDL commands such as `CREATE INDEX` refresh it.

`OFFSET n` reads and throws away `n` rows, so deep pages get slower, and rows shift between pages while
people write. It is fine for bounded lists, admin tables and page-number interfaces. For feeds and lists
that will reach many thousands of rows, use a keyset cursor:

---

## Keyset cursor queries

```sql
-- Postgres. All sort columns in the same direction: compare as a row.
SELECT id, title, created_at::text AS cursor_at
FROM   posts
WHERE  tenant_id = $1 AND deleted_at IS NULL
  AND  (created_at, id) < ($2::timestamptz, $3)
ORDER  BY created_at DESC, id DESC
LIMIT  25;
```

```sql
-- Mixed directions: spell it out. The outer parentheses are required.
SELECT id, name, created_at::text AS cursor_at
FROM   posts
WHERE  tenant_id = $1 AND deleted_at IS NULL
  AND  name >= $2  -- already implied below, but the only part the index can seek on: without it every row is filtered
  AND  (   name > $2
        OR (name = $2 AND created_at < $3::timestamptz)
        OR (name = $2 AND created_at = $3::timestamptz AND id < $4) )
ORDER  BY name ASC, created_at DESC, id DESC
LIMIT  25;
```

- **Without the outer parentheses the `OR` escapes the tenant filter,** and page two returns other
  customers' rows. Where a caller can reach those rows today, name it for `craft-security` (who reports it
  when that skill is not in the run: the note under "The tenant-scope helper"); where row-level security
  still stops them, it belongs in the structural finding there.
- **End the sort with a unique column.** Otherwise rows with equal values are skipped or repeated.
- **Carry the timestamp as database text.** Postgres keeps microseconds and a JavaScript `Date` keeps
  milliseconds, so a cursor built from a `Date` skips or repeats rows. `timestamptz(3)` also solves it.
- **The first page** leaves out the cursor condition.
- **Treat the cursor as user input:** validate it, and take the tenant id from the session, not from it.
- **The client can read the cursor;** base64 hides nothing. If a sort value or internal id in it is
  sensitive, encrypt the cursor. A signature alone stops tampering, not reading.

The matching index is `(tenant_id, created_at DESC, id DESC)`, and for the mixed-direction query
`(tenant_id, name, created_at DESC, id DESC)`; see `indexing.md`.

---

## Raw SQL in Drizzle

Inside the `sql` template a bare name is sent to Postgres as written. The camelCase property name does
not exist there, and Postgres lowercases it: `column "dossierid" does not exist`.

```ts
// Drizzle 0.45. Interpolate the column object; it renders the real, quoted name.
db.update(dossiers)
  .set({ status: 'processing' })
  .where(sql`${dossiers.id} = ${id} AND ${dossiers.tenantId} = ${tenantId} AND ${dossiers.status} = 'idle'`)
```

Where a column object cannot be used, write the physical name (`dossier_id`). In a repo with several
Postgres schemas, qualify raw table names: `schema.md` "Multi-schema repos and search_path".

---

## Relational queries in Drizzle

- **`db.query.invoices` is undefined** (0.x): the key is the name the table has in the `schema` object, not
  the SQL table name, so `{ billingInvoices: invoices }` gives `db.query.billingInvoices`. Check that key
  first, then that the client was created with `drizzle(pool, { schema })` and that `schema` includes the table.
- **`with: { … }` fails although the foreign key exists:** `.references()` creates the database constraint;
  the relational API reads only declared relations. Declare both, and in 0.x export the `relations()` from
  `schema` too.
- **Moving to Drizzle 1.0:** check the installed version first; on 0.x the two points above apply unchanged.
  In the 1.0 release candidate, `defineRelations(schema, (r) => …)` replaces the per-table `relations()`,
  and the client takes `drizzle(pool, { relations })` instead of `{ schema }`. Its database drivers no longer
  support the old form, so convert in the same change as the upgrade:
  [Drizzle's guide](https://orm.drizzle.team/docs/relations-v1-v2) (checked 2026-12, at rc.5).

---

## Writes: updates and deletes

```sql
UPDATE invoices
SET    status = 'paid', updated_at = now()
WHERE  id = $1 AND tenant_id = $2 AND deleted_at IS NULL
RETURNING id;
```

- **Scope every write by tenant,** exactly like reads. An id alone matches any customer's row.
- **Check the row count.** Zero means not found or not theirs: answer 404. More than one on an id lookup
  is a bug to raise as a server error.
- **`supabase-js` reports success when RLS filtered the row out.** Add `.select('id')` to an
  update or delete and check that a row came back. A refused insert already returns an error.
- **A soft delete is an update** with `deleted_at IS NULL` in the condition, so a repeat does nothing.
- **Writes to more than one table** go in a transaction: `integrity.md`.

---

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Client-reachable table without RLS | Enable RLS, set grants, add policies in one migration |
| Server query on a tenant table with no tenant condition | Route it through the scope helper |
| Tenant id taken from the request body or a cursor | Take it from the session (`craft-backend` → `auth.md`) |
| Keyset `OR` with no outer parentheses | Wrap the whole cursor condition |
| Join to a tenant table without its own tenant condition | Add it to the join, or use a composite foreign key |
| Query in a loop on a list page | Join, embed or batch with `IN` |
| Write that ignores how many rows changed | Use `RETURNING` or the row count, and handle zero |
| Count without the list's filters | Use the same conditions |
