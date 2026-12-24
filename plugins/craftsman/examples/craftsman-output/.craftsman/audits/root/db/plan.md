# Db Audit Plan — root

> Generated: 2026-12-14 · commit a1bec8f · driven by craft-db · scope: root

Scope for this surface (from discovery): Supabase Postgres, raw `postgres` client, one
migration (`supabase/migrations/0001_init.sql`) that enables no row-level security. Steps sourced from craft-db's `## Audit checklist`.

- [x] Map ORM/dialect/migration tool/tenant-scope helpers → SKILL.md operating principle
- [x] Schema modeling: types, NOT NULL, real FKs, money type → `references/schema.md`
- [x] Tenant-scoped reads go through one helper; no `SELECT *` / OFFSET / N+1 → `references/access-patterns.md`
- [x] DB-level integrity: constraints, FKs, on-delete, transactions → `references/integrity.md`
- [x] Row-level security on tables the data API can reach → `references/access-patterns.md` (off in `0001_init.sql`; an exposed table is a security finding, so it is named under "Seen outside this domain" → root-SEC-002)
- [x] Migrations reviewed, reversible, expand-contract → `references/migrations.md` (one create-table migration, nothing destructive)
- [x] Indexes back measured query patterns (EXPLAIN) → `references/indexing.md`
- [ ] Destructive/large-table changes staged (add nullable → backfill → constrain → drop), not one long-locking migration → `references/integrity.md` (skipped — no schema-change work in scope; revisit when adding the FK from DB-002)
