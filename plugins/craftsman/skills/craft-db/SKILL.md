---
name: craft-db
description: >-
  The Craftsman standard for database work: schema design, migrations, queries, indexes, tenant
  scoping, Supabase row-level security (RLS) policies, backups, seeds and connection pooling. Use
  when work touches the database in any form: designing or changing a schema, writing a migration,
  modeling tables or relations, writing or speeding up queries, adding indexes, soft deletes, scoping
  data to a tenant or user, turning on RLS, fixing exhausted connections, or auditing any of these.
  Trigger on "add a column", "this query is slow", "design the data model", "write a migration",
  "turn on RLS", "too many connections" or "do we have backups", even when no ORM or dialect is
  named. Authorization rules in application code go to craft-security; running migrations in a
  release goes to craft-infra.
---

# DB Craft

**The database is the last thing that can stop bad data or a leak, so put the rule there, and change it
in steps the running app survives.** Extend what exists; never ask for a rewrite.

## Discover first

1. **Who can reach the database?** Look for `createClient(` from `@supabase/supabase-js`, or another
   data API client, in browser or mobile code. If the client app queries tables itself, row-level
   security (RLS) is the access control. If only a server does, the server's queries are.
2. **Tool and dialect.** `package.json`, `pyproject.toml`, `Gemfile` or `go.mod` for the ORM and
   driver; `supabase/`, `drizzle/`, `prisma/`, `alembic/` or `db/migrate/` for migrations.
3. **Conventions.** Naming, timestamps, soft-delete column, primary keys, and the column that says who
   owns a row. In a consumer app the tenant is the user: read "tenant" below as "tenant or owning user".
4. **Adoption.** The project has adopted the Craftsman Postgres profile only if its `CLAUDE.md`,
   `AGENTS.md`, a decision record or a runbook names `postgres-standard.md` or the profile. Using
   Drizzle or `pg` is not adoption.

## Where the rules live, by stack

