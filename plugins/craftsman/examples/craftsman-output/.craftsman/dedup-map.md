# Deduplication Map

> Generated: 2026-12-14 · commit a1bec8f · craft-audit
> Raw eligible findings: 27 · Exact-key groups: 1 · Semantic candidates reviewed: 9 · Distinct eligible defects: 25

## Exact-key groups
| Evidence key (scope · class · resource) | IDs | Decision |
| --- | --- | --- |
| root · missing-async-states · app/(dashboard)/invoices/page.tsx | root-FE-001, root-UX-001 | roll up under root-FE-001 (the states are built where the data is fetched) |

## Semantic reconciliation
| Candidate IDs | Evidence compared | Decision | Canonical ID / reason |
| --- | --- | --- | --- |
| root-INFRA-002, root-TEST-003 | both: nothing runs checks before a merge | roll up | root-INFRA-002 |
| root-INFRA-002, root-LINT-003 | both: no CI step runs lint | keep separate | adding the gate does not make warnings fail it |
| root-BE-002, root-BE-003, root-SEC-003, root-TEST-001 | same route, `POST /api/invoices` | keep separate | login check, duplicate email, input validation and tests are four changes |
| root-SEC-001, root-TEST-002 | same route, `GET /api/invoices/:id` | keep separate | the hole, and the test that keeps it closed |
| root-FE-002, root-UX-003 | same form, `invoices/new/form.tsx` | keep separate | validation and labels are different changes |
| root-DB-003, root-FE-001, root-FE-003 | same page, `invoices/page.tsx` | keep separate | slow query, missing states and slow update are different changes |
| root-SEC-001, root-SEC-002 | same invoices, two ways in | keep separate | the route check and the table policy are two changes |
| root-BE-002, root-INFRA-001, root-COMP-002 | same file, `lib/auth.ts` | keep separate | login check, settings validation and agreeing to terms are different changes |
| root-COMP-001, root-COMP-002 | both: no legal pages | keep separate | publishing a policy does not record agreement at signup |

`root-DB-001` is not a candidate: its own file records it under `root-SEC-002`, because an exposed table
is a security finding.

## Attestation
Semantic reconciliation completed. Search basis: every cited file, route, table and environment variable
across the ten findings files.
