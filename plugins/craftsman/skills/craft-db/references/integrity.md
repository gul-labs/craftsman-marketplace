# Data Integrity

**A rule the database enforces holds for every writer: a second service, a script, a race between two
requests.** An application check gives a friendlier error; it does not replace the rule. This file also
covers what happens when rules were not enough: backups, audit log, retention and consent records.

> **Scope split.** Types and nullability are `schema.md`. Generating and applying migrations is
> `migrations.md`. Ordering emails, webhooks and payments around a transaction is `craft-backend` →
> `side-effects.md`.

Missing constraint names are at most one 🟢 finding for the whole schema.

Writes inside one database that can half-finish, including an event row committed before an effect made only of
database writes, are `non-atomic-write`. The order between a database write and an outside call is
`craft-backend`'s, an event row committed before an effect that calls another service included.

## Contents

- [Integrity rules](#integrity-rules): database constraints, on-delete, naming, transactions, concurrent writes
- [Staged backfills for large tables](#staged-backfills-for-large-tables)
- [Backfill and NOT NULL recipes](#backfill-and-not-null-recipes)
- [Backups and restore](#backups-and-restore)
- [Audit log](#audit-log)
- [Retention jobs](#retention-jobs)
- [Consent records](#consent-records)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Integrity rules

### Constraints belong at the database level

- **Unique.** Two requests can both see "not taken" and both insert. A unique constraint or unique index stops the
  second; a lookup before the insert does not. Catch its error and show "already registered". An
  identifier column (slug, handle, external id) with neither is reported even when nothing looks it up
  yet, 🟢 `missing-unique-constraint`: duplicates can be stored, and a later lookup by it can then match two rows. An email column copied
  from an auth provider that already enforces uniqueness is not reported.
- **NOT NULL** for every value the domain requires.
- **CHECK** for ranges and closed sets: `quantity > 0`, `ends_at >= starts_at`. An ORM enum is not a
  database rule unless the generated SQL contains one, so read the migration.

Where the browser writes directly to tables (Supabase), these constraints and the RLS policies are the
only validation there is. A CHECK on length and range is worth more there than in a server-owned app.

### Foreign keys and on-delete strategy

Without a foreign key, orphans pile up silently. Choose what happens on delete; it is a domain decision.

| `ON DELETE` | Use when |
| --- | --- |
| `RESTRICT` or `NO ACTION` | Default. The parent cannot go while children exist, so someone has to decide |
| `CASCADE` | The child means nothing alone: `order_items` of an `order`, a user's sessions. On a large child table the delete is long and heavy, so remove the children in batches first |
| `SET NULL` | The child survives without the link: `created_by` on a shared document. The column must be nullable |

`NO ACTION` differs from `RESTRICT` only in timing, and only `NO ACTION` can be deferred to commit, when
declared `DEFERRABLE`.

**When a person's account is deleted,** give each table one of three outcomes and enforce it here:

- **Delete** what only they used (sessions, drafts, preferences): `CASCADE`.
- **Anonymize** what others still need (comments, shared documents): `SET NULL` on the author, and clear
  identifying text in the same transaction.
- **Keep** what the business must retain (orders, invoices, audit rows): `RESTRICT` on the user row, or a
  link that is set to NULL with the needed facts copied onto the record. Strip personal fields that the
  record does not need.

`ON DELETE CASCADE` from `users` into orders, invoices, payments or audit rows is 🔴: one account
deletion erases the books.

**Make cross-tenant links impossible** with a composite key:

```sql
-- Postgres 15+ for the column list after SET NULL
ALTER TABLE clients ADD CONSTRAINT uq_clients_tenant_id UNIQUE (tenant_id, id);
ALTER TABLE invoices ADD CONSTRAINT fk_invoices_client
  FOREIGN KEY (tenant_id, client_id) REFERENCES clients (tenant_id, id)
  ON DELETE SET NULL (client_id);
```

**With soft delete,** a foreign key cannot tell a live parent from a deleted one. By default,
soft-delete the children in application code, in the same transaction as the parent. It is visible in
logs and easy to test. Use a trigger only when several writers must share the rule.

### Constraint naming

Generated names such as `users_email_key` are usable. Name a constraint explicitly when code matches on
it or a later migration will change it. A common form is `{pk|uq|fk|chk}_{table}_{columns}`. Follow the
repo's own pattern.

### Transactions for multi-step writes

If a second write depends on the first, they commit together or not at all.

```ts
// Drizzle 0.45, node-postgres
await db.transaction(async (tx) => {
  const [order] = await tx.insert(orders).values(orderData).returning({ id: orders.id })
  await tx.insert(orderItems).values(items.map((i) => ({ ...i, orderId: order.id })))
})
```

- **Use only `tx` inside the callback.** A call on `db` runs outside the transaction, and with a pool of
  one connection it waits for itself until it times out.
- **No HTTP, email, storage or model calls inside.** They hold locks and a connection while they wait,
  and they cannot be rolled back. Do them after commit: `craft-backend` → `side-effects.md`.
- **`supabase-js` has no transactions.** Two `.insert()` calls in a row can half-finish. Put them in one
  Postgres function and call it with `.rpc()`: a function call is one transaction. Prefer the default
  `security invoker`, so RLS still applies.
- **For a project that adopted the profile,** every transaction goes through the helper in
  `connection-pooling.md` "The transaction helper". Elsewhere the ORM's transaction function is fine while the
  callback lets every statement error reach it: one that catches a failed statement and returns is told
  "committed" after Postgres rolled everything back (tested on Drizzle). Drizzle on a `pg` pool that sets
  `query_timeout` also needs the checkout sample in the same section.

### Concurrent writes and duplicate events

**Read, decide, then write loses updates.** For one row, put the condition in the write:

```sql
UPDATE products SET stock = stock - $1
WHERE  id = $2 AND $1 > 0 AND stock >= $1
RETURNING stock;            -- no row back: not enough stock, or a bad quantity
```

Without `$1 > 0`, a quantity of -3 adds stock. Reject it in the input check too.

The same goes for counters and balances: `SET credits = credits - 1`, not a value computed in
JavaScript. For a rule that spans rows, lock the parent first (`SELECT … FOR UPDATE`), or use
`SERIALIZABLE`. That level fails some transactions by design with `40001`, so use it only with a
retry of the whole transaction. A starting default is three attempts with a random pause. The parent
lock relies on the default `READ COMMITTED`. Postgres `REPEATABLE READ` does not protect a cross-row
rule: two transactions can each clear the check on their own snapshot and both write (write skew).

**Payment providers and queues deliver the same event more than once.** Record the id under a unique
key, in the same transaction as the effect (or store the whole event for a worker that marks each
row done together with its effect):

```sql
CREATE TABLE processed_events (
  provider     TEXT NOT NULL,
  event_id     TEXT NOT NULL,
  received_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, event_id)
);
INSERT INTO processed_events (provider, event_id) VALUES ($1, $2)
ON CONFLICT DO NOTHING RETURNING event_id;   -- no row back means already handled
```

If a duplicate would grant credits, ship twice or charge twice, a missing unique key is 🔴. A repeat
that only adds a second record (a chore done twice) is 🟡, class `side-effect-no-idempotency`. For a direct
client write or `rpc()` that moves no money, credits or stock, report the repeat only where it is likely: no
pending guard, two people acting on one record, or a client that retries by itself. An insert that could
repeat only after a lost reply is not a finding. The handler's
own logic is `craft-backend`, and in an audit with that skill the event id's missing key is part of its
finding too (owner table, findings format): name it under "Seen outside this domain".

---

## Staged backfills for large tables

Adding a column, filling it and adding the rule in one migration holds an `ACCESS EXCLUSIVE` lock for the
whole run, so the table is down for reads and writes. If it fails, Postgres rolls everything back and
you start again. MySQL commits each DDL statement, so there you really are left half-migrated.

Tables under roughly 100,000 rows usually finish in well under a second; one migration is fine there.
That number is a Craftsman starting default, so time it on a copy of your data.

| Stage | Postgres | Notes |
| --- | --- | --- |
| **1. Add** | `ALTER TABLE t ADD COLUMN new_col TEXT` | Instant. A constant default is instant too (Postgres 11 or later). A volatile default such as `gen_random_uuid()` or `clock_timestamp()` rewrites the table |
| **2. Backfill** | Batches in a script, not in a migration | Below |
| **3. Constrain** | Validate in a separate step | Below |
| **4. Drop the old column** | `ALTER TABLE t DROP COLUMN old_col` | Only when no running code uses it: `migrations.md` "Expand-contract for breaking changes" |

---

## Backfill and NOT NULL recipes

**Backfill.** Each batch is its own short transaction. Exclude rows whose computed value would still be
NULL; otherwise they match again every time and the loop never ends:

```sql
-- Postgres. Repeat until the inner SELECT finds no rows, with a short pause between batches.
UPDATE t SET new_col = lower(old_col)
WHERE  id IN (SELECT id FROM t
              WHERE new_col IS NULL AND old_col IS NOT NULL
              ORDER BY id LIMIT 5000)
  AND  new_col IS NULL;
```

The repeated `new_col IS NULL` matters: without it, a batch that waited for the app's write to the same
row overwrites the new value with the old one.

On very large tables also remember the last id (`AND id > $last_id`), so each batch does not re-read the
finished part. Rows whose source was NULL are still empty. Decide their value before the next stage, or
validation fails.

**Add NOT NULL without a long lock:**

```sql
-- Postgres 18+
ALTER TABLE t ADD CONSTRAINT t_new_col_nn NOT NULL new_col NOT VALID;
ALTER TABLE t VALIDATE CONSTRAINT t_new_col_nn;         -- separate migration, applied in a later run

-- Postgres 17 and older
ALTER TABLE t ADD CONSTRAINT chk_t_new_col CHECK (new_col IS NOT NULL) NOT VALID;
ALTER TABLE t VALIDATE CONSTRAINT chk_t_new_col;        -- separate migration, applied in a later run
ALTER TABLE t ALTER COLUMN new_col SET NOT NULL;        -- uses the valid CHECK, no table scan
ALTER TABLE t DROP CONSTRAINT chk_t_new_col;
```

`NOT VALID` skips existing rows but checks new ones. `VALIDATE` scans without blocking reads or writes.
Use the same two steps for foreign keys and other CHECKs on busy tables. A `NOT VALID` with no later
`VALIDATE` leaves old rows unchecked.

**Unsure whether an `ALTER TABLE` rewrites the table?** Run it on a copy and compare
`pg_relation_filenode('t')` before and after. A changed value means a rewrite.

---

## Backups and restore

Constraints protect data while the system works. Backups are for the bad migration, the bug that deletes
rows and the stolen credential. Most of this cannot be seen in a repo: what the repo does not state
joins the one dashboard-settings finding (`SKILL.md`, checklist), and the user looks at the provider's
dashboard.

| Record | What good looks like |
| --- | --- |
| Provider, project and **plan** | Paid plans usually include automated backups; free plans often do not. Supabase Free has none (verified 2026-12: Pro keeps 7 days of daily backups, and point-in-time recovery is an add-on). Check your provider's page |
| Automated backups on, and how far back | Long enough to notice a problem: at least 7 days |
| Point-in-time recovery | On, once losing a day of data would hurt. A daily snapshot loses up to a day |
| **Uploaded files** | Covered separately. Supabase database backups never include Storage files |
| Where copies live | At least one outside the project. Deleting a Supabase project deletes its backups |
| Date of the last **test restore** | Done once into a scratch project, with the app connected to it. An untested backup may not work |

**Severity.** 🔴 when the evidence shows real user data on a plan with no backups and no export job. 🟡
when the repo gives a reason to doubt that backups run. A state the repo cannot show, an untried restore
included, goes in the one dashboard-settings finding.

**Free plan with real users:** upgrade, or schedule a dump to storage outside the project, encrypted, with
an alert when the job fails. A silent broken job is worse than none, because everyone relies on it.

**Before a risky migration,** note the restore point first.

---

## Audit log

Add one when someone will have to answer "who changed this?": admin actions, permission changes, money,
data exports. It is not needed on every MVP.

```sql
CREATE TABLE audit_events (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  tenant_id       UUID NOT NULL,
  actor_id        UUID,                         -- NULL for system jobs
  action          TEXT NOT NULL,                -- 'invoice.void'
  target_type     TEXT NOT NULL,
  target_id       TEXT NOT NULL,
  changed_fields  TEXT[] NOT NULL DEFAULT '{}', -- names, not values
  request_id      TEXT
);
REVOKE ALL ON audit_events FROM PUBLIC, app_runtime;  -- default grants may have given more
GRANT INSERT, SELECT ON audit_events TO app_runtime;  -- no UPDATE, no DELETE
-- must return no rows; each row is a role the app is, or can switch to, that can still change the log
-- or owns the table (an owner can grant the rights back to itself, or drop the table)
-- (the schema's owner can drop the table too, and this query does not look for it)
SELECT rolname FROM pg_roles
WHERE  pg_has_role('app_runtime', oid, 'MEMBER')
  AND (oid = (SELECT relowner FROM pg_class WHERE oid = 'audit_events'::regclass)
    OR has_table_privilege(oid, 'audit_events', 'UPDATE, DELETE, TRUNCATE')
    OR has_any_column_privilege(oid, 'audit_events', 'UPDATE'));
```

- **Write it in the same transaction as the change,** so neither exists without the other.
- **Store ids and field names, not copies of personal data,** or the log becomes the place where deleted
  people live on.
- **Append-only for the app's role.** A separate role runs the retention job.

---

## Retention jobs

Data that is never deleted grows without limit, and a "deleted" row that is only hidden is still there.
Look for a scheduled job (`pg_cron`, a platform cron, a queue schedule) that removes soft-deleted rows,
expired sessions and tokens, old events and logs. How long each kind may be kept is a decision for the
owner, and its legal side is `craft-compliance`.

```sql
-- Postgres. Repeat until it deletes 0 rows. Needs an index on occurred_at.
DELETE FROM events
WHERE  id IN (SELECT id FROM events
              WHERE occurred_at < now() - interval '90 days'
              ORDER BY occurred_at LIMIT 5000);
```

- **Delete in batches.** One huge delete holds locks and bloats the table. For very large event tables,
  partition by month and drop old partitions.
- **Include children, files and copies:** uploads in object storage, search indexes, embeddings.
- **Alert when the job stops.** A job that died months ago looks the same as one that works.
- **Backups expire on their own schedule.** Deleted rows stay in them until then.

A gap is a DB finding when it has its own consequence: the job is missing although the code relies on
it, or a table will fill the disk. When the only problem is how long data is kept, name it under "Seen
outside this domain" for `craft-compliance`.

---

## Consent records

If the product stores consent on the server (cookies, marketing email, terms), a boolean on the user row cannot show
what was agreed or when: 🟡 with no date at all, 🟢 when dated columns are overwritten by a later choice.
Store events, and never overwrite them:

```sql
CREATE TABLE consent_events (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subject_id        UUID NOT NULL,
  purpose           TEXT NOT NULL,        -- 'marketing_email'
  granted           BOOLEAN NOT NULL,     -- a withdrawal is a new row with false
  document_version  TEXT NOT NULL,        -- which wording was shown
  method            TEXT NOT NULL,        -- 'signup_form'
  occurred_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- current state
SELECT DISTINCT ON (subject_id, purpose) subject_id, purpose, granted
FROM   consent_events ORDER BY subject_id, purpose, occurred_at DESC, id DESC;
```

Whether consent is needed and what the wording must say is `craft-compliance`. Checking it before a send
is `craft-backend`.

---

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Uniqueness checked only by a lookup before insert (not an email the auth provider already keeps unique) | Unique constraint; handle its error |
| Stock, credits or balance computed in code, then saved | Conditional `UPDATE` |
| Webhook handler with no unique event id | Unique key, inserted with the effect |
| `CASCADE` from users into orders, invoices or audit rows | `RESTRICT`, or anonymize and keep |
| Dependent writes with no transaction | One transaction, or one `.rpc()` function |
| Network call inside a transaction | After commit, through an outbox |
| Add, backfill and constrain a large table in one migration | Three stages |
| Backfill predicate that can match the same row forever | Exclude rows whose result stays NULL |
| `NOT VALID` with no later `VALIDATE` | Add the validate migration |
| Audit rows the app can update or delete | `REVOKE UPDATE, DELETE, TRUNCATE` from the app's role, `PUBLIC` and any role it belongs to; granting INSERT and SELECT removes nothing. A role that owns the table can grant them back to itself, so have another role own it where the log must hold up as evidence |
