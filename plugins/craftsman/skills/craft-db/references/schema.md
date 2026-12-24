# Schema Design

A wrong type or a missing constraint is the most expensive thing to undo once real data sits in it.
**Model the domain, choose the narrowest type that holds the value exactly, and let the database refuse
what the domain forbids.**

> **Scope split.** This file owns what the schema looks like. Shipping the change is `migrations.md`;
> constraints, foreign-key behavior and backfills are `integrity.md`; indexes are `indexing.md`; queries
> are `access-patterns.md`. Friendly input errors are `craft-backend` → `validation.md`.

Different naming is at most one 🟢 finding, and only when it causes confusion inside the repo. Do not
recommend renaming live columns for style.

## Contents

- [Discover before designing](#discover-before-designing)
- [Column rules](#column-rules): types, nullability, timestamps, enums, money, foreign keys
- [Naming conventions](#naming-conventions)
- [PII columns](#pii-columns)
- [Soft-delete column shape](#soft-delete-column-shape)
- [Primary keys and public IDs](#primary-keys-and-public-ids)
- [Multi-schema repos and search_path](#multi-schema-repos-and-search_path)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Discover before designing

Read the existing schema and match it: case style, timestamp names and types, the soft-delete column,
the primary-key type, and the tenant or owner column. A mixed schema is worse than either convention, so
follow the existing one even where this file prefers another. If the repo itself is mixed, say so and
follow the more common form.

---

## Column rules

### Column types

| Value | Use | Avoid |
| --- | --- | --- |
| Text | `TEXT` in Postgres; `VARCHAR(n)` where the domain has a real limit | A made-up length |
| Structured data | A child table; `JSONB` for data whose shape really varies (plugin settings, event payloads) | JSON or comma-separated ids in a text column |
| Whole numbers | `INTEGER`; `BIGINT` for ids and counters that may exceed 2.1 billion | Text |
| Exact decimals | `NUMERIC(p, s)` | `FLOAT`, `DOUBLE PRECISION` |
| True or false | Postgres `BOOLEAN`. MySQL `BOOLEAN` is stored as `TINYINT(1)`, and both are fine | `TEXT 'true'` |
| A moment in time | Postgres `TIMESTAMPTZ`. MySQL: `DATETIME` holding UTC, since `TIMESTAMP` ends in 2038. SQLite: ISO-8601 text or Unix integers, one form everywhere | Postgres `TIMESTAMP`, which drops the offset |
| A calendar date | `DATE` (birth date, invoice date) | A timestamp at midnight |

A nullable boolean has three states. Allow it only when the third one means something.

### Nullability

A column is NOT NULL unless "no value" is a real state in the domain. "Optional for now" is not one.

```sql
CREATE TABLE orders (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_address  TEXT NOT NULL,   -- every order ships somewhere
  cancelled_at      TIMESTAMPTZ      -- NULL means "not cancelled"
);
```

**On a table that already has rows,** `ADD COLUMN … NOT NULL` with no default fails, because those rows
would be NULL. Add the column nullable, backfill it, then add the rule: `integrity.md` "Staged backfills
for large tables". A column in the middle of that sequence is correctly nullable; do not flag it.

### Timestamp columns

```sql
created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
```

`created_at` is set by the database and never changed. `updated_at` has one owner: a trigger, or the
ORM's hook (Drizzle `$onUpdate`, Prisma `@updatedAt`, SQLAlchemy `onupdate`), not both. ORM hooks miss
raw SQL and other writers, so use a trigger when several systems write the table.

### Enums vs lookup tables

- **A database enum or a CHECK** when the set is small and a new value needs a code change anyway.
- **A lookup table with a foreign key** when users can add values, the set is large, or each value has
  its own attributes (a currency's symbol and decimals).
- **Not plain `TEXT`,** which accepts every misspelling.

```sql
-- Postgres
CREATE TYPE order_status AS ENUM ('pending', 'confirmed', 'shipped', 'cancelled');
CREATE TABLE shipments (
  id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status  order_status NOT NULL DEFAULT 'pending'
);
```

**Adding a Postgres enum value:** `ALTER TYPE … ADD VALUE` may run inside a transaction (before
Postgres 12, only outside one), but the new value cannot be used until that transaction commits.
Using it in the same migration fails with `unsafe use of new value`. Put it in its own migration, and
have that one committed before the one that uses it runs. With Drizzle a separate file is not enough: its
migrator applies all pending files in one transaction, so apply the enum file in an earlier run. A fresh
database on Postgres 16 or older needs the same two runs. Enum values cannot be removed, so a set that
shrinks fits a CHECK or a lookup table better.

### Money

Never store money as a float: most decimal fractions have no exact form, and the errors add up in totals.

- **Integer minor units:** `amount_cents BIGINT NOT NULL`. Simple, and exact in a JavaScript `Number` up to
  `Number.MAX_SAFE_INTEGER` (about 90 trillion dollars in cents). Raw driver reads return `BIGINT` as a
  string: convert it before adding. Not every currency has two decimals (JPY 0, KWD 3).
- **`NUMERIC(19, 4)`:** exact in the database. The driver returns a string; use a decimal library, not
  `Number`.

Pick one per project and store the currency code beside the amount, even with one currency today.

### Relationships and foreign keys

Every column that points at another table gets a real foreign key with a chosen `ON DELETE`: the decision
table is in `integrity.md`. Every tenant-owned table has the tenant column as NOT NULL with a foreign
key, even when it could be reached through a parent, because scoping and RLS filter on it.

On PlanetScale with foreign keys off, and in event tables that deliberately keep ids of deleted rows, a
missing key is a choice. Check for the index and the orphan check instead.

---

## Naming conventions

Match the repo. For a first schema: plural `snake_case` tables, `is_` or `has_` for booleans,
`{table_singular}_id` for foreign keys, and a qualifier on generic names (`payment_status`, not
`status`, where several statuses exist).

---

## PII columns

Know which columns identify a person: name, email, phone, address, IP address, government id, free text
that may contain them. At MVP stage a `-- PII` comment on each column is enough.

- **Not in primary keys, public ids or URLs.** They end up in logs, browser history and referrers.
  An email keying an invite, waitlist or allow-list table is not a finding unless a page address or a link
  carries it. A data API filter does not count, and a logged address is `craft-observability`'s.
- **Not in queries that feed logs.** The logging finding itself belongs to `craft-observability`.
- **Store the outcome, not the raw fact,** where the outcome is all you need: "over the age limit: yes"
  instead of a birth date.
- **Copies count.** Replicas, backups, exports and embeddings hold the same data.

Deletion and export requests: `craft-security` → `data-rights.md`. Purging: `integrity.md` "Retention
jobs".

---

## Soft-delete column shape

When a project uses soft delete, use `deleted_at TIMESTAMPTZ`, where NULL means live. It records when,
which a boolean does not, and purge jobs need the date. Keep an existing `is_deleted`; note it as 🟢 only
if a purge job needs the date.

**Unique rules must cover live rows only.** The form depends on the engine:

```sql
-- Postgres and SQLite: a partial unique index
CREATE UNIQUE INDEX uq_users_live_email ON users (tenant_id, email) WHERE deleted_at IS NULL;

-- MySQL 8.0.13+: no partial indexes, so use a functional key part (note the double parentheses)
CREATE UNIQUE INDEX uq_users_live_email ON users (tenant_id, (IF(deleted_at IS NULL, email, NULL)));
```

`UNIQUE (email, deleted_at)` enforces nothing for live rows: NULLs count as different from each other,
so two live accounts with the same email are accepted. Flag it, except where the rule is declared
`NULLS NOT DISTINCT` (Postgres 15+), which does reject them, or where the column only copies an email that
an auth provider already keeps unique.

Filtering deleted rows in queries is `access-patterns.md`. Erasing them later is `integrity.md`.

---

## Primary keys and public IDs

Match the repo. For new Postgres tables:

- **UUID v4,** `gen_random_uuid()`: safe in public URLs, reveals nothing.
- **UUID v7,** `uuidv7()` built in from Postgres 18: sorts by time, so inserts stay fast on large tables.
  It reveals when the row was created.
- **Sequential,** `BIGINT GENERATED ALWAYS AS IDENTITY`: compact. It reveals how many rows exist, so
  keep it out of public URLs when that matters. Leave existing `BIGSERIAL` columns alone.

An unguessable id is not access control. Every lookup still needs its owner check.

---

## Multi-schema repos and search_path

If a Postgres project defines several schemas (Drizzle `pgSchema`, `CREATE SCHEMA`), raw SQL uses
`<schema>.<table>`. A bare name resolves through `search_path`, so it fails, or silently hits a table of
the same name in `public`. Do not rely on a `search_path` set as a connection parameter behind a
transaction pooler; set it on the role or qualify the name.

---

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Money in `FLOAT` or `DOUBLE` | Integer minor units or `NUMERIC` |
| Postgres `TIMESTAMP` for a moment | `TIMESTAMPTZ`; when converting, state which zone the old values were in |
| Nullable column that every row must have | Backfill, then NOT NULL |
| Closed value set in plain `TEXT` | Enum, CHECK or lookup table |
| Id column with no foreign key | Add it with an explicit `ON DELETE` |
| Tenant table with no tenant column (in an audit, where another tenant can already read or change its rows, that leak is one finding, written by its owner in the `craft-audit` owner table; its fix scopes the queries or policies by tenant and names this column as part of that: write it here only when you are that owner) | Add it, NOT NULL, with a foreign key; the column alone separates nobody until queries or policies filter by it |
| `UNIQUE (…, deleted_at)` without `NULLS NOT DISTINCT` (not on an email copied from an auth provider that keeps it unique) | Unique rule over live rows only |
| Lists or JSON in a text column | Child table or `JSONB` |
| `updated_at` set by both a trigger and the ORM | Keep one owner |
| Email or phone as a primary key or in a URL | A generated id |
