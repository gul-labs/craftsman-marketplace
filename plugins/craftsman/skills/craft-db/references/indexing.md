# Indexing

An index speeds up some reads and slows down every write. **Add one for a query that exists, confirm the
planner uses it, and never remove one that also enforces a rule.**

> **Scope split.** The queries that need indexes are in `access-patterns.md`. Building one on a live table
> is `migrations.md`. Latency alerts that users would feel are `craft-observability` → `slo-alerts.md`.

## Contents

- [Auditing without a database](#auditing-without-a-database)
- [The EXPLAIN workflow](#the-explain-workflow)
- [Composite key column order](#composite-key-column-order)
- [Covering indexes](#covering-indexes)
- [Partial indexes](#partial-indexes)
- [GIN indexes for JSONB](#gin-indexes-for-jsonb)
- [Substring search with ILIKE](#substring-search-with-ilike)
- [When not to index](#when-not-to-index)
- [Removing an index safely](#removing-an-index-safely)
- [Bloat](#bloat)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Auditing without a database

Most audits only have the repo. That is enough for these, marked `inferred`:

- A foreign key with no index that starts with its column. Postgres does not create one; MySQL does.
- A tenant or owner column used in filters or RLS policies with no index that starts with it. A key on
  `(team_id, user_id)` does not serve a filter on `user_id` well: Postgres 18+ can skip through it, but
  only where there are few teams.
- The main list query's filter and sort columns with no matching index, on a table that will grow.
- Two indexes with the same whole definition: columns and their order, sort direction, method, operator
  class, `INCLUDE` and `WHERE`. A plain index beside a unique one that matches in all of these is redundant
  too; the plain one is the one to drop.

Leave small tables out: below a few thousand rows a full scan is usually faster. Do not write that a
query is slow without a measurement.

---

## The EXPLAIN workflow

`EXPLAIN` shows the plan. **`EXPLAIN ANALYZE` runs the statement,** including an UPDATE or DELETE. For
writes use plain `EXPLAIN`, or wrap it in `BEGIN … ROLLBACK` on a copy. Ask before running it on a
shared database.

```sql
-- Postgres
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, status, created_at FROM orders
WHERE  tenant_id = '…' AND status = 'pending'
ORDER  BY created_at DESC LIMIT 20;
```

A pasted `$1` fails. Use a real value, or `EXPLAIN (GENERIC_PLAN)` without `ANALYZE` (Postgres 16+).

1. **Use realistic data.** A nearly empty table shows a sequential scan even with a perfect index.
2. **Read the plan.** Look for `Seq Scan` on a large table, a large `Rows Removed by Filter`, a `Sort`
   over many rows, and a big gap between estimated and actual rows (run `ANALYZE table`).
3. **Add the index** and run the same command again. The plan should use it and the time should drop.
4. **If the planner ignores it,** remove the new index again, unless it enforces a rule.

---

## Composite key column order

1. **Equality columns first:** `tenant_id = … AND status = …`.
2. **Range and sort on the same column:** that column next.
3. **Range and sort on different columns:** for `ORDER BY … LIMIT n`, put the sort column before the range
   column, so rows come out sorted and the scan stops early. For a query that reads the whole range, put
   the range column first. Test both.

```sql
-- WHERE tenant_id = ? AND status = 'active' AND created_at > ? ORDER BY created_at DESC
CREATE INDEX idx_orders_tenant_status_created ON orders (tenant_id, status, created_at DESC);

-- WHERE tenant_id = ? AND amount_cents > ? ORDER BY created_at DESC LIMIT 20
CREATE INDEX idx_orders_tenant_created_amount ON orders (tenant_id, created_at DESC, amount_cents);
```

**Indexes for tenant-filtered queries start with `tenant_id`.** Leave these alone, because they are not
used that way: lookups by a provider's id (`stripe_customer_id` in a webhook), foreign-key indexes, job
queues and other cross-tenant work.

---

## Covering indexes

`INCLUDE` stores extra columns in the index, so a hot query can skip the table:
`CREATE INDEX … ON orders (tenant_id, status) INCLUDE (total_cents)`. Use it for a measured hot path with
a short, stable column list. It makes the index larger and writes slower.

---

## Partial indexes

An index over the rows a query wants stays small:

```sql
-- Postgres and SQLite; MySQL has no partial indexes
CREATE INDEX idx_orders_pending ON orders (tenant_id, created_at) WHERE status = 'pending';
```

The planner uses it only when the query's condition clearly implies the index condition.
`status IN ('pending', 'processing')` does not. Good conditions: `deleted_at IS NULL`, one rare status,
`col IS NOT NULL`.

---

## GIN indexes for JSONB

- **One known key** (`config->>'theme' = 'dark'`): a B-tree on the expression,
  `CREATE INDEX … ON users ((config->>'theme'))`. If you query it often, make it a real column.
- **Containment** (`config @> '{"theme":"dark"}'`): GIN.

```sql
CREATE INDEX CONCURRENTLY idx_users_config ON users USING GIN (config jsonb_path_ops);
```

`jsonb_path_ops` is smaller and supports `@>`, `@?` and `@@`. The default class also supports the
key-exists operators `?`, `?|` and `?&`; use it when you need those. GIN is costly on write-heavy tables.

---

## Substring search with ILIKE

A B-tree cannot serve a pattern that starts with a wildcard, such as `ILIKE '%term%'`. A trigram GIN index
can. It takes two migration steps, in this order:

```sql
-- Postgres, step 1: an ordinary migration
CREATE EXTENSION IF NOT EXISTS pg_trgm;
```

```sql
-- Postgres, step 2: its own file, registered as non-transactional
CREATE INDEX CONCURRENTLY idx_clients_name_trgm ON clients USING GIN (name gin_trgm_ops);
```

In one file, a runner that wraps it in a transaction fails on `CONCURRENTLY`. How to register the second step
and recover from a failed build: `migrations.md`, "Building indexes on a live table".

A term with no extractable trigram scans the whole index. Only letters and digits count, so ask for at least
three in a row, not three characters: `'---'` has none. Keep the tenant condition in the query and its own
index beside this one; Postgres can combine the two. On a small table, accept the scan.

---

## When not to index

- A column with few distinct values, by itself. Use a partial index.
- A small table.
- A non-unique index whose columns are the first columns of another index.
- A query that does not exist yet.

---

## Removing an index safely

**A zero scan count does not mean unused.** A unique index does its work on writes and may never be
scanned: dropping it silently allows duplicate accounts. Remove an index only when all of these hold:

1. It is not unique, not a primary key, and backs no constraint.
2. It is unused on **every** server. Counters are kept per server, so an index that only a read replica
   uses shows zero on the primary.
3. The counters cover a full cycle, month-end jobs included. They survive a clean restart but are reset
   by a crash, a restore, a failover to a rebuilt server, or `pg_stat_reset()`. Check when.

```sql
-- Postgres: candidates only, run on each server
SELECT s.relname, s.indexrelname, s.idx_scan, pg_size_pretty(pg_relation_size(s.indexrelid)) AS size
FROM   pg_stat_user_indexes s JOIN pg_index i USING (indexrelid)
WHERE  s.idx_scan = 0
  AND  NOT i.indisunique AND NOT i.indisprimary AND NOT i.indisexclusion AND NOT i.indisreplident
  AND  NOT EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conindid = i.indexrelid);

SELECT stats_reset FROM pg_stat_database WHERE datname = current_database(); -- NULL: never reset by hand
```

Postgres 16+ also has `last_idx_scan`, and 19 has `stats_reset` per index. Keep the index definition in
the migration's comment, then use `DROP INDEX CONCURRENTLY`.

**Redundant pairs:** drop the narrower index only if it is neither unique nor partial. `UNIQUE (email)` is
not covered by `(email, created_at)`.

---

## Bloat

Autovacuum normally keeps up, and managed providers tune it. Act only on measured bloat (`pgstattuple`)
on a busy table, not from a repo audit.

- An index: `REINDEX INDEX CONCURRENTLY name`.
- A table: `VACUUM FULL` blocks all access while it runs. On Postgres 19, `REPACK (CONCURRENTLY) table`
  does the same and blocks reads and writes only for the final swap, typically briefly. It needs a primary
  key or an index-based replica identity, and does not take a partitioned or unlogged table. Before 19, use the `pg_repack`
  extension.
- `fillfactor` is two settings. On the table it leaves room for HOT updates, which add no index entries
  when no indexed column changes. On a B-tree index it only reduces page splits.

---

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Foreign key or RLS column with no index that starts with it | Add one |
| Range column before an equality column | Equality first |
| Tenant-filtered query whose index does not start with `tenant_id` | Lead with it; leave provider-id, foreign-key and queue indexes alone |
| "Unused" index proposed for removal without checking uniqueness and replicas | Apply the three conditions |
| Index on a boolean alone | Partial index |
| Exact duplicate index | Drop the one that backs no constraint |
| Partial index whose condition the query does not repeat | Match the query, or use a full index |
| B-tree index meant to speed up `ILIKE '%term%'` | `pg_trgm` GIN index, or none on a small table |
| Index for a query not in the code | Leave it out |