These references assume PostgreSQL. Adjust like this (verified 2026-12; check the vendor's page):

| Stack | What changes |
| --- | --- |
| **Supabase** | Schema, policies and functions are in `supabase/migrations/`. Dashboard changes are not in the repo: mark them `unverified-from-repo`. `supabase-js` has no multi-statement transactions; atomic writes go in a Postgres function called with `.rpc()` |
| **Firebase, Convex** | SQL, migration and pooling items are N-A. Backups, retention, atomic writes and declared indexes (`firestore.indexes.json`, the Convex schema) still apply. Access rules (`firestore.rules`, Convex function checks) go to `craft-security` |
| **PlanetScale (MySQL)** | `prisma db push` to a branch plus a reviewed deploy request is the vendor workflow: reviewed. Foreign keys are off unless enabled: with `relationMode = "prisma"`, require an index on every relation column and an orphan check |
| **MySQL** | Each DDL statement commits by itself, so a failed migration stays half-applied. No partial indexes. CHECK is enforced from 8.0.16 |
| **SQLite, Turso** | Foreign keys are ignored unless each connection turns them on. No exact decimal type: store money as integer cents. Most constraint changes rebuild the table |
| **Postgres versions** | 15 to 19 are supported; 14 and older get no security fixes |

## Working method

1. Propose the smallest change that reaches the goal, and say why the types and constraints fit.
2. Generate the migration with the repo's own tool, read the SQL, and apply it to a local database.
3. Query through the repo's scoping helper, or through RLS where the client queries directly.
4. Verify: inspect the resulting schema, and run EXPLAIN on any query that is hot or hits a large table.

Ask before running a migration, backfill, delete or `EXPLAIN ANALYZE` on a shared or production database:
they change or load real data.

## Scope boundaries

craft-db owns schema, constraints, queries, indexes, migrations, RLS policies, pooling config, seeds,
backups, and retention and consent records as mechanisms.

- **Access control → `craft-security`, emitted once there.** RLS, grant, view, function and bucket gaps
  that expose data are SEC's; craft-db emits policy performance and migration defects. An unscoped query
  exposing another tenant's rows today is SEC's alone when craft-security runs. SQL fixes are craft-db work.
- **Deletion and export requests,** and what a deleted account leaves behind → `craft-security`
  `data-rights.md`.
- **Personal data in logs** → `craft-observability`.
- **Applying migrations in a release, platform limits** → `craft-infra`. **Test strategy** →
  `craft-testing`. **Work around a transaction** (webhooks, email, jobs) → `craft-backend`.
- **Legal exposure of the same gap** (how long data may be kept, when consent is needed) →
  `craft-compliance`, emitted once there.

## Reference index

Read only the files that your task or your applicable checklist items point to.

- `references/access-patterns.md`: who can reach the database, tenant scoping, RLS, pagination, N+1
- `references/schema.md`: column types, nullability, naming, soft delete, enums, money, keys
- `references/integrity.md`: constraints, on-delete, atomic writes, staged backfills, backups, audit log, retention, consent records
- `references/migrations.md`: generate and review, safe apply, locks, expand-contract renames
- `references/indexing.md`: EXPLAIN, column order, partial and GIN indexes, removing indexes safely
- `references/connection-pooling.md`: pool size, poolers and drivers, TLS, timeouts, the transaction helper
- `references/seeding-and-testing.md`: idempotent seeds, test isolation, test-database safety, suites T1–T8
- `references/postgres-standard.md`: the Craftsman Postgres profile; read it only for a project that adopted it
- `references/driver-migration.md`: moving postgres.js to node-postgres; read it only when that move is decided

## Severity in this domain

- 🔴 Data is lost or wrong, or the app is down: float money, a duplicate payment event that is applied
  twice, a cascade that erases orders or audit rows, a migration that drops live data or locks a busy
  table for minutes, real user data known to have no backup, a deleted user's personal data still shown
  to others.
- 🟡 Users are slowed or the team is exposed, nothing lost today: N+1 on a list page, a missing
  foreign key or index on a growing table, no shared tenant-scope helper, schema or policy changes with
  no migration file, a pool that can run out, a migration that fails on a populated table (🔴 when the
  deploy runs it unattended and can leave the schema half applied).
- 🟢 Hygiene: naming, redundant indexes, constraint names, personal data used as a key, a rare
  concurrency orphan.

## Audit checklist (for craft-audit)

This checklist becomes the audit's `plan.md`. Skip an item that cannot apply with a one-line reason;
with no plan file, list skipped and blocked checks under "Skipped checks".

Reading rule: open a reference only for an item that applies. Read its opening (down to the Contents list), the sections the item names, its Quick-reject checklist if it has one, and any other section whose heading names something this project has; list the headings with `grep -n '^##' <file>`. A pointer with no § means the whole file. Samples and walkthroughs elsewhere are for building and fixing.

Emit findings in the craft-audit `workspace.md` → "Canonical findings.md emission format":

`## <scopeLabel>-DB-<NNN> · severity <🔴|🟡|🟢> · status <open|fixed|wontfix (reason)|regressed|fixed (merged into <ID>)>`

Then, in order: `**What breaks (plain language):**` · `**Technical:**` · `**Fix:**` ·
`**Fingerprint:**` · `**Last-checked:**` · optional `**Confidence:**` (`verified`, `inferred` or
`unverified-from-repo`; absent means `verified`) · then optional `**Deployment-state:**` when the fix
only counts once it is live · then optional `**Fix-attempt:**`, written by whoever fixes it (craft-fix or a person), never by an audit. Number NNN
per scope, and take `class` and `resource` names from that file. No `###` headings, no
severity or status bullets.

- **One finding per defect.** The same defect in many places is one finding: the first five
  locations and a count.
- **No database access?** Judge from migrations and query code and mark the finding `inferred`, or
  record the item as skipped. Never report a measurement you did not take.
- **Outside this domain:** name it with file, line and consequence under "Seen outside this domain" in
  your reply, not in `findings.md`, unless an item below says to write it when the owner is not in the run.
- **What to report:** a finding needs a consequence for a user or the owner at the project's current
  stage, shown in the repo. Preferring another setup is not one. Slugs below are suggested `class` names.
- **Dashboard settings** are not one finding each. Those the repo's docs state are set go under "Stated,
  not checked" in the reply; the rest share one 🟢 `unconfirmed-dashboard-settings` finding, raised
  where an item names a higher level and the repo gives a reason to doubt it.
- **Exposure found in the SQL** (the first two RLS items): name it for `craft-security` if it is in the run;
  else report it here, 🔴 for private data
  (`no-row-level-security` or the item's class).

**Every project**

- [ ] **Map** the four discovery points above and record them in the plan.
- [ ] **RLS on tables** (when a client app reaches the database or the server relies on RLS: a shipped public key counts,
  as does a leaked service key, `craft-security`'s). Read `supabase/migrations/` in
  order for each table's final state. Flag a table in an exposed schema with no
  `enable row level security`; `using (true)` or `with check (true)` on private data; a policy that
  trusts `user_metadata` (`no-row-level-security`, `rls-policy-too-open`, `rls-trusts-user-metadata`).
  See the rule above → `references/access-patterns.md § Row-Level Security (RLS)`
- [ ] **Ways around RLS** (same condition). Flag a browser-readable view of private rows without `security_invoker` or its own caller filter; a
  `security definer` function with no fixed `search_path`, or one that `anon` or `authenticated`
  can call that does not check the caller; a public bucket of private files. Exposure: see the
  rule above (`rls-bypass`). A missing `search_path` with no exposure is a 🟢 DB finding
  (`unpinned-search-path`) → same section
- [ ] **RLS as schema** (same condition; DB findings). Policies, grants or tables that exist only in the
  dashboard (code uses a table no migration creates; `unverified-from-repo`, with the query to run);
  a command the client uses that has no policy (it fails or silently changes nothing; report it even if
  a bypass hides it); `auth.uid()` not wrapped in `(select …)`; RLS switched on in one
  migration and its policies in a later one, which blocks the app in between
  (`schema-not-in-migrations`, `rls-missing-policy`, `rls-per-row-auth-call`, `rls-policies-split`)
  → same section · `references/access-patterns.md § Writes: updates and deletes`
- [ ] **Scoped queries** (server-owned). Tenant table reads and writes, jobs, scripts and vector
  searches too, filter by the trusted tenant id. A reachable leak, or a query only Next.js middleware or
  Proxy guards, is `craft-security`'s (alone: report it); any other gap, a missing helper too, is one DB
  finding (`no-tenant-scoping`). →
  `references/access-patterns.md § Server-only projects, § Keyset cursor queries`
- [ ] **Soft delete** (only if the schema has it). Reads, counts and unique rules ignore deleted rows
  (`deleted-rows-visible`) →
  `references/access-patterns.md § Soft-delete filtering, § Writes: updates and deletes` · `references/schema.md § Soft-delete column shape`
- [ ] **Query shape.** Flag a query inside a loop or per-row render on a list page; a client-side
  list that can exceed the data API's row cap and be cut silently, 🟡 (the cap counts
  as a bound; a server route's missing limit is `craft-backend`); `SELECT *` only where it returns
  secret or personal columns of rows the caller sees, or big blobs; OFFSET only on lists that reach
  thousands of rows (`n-plus-one-query`, `unbounded-list`, `over-fetched-columns`,
  `deep-offset-paging`) →
  `references/access-patterns.md § Query shape, § Keyset cursor queries`
- [ ] **Schema.** Money as float, moments without a time zone, required columns that allow NULL,
  relationships with no foreign key, closed value sets with no constraint (`money-as-float`,
  `time-without-zone`, `nullable-required-column`, `missing-fk-constraint`,
  `missing-check-constraint`) → `references/schema.md § Column rules`
- [ ] **Uniqueness and concurrency.** Account email, slug, handle and external-id columns with no unique
  constraint or index (scoped or partial if required; a lookup before insert is not one), 🟢
  if not yet looked up, except an email an auth provider already keeps unique; event ids with no
  unique key (backend's in an audit); read-then-write counters and stock; `rpc()` or direct client
  writes that a double click or retry repeats (a second row or completion)
  (`missing-unique-constraint`, `side-effect-no-idempotency`, `lost-update-race`,
  `concurrency-orphan`) → `references/integrity.md § Integrity rules`
- [ ] **Atomic writes and on-delete.** Writes in one database that can half-finish; cascades from
  users into orders, invoices or audit rows (`non-atomic-write`, `destructive-cascade`) →
  `references/integrity.md § Integrity rules`
- [ ] **Migrations.** Every schema change has a committed file from the repo's tool, or hand-written
  SQL in the same folder; risky changes have a rollback plan. Where ORM schema code and hand-written SQL both exist, compare the schema code with what the migrations create: a constraint in one only is `schema-drift`. Do not flag missing down files where
  the tool creates none (`schema-not-in-migrations`, `migration-fails-on-data`, `no-rollback-plan`)
  → `references/migrations.md § Migration files`
- [ ] **Staged changes.** Live-table renames, type changes, drops, NOT NULL and index builds are
  staged: old and new code work, no long lock. Plain Postgres `CREATE INDEX` on a table that existed with rows and that users
  write to: 🟢 before launch, else 🟡 or 🔴
  (`migration-breaks-running-app`, `migration-long-lock`) → `references/migrations.md § Live changes, § Building indexes on a live table` ·
  `references/integrity.md § Staged backfills for large tables`
- [ ] **Indexes.** List the columns in WHERE, JOIN and ORDER BY on tables that will grow. Flag
  foreign keys, tenant filters and RLS columns with no index led by that column, and exact
  duplicates; mark `inferred`. Confirm with EXPLAIN only on a database the user approved. Never
  recommend dropping an index that backs a unique or primary-key rule (`missing-index`,
  `duplicate-index`) → `references/indexing.md § Auditing without a database, § Partial indexes`
- [ ] **Backups.** Record the provider and plan, whether automated backups are on, how far, whether uploaded files are covered, and the date of the last test restore. What the repo cannot
  show follows the dashboard rule: 🟡 when the repo gives a reason to doubt backups run, 🔴
  (`no-backups`) only when the evidence shows real user data with no backup →
  `references/integrity.md § Backups and restore`
- [ ] **Personal data and retention.** No personal data in primary keys or public ids (an email keying
  an invite or allow-list table that no page URL carries is not a finding); soft-deleted and expired
  rows are purged by a job that exists and runs; consent stored server-side is kept as dated events
  (`pii-as-key`, `no-retention-purge`, `deleted-user-data-visible`, `missing-consent-record`) →
  `references/schema.md § PII columns` · `references/integrity.md § Retention jobs, § Consent records, § Audit log`
- [ ] **Connections** (skip when only the data API is used). One shared pool per process; TLS
  certificates verified; `max` fits the runtime; no network calls inside transactions (one with an outside effect is `craft-backend`'s `side-effect-before-commit`); migrations
  avoid the transaction pooler. Report a problem only when you can name how it fails in this repo
  (`per-request-pool`, `tls-not-verified`, `pool-exhaustion`, `network-call-in-transaction`,
  `migration-on-pooler`) → `references/connection-pooling.md
  § Pool sizing, § Connection targets: runtime vs direct, § Connection leak detection, § Quick-reject checklist`

**Only for a project that adopted the profile** (discovery point 4). For any other project, record this
group as one N-A line and emit nothing from it. Read `references/postgres-standard.md` first. Slugs, in
item order: `connection-budget`, `banned-driver`, `unsafe-pool-setup`, `unguarded-db-target`,
`missing-db-timeout`, `unsafe-transaction-helper`, `unsafe-migration-path`, `unsafe-test-target`,
`unsafe-health-check`.

- [ ] **Fleet budget:** each runtime's `max` × instance ceiling is recorded and within budget →
  `references/connection-pooling.md § Pool sizing`
- [ ] **Driver:** no postgres.js in runtime, workers, scripts or migrations; no `pipeline: true`; no
  named prepared statements on pooled connections → `references/connection-pooling.md § Poolers and drivers`
- [ ] **Pool construction:** cached singleton, error handlers on idle and checked-out clients, the
  platform suspension helper, pools ended on shutdown and in `finally` →
  `references/connection-pooling.md § Pool construction`
- [ ] **Targets:** separate guarded runtime and direct URLs that fail closed, no port rewriting, an
  explicit TLS object, URL `ssl*` parameters stripped → `references/connection-pooling.md § Adopter targets`
- [ ] **Timeouts and roles:** role-level defaults below route deadlines, no session `SET` on pooled
  runtime connections, migration role or session limits before `BEGIN` →
  `references/connection-pooling.md § Timeouts and roles`
- [ ] **Transaction helper:** deadline covers acquisition and is checked before COMMIT, unknown
  outcomes reported as unknown, client destroyed on failure, original error kept, `xact` advisory
  locks only, session locks and LISTEN only in a singleton → `references/connection-pooling.md § The transaction helper`
- [ ] **Migration path:** direct URL, migration role, run by a person or dispatched job, staging first,
  drift and migration-index checks in CI → `references/migrations.md § Where and how migrations connect`
- [ ] **Test safety:** tests cannot reach a non-loopback database, T1–T8 present →
  `references/seeding-and-testing.md § Test database safety,
  § Per-test transaction rollback with Drizzle + vitest`
- [ ] **Health and retries:** liveness without the database, protected readiness on the shared pool,
  pool counts visible, retries only for `40001`/`40P01` or idempotent work →
  `references/connection-pooling.md § Health, errors, and retries`
