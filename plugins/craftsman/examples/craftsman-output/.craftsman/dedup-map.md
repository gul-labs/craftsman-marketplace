# Deduplication Map

> Generated: 2026-12-14 · commit a1bec8f · craft-audit
> Raw eligible findings: 26 · Exact-key groups: 0 · Semantic candidates reviewed: 11 · Distinct eligible defects: 26

## Exact-key groups
None found.

## Semantic reconciliation
| Candidate IDs | Evidence compared | Decision | Canonical ID / reason |
| --- | --- | --- | --- |
| root-INFRA-002, root-LINT-003, root-LINT-004 | no CI step runs lint or a type check | keep separate | adding the gate does not make warnings fail lint or add a typecheck script |
| root-LINT-001, root-LINT-002, root-LINT-003, root-LINT-004 | the same lint setup: `.eslintrc.json` and the `package.json` scripts | keep separate | the hooks rule level, type information, the warning limit and a typecheck script are four changes |
| root-BE-001, root-BE-002, root-BE-003, root-BE-004, root-TEST-001 | same route, `POST /api/invoices` | keep separate | error shape, login check, duplicate email, input validation and tests are five changes |
| root-SEC-001, root-SEC-002, root-TEST-002 | same invoices: `GET /api/invoices/:id` and the `invoices` table | keep separate | the two holes, and the tests that keep them closed |
| root-SEC-001, root-SEC-002 | same invoices, two ways in | keep separate | the route check and the table policy are two changes |
| root-DB-002, root-DB-003, root-SEC-002, root-TEST-002, root-COMP-001, root-COMP-002 | the `invoices` table and `0001_init.sql` | keep separate | foreign key, index, table policy, its test, privacy page and recorded agreement |
| root-FE-002, root-UX-002, root-UX-003 | same form, `invoices/new/form.tsx` | keep separate | validation, color tokens and labels are different changes |
| root-DB-003, root-FE-001, root-FE-003, root-UX-002, root-LINT-001 | same page, `invoices/page.tsx` | keep separate | slow query, missing states, slow update, raw colors and a lint rule level |
| root-BE-002, root-INFRA-001, root-COMP-001, root-COMP-002 | same file, `lib/auth.ts` | keep separate | login check, settings validation, privacy page and agreeing to terms |
| root-SEC-005, root-BE-004, root-TEST-001, root-OBS-001, root-LINT-003, root-LINT-004 | `package.json` or its lockfile | keep separate | an upgrade, a schema library, tests, error tracking and two scripts |
| root-COMP-001, root-COMP-002 | both: no legal pages | keep separate | publishing a policy does not record agreement at signup |

`root-DB-001`, `root-SEC-003` and `root-UX-001` are not candidates: each file records its own under the
owner's finding (`root-SEC-002`, `root-BE-004`, `root-FE-001`), because an exposed table is a security
finding, request input not parsed by a schema is backend's, and a state the code never reaches is
frontend's.

## Attestation
Semantic reconciliation completed. Search basis: every cited file, route, table and environment variable
across the ten findings files.
