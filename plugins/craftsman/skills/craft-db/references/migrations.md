# Migrations

A migration file is the reviewable record of a schema change. **Generate it, read it, apply it somewhere
safe first, and split any change that the running app could not survive.**

> **Scope split.** Type and naming choices are `schema.md`. Backfill batches and lock-free constraints
> are `integrity.md`. Where migration fits in a deploy, and rollback of the app, is `craft-infra` →
> `build-release.md` and `ci-cd.md`.

## Contents

- [Migration files](#migration-files): generate and apply, push modes, naming, rollback
- [Live changes](#live-changes): safe-apply checklist, expand-contract
- [Where and how migrations connect](#where-and-how-migrations-connect)
- [Building indexes on a live table](#building-indexes-on-a-live-table)
- [Expand-contract walkthrough: renaming a column](#expand-contract-walkthrough-renaming-a-column)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Migration files

### Generate, review, apply

1. **Generate** a file with the repo's own tool, without applying it. Read the config it loads first: that
   is code it runs (Alembic's `env.py`, `drizzle.config.ts`), so ask before running it where the user says
   the code, or a change under review, is not theirs. Commit everything it writes.

   | Tool | Create only | Commit |
   | --- | --- | --- |
   | Drizzle | `drizzle-kit generate` | 0.x: the SQL and `meta/` with `_journal.json`. v1: one folder per migration, no journal |
   | Prisma 7 and older | `prisma migrate dev --create-only`, against a local database only: it first applies any older migration still pending there, so read those before you run it | The migration folder |
   | Prisma 8 | `prisma migration plan` writes the migration and `prisma db migrate` applies it; the 7 commands exit with an error. Read from its upgrade guide (2026-12), not run here | The `migration.ts` folder |
   | Supabase | `supabase migration new <name>` (by hand) or `supabase db diff -f <name>` | The SQL file |
   | Alembic | `alembic revision --autogenerate -m "<name>"` | The revision file |

   Hand-written SQL in the migrations folder is a normal workflow, not a finding. Where schema code exists
   too, a rule only in the SQL is a 🟢 `schema-drift`, unless the ORM's schema language cannot express it
   (then the SQL is its right home); one only in the code is 🟡, because the database does not enforce it.
2. **Read the whole file.** Look for a drop you did not ask for. Generators see a rename as a drop plus an
   add, which deletes the column's data. Alembic never detects renames; Drizzle and Prisma may ask or
   guess.
3. **Apply it locally** and inspect the result (`\d table`, `DESCRIBE table`).
4. **Apply it to staging** or a restored copy with realistic data. A lock that lasts a millisecond on an
   empty table can last minutes on a full one. With no staging, restore a backup into a scratch project;
   that also tests the backup.
5. **Apply it to production** after the checklist below.

### Push and schema-sync modes

`drizzle-kit push`, `prisma db push` (`prisma db update` on Prisma 8), TypeORM `synchronize: true` and similar commands change the live
database to match the code. No file means nobody read the change, and nothing records it. Unreviewed
push is only for a local, disposable database that one person uses. Any shared database, a preview or staging one
included, gets reviewed migrations: a guessed drop or rename breaks other people's work. A prototype
takes a baseline migration before its database is shared or gets its first real user.

On PlanetScale, `prisma db push` to a branch with a reviewed deploy request is the documented workflow,
and counts as reviewed.

### Files and naming

Follow the pattern in the repo. For a new one: `<YYYYMMDDHHmmss>_<what_it_does>.sql`, in UTC.

- **One logical change per file,** so it can be reviewed and undone by itself.
- **Never edit or rename a file that ran anywhere shared.** Do not count on the runner to notice: Drizzle
  and Alembic skip an edited file that already ran, without a word, so only new databases get the edit
  (tested on drizzle-orm 0.45 and Alembic 1.20). Write a corrective migration.
- **Drizzle also skips a migration older than the newest applied one,** as when two branches merge out of
  order: `migrate()` reports success and the file never runs (tested on 0.45). After such a merge, check
  that every journal entry has its row in `drizzle.__drizzle_migrations`.

### Rollback: reversible or honestly forward-only

Drizzle and Prisma create no down files, and that is fine. What a risky change needs is a **rollback
plan**: a tested down script, or an expand-contract order in which the previous app version keeps
working. A dropped column cannot be restored by a down script that recreates it empty. Say so in the file:

```sql
-- Forward-only: this drops data. To recover, restore from backup.
```

If the project writes down scripts, test each before relying on it: apply up, run the app's tests, run
down, and compare the schema with the starting one. A down script can succeed and still leave a
constraint behind.

---

## Live changes

### Safe-apply checklist

**Before**

- [ ] Every statement is read and expected.
- [ ] No step holds a long lock. Most `ALTER TABLE` forms block reads and writes while they run. The slow
      ones rewrite or scan the table: a type change, a volatile default, a direct `SET NOT NULL`, a
      constraint without `NOT VALID`. See `integrity.md` "Staged backfills for large tables".
- [ ] Indexes on live tables that hold rows use `CONCURRENTLY` (the rule and its exceptions: § Building
      indexes on a live table).
- [ ] New foreign keys have an index on the child column. Without one, each delete of a parent scans the
      child table.
- [ ] The app version now running works with the new schema.
- [ ] A restore point exists, and you know its time.

**During**

- [ ] Watch for waiting queries (`pg_stat_activity`, or `SHOW PROCESSLIST` in MySQL).
- [ ] On large tables, also watch replication lag (replica reads go stale) and table or disk growth
      (rewrites and mass updates need space). On Postgres, watch dead tuples and last autovacuum too
      (`n_dead_tup`, `last_autovacuum` in `pg_stat_user_tables`): bloat inside allocated space shows no growth.

**After**

- [ ] The schema matches the intent, the runner recorded the migration, and a smoke test succeeds.

### Expand-contract for breaking changes

A rename, a type change or a table split breaks whichever app version does not match the schema, and
during a deploy both versions run. Add the new shape beside the old one, move over, then remove the old.
Each step below is its own deploy or migration. Go on only when the previous one is complete. Where the
migrator applies all pending files in one transaction (Drizzle's does), a separate file is not a separate
step: apply each in its own run, or the first statement's lock is held through the next one's scan.

**With no real users yet,** a direct rename with a short downtime is fine. Say that it was a choice.

---

## Where and how migrations connect

**Every project that owns its Postgres connection**

- **Use a direct or session connection, not the transaction pooler.** Migrations need one real session
  for their settings, locks and non-transactional steps.
- **Set a short lock timeout and retry.** While a migration waits for its lock, every new query on that
  table waits behind it, so a long wait is an outage.

  ```sql
  -- Postgres. Run in the migration session before BEGIN.
  SET lock_timeout = '2s';        -- fail, let traffic through, try again
  SET statement_timeout = '15min'; -- a ceiling for this migration
  ```

  Two seconds is a Craftsman starting default; keep it below the app's own wait limits. If it keeps
  failing, find the long transaction that holds the table, or run at a quiet hour.
- **An automatic migration in the deploy is fine** when it runs once, before traffic moves, works with the
  old code, and stops the deploy if it fails. Running it at app start in several instances at once is not.
- **Check drift in CI.** Regenerating from the schema code must find no change. Alembic writes a
  revision even when it is empty, so run `alembic check` there.

Optional for Postgres: Squawk lints migration SQL in CI, and pgroll automates expand-contract. An MVP
needs neither.

**For a project that adopted the profile** (`postgres-standard.md` §6), in addition:

- The runner uses `DATABASE_URL_DIRECT` with the migration role and refuses the transaction-pooler
  endpoint. If it shares a role with the runtime, setting its own timeouts before `BEGIN` is required and
  tested.
- A person or a manually dispatched job runs it, staging first. It does not run in the platform build, at
  boot or in ordinary CI.
- `push` is guarded to loopback URLs in the script that wraps it.
- Non-transactional steps are registered in the runner with an applied log, and tests run the exact chain
  without stripping `CONCURRENTLY`.
- CI also checks the migration index. In Drizzle 0.x every file is in the journal and the reverse. In v1
  every folder has its SQL and snapshot.

---

## Building indexes on a live table

A plain `CREATE INDEX` blocks writes for the whole build. Use `CONCURRENTLY`, which cannot run inside a
transaction, so the file must be marked non-transactional in runners that wrap each file. Postgres does
not support `CONCURRENTLY` on a partitioned parent: create the index `ON ONLY` the parent, build each
partition's index concurrently, then attach them.

```sql
-- Postgres, outside a transaction
CREATE INDEX CONCURRENTLY idx_orders_customer ON orders (customer_id);
```

**If the build fails, an INVALID index stays behind.** Reads ignore it, writes still pay for it, and an
invalid unique index may still reject rows. Find it, drop it, fix the cause, and build again:

```sql
SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;
DROP INDEX CONCURRENTLY idx_orders_customer;
```

Do not add `IF NOT EXISTS` here. It sees the broken index, skips the build and reports success.

**A unique constraint without a long lock:**

```sql
CREATE UNIQUE INDEX CONCURRENTLY uq_users_email ON users (email);
ALTER TABLE users ADD CONSTRAINT uq_users_email UNIQUE USING INDEX uq_users_email;
```

On a table that holds rows and takes writes on user requests, a plain `CREATE INDEX` is fine only in a
maintenance window during which those writes are stopped; a low-traffic hour is not one. An audit reports a plain Postgres `CREATE INDEX` (no
`CONCURRENTLY`, and not the `ON ONLY` step on a partitioned parent, which builds nothing; this rule is for Postgres, so judge a MySQL index build by that engine's online DDL rules) in a migration when the app writes to the table, or to a partition of it, on user requests and the table, or a partition attached to it, existed and held rows before that index is built (rows the same migration loads into an existing table count; where the file has already run, the fix is a rule for later migrations, never an edit to it)
(an index on a new table the same migration creates, with no existing table attached to it as a partition, is not a finding on its own: no deployed code writes to it yet. A long build there matters only where the same transaction also holds a lock on a table in use, such as the one a new foreign key takes): 🟢 before launch, 🟡
with real users, because the build blocks those writes. With real users it is 🔴 only where the repo or the user shows the
build holds its lock for minutes on a table in use, such as a measured build time or a past incident
(the skill's 🔴 anchor). The repo rarely shows size, so size is not the test for reporting it.

---

## Expand-contract walkthrough: renaming a column

**Example: rename `users.email_address` (NOT NULL, unique) to `users.email`**

1. **Expand.** Add the new column, nullable.
   ```sql
   ALTER TABLE users ADD COLUMN email TEXT;
   ```
2. **Write both, read old.** Deploy code that writes both columns on every insert and update. Wait until
   no old instance is running; until then new rows may still lack `email`.
3. **Backfill** in batches. Repeat until it updates 0 rows:
   ```sql
   UPDATE users SET email = email_address
   WHERE  id IN (SELECT id FROM users
                 WHERE email IS DISTINCT FROM email_address
                 ORDER BY id LIMIT 5000);
   ```
   `IS DISTINCT FROM` also repairs rows that an old instance changed during step 2. It ends even when both
   values are NULL.
4. **Move the rules to the new column.** Build its unique index `CONCURRENTLY` and attach the constraint
   (previous section), then add NOT NULL without a long lock (`integrity.md`).
5. **Read new, still write both.** Deploy. The previous version still works, so rolling back is safe.
6. **Relax the old column,** once no instance from step 2 is running.
   ```sql
   ALTER TABLE users
     ALTER COLUMN email_address DROP NOT NULL,
     DROP CONSTRAINT users_email_address_key;   -- use the constraint's real name
   ```
   The old unique rule goes too: during step 7 some instances stop updating `email_address`, and a stale
   value there would reject someone who may use that address. The rule on `email` still protects you.
   Also drop any CHECK that a missing value would break. Point triggers and views that read the column at
   `email`; drop one only when nothing uses it.
   **Without this step every sign-up fails** as soon as step 7 stops writing the column.
7. **Use only the new column.** Deploy, and wait until no older instance is running. From here a rollback
   to step 5 needs `email_address` filled again for new rows.
8. **Contract.** After a quiet period, drop it.
   ```sql
   ALTER TABLE users DROP COLUMN email_address;
   ```

A type change works the same way with a new column of the new type. A table split adds the new table,
writes both, backfills, moves reads, then drops. A new required column needs only steps 1, 3 and 4, with
code that writes it deployed before step 3.

---

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| `push` or `synchronize: true` against a shared or production database | Generated file, applied by the runner |
| Rename done as drop plus add, or as a direct rename under live traffic | Expand-contract |
| New code stops writing an old NOT NULL column that still exists | Drop the old NOT NULL first |
| Postgres `CREATE INDEX` without `CONCURRENTLY` on a table user requests write to (not an empty one, or a new one the same migration creates, unless existing tables are attached to it as partitions) | Concurrent build outside a transaction (a partitioned table: build each partition's index concurrently, then attach them to an index created `ON ONLY` the parent) |
| `CREATE INDEX CONCURRENTLY IF NOT EXISTS` | Check for INVALID indexes instead |
| Large backfill inside a schema migration | Batched script |
| No `lock_timeout`, or a long one | About 2 s, with retries |
| Applied migration file edited or renamed | Restore it; add a corrective migration |
| Down script that recreates a dropped column | Mark the file forward-only |
| Foreign key with no index on the child column | Add the index |
