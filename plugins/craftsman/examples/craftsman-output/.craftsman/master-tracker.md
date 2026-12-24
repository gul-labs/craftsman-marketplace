# Master Tracker

> Generated: 2026-12-14 · commit a1bec8f · craft-audit
> Applicable domains: 10 of 11 · Last full run: 2026-12-14

**Overall readiness: 🔴 Blocked** — 4 distinct 🔴 across security and backend. Closing them
moves the project to 🟡 At risk.

## Climb sequence (do these first)

| # | ID | Scope | Finding (plain language) | Severity | Tier | Blast radius | Status |
| - | -- | ----- | ------------------------ | -------- | ---- | ------------ | ------ |
| 1 | root-SEC-001 | root | Anyone logged in can open another company's invoice by changing the number in the URL | 🔴 | 1 | all customers | open |
| 2 | root-BE-002 | root | Anyone can create invoices without logging in | 🔴 | 1 | all customers | open |
| 3 | root-SEC-005 | root | The web framework release has known holes, one of which lets a stranger run code on the server | 🔴 | 1 | all customers | open |
| 4 | root-SEC-002 | root | The database does not keep companies apart, so the app's public key may reach their invoices | 🔴 | 1 | all customers | open |
| 5 | root-TEST-002 | root | No test checks that one company cannot reach another's invoices | 🟡 | 1 | all customers | open |
| 6 | root-TEST-001 | root | No automated tests at all, on sign-in, invoices or anything else | 🟡 | 1 | all customers | open |
| 7 | root-BE-004 | root | The server accepts whatever the browser sends | 🟡 | 1 | all customers | open · fix-attempted 2026-12-16 · verification due 2026-12-30 |
| 8 | root-OBS-001 | root | Errors that hit real users are invisible until someone complains | 🟡 | 1 | all customers | open |
| 9 | root-INFRA-002 | root | Nothing checks code before it goes live | 🟡 | 1 | all customers | open |
| 10 | root-INFRA-001 | root | A missing setting shows up as a crash in front of a user, not at deploy | 🟡 | 1 | all customers | open |
| 11 | root-INFRA-003 | root | No health signal and no written way to undo a bad deploy | 🟡 | 1 | all customers, during an incident | open |
| 12 | root-COMP-001 | root | No privacy policy, and nowhere to ask for your data or its deletion | 🟡 | 1 | all users | open |
| 13 | root-FE-001 | root | New users and failed loads see a blank page | 🟡 | 1 | every new customer | open |
| 14 | root-BE-003 | root | A retry can email the same invoice twice, or never | 🟡 | 1 | one invoice at a time | open |
| 15 | root-DB-002 | root | Invoices can point at customers that do not exist | 🟡 | 1 | one customer at a time | open |
| 16 | root-UX-003 | root | People using a screen reader cannot fill in the invoice form | 🟡 | 1 | screen-reader users | open |
| 17 | root-FE-002 | root | The invoice form accepts nonsense and fails late | 🟡 | 1 | one user at a time | open |
| 18 | root-BE-001 | root | Errors come back in different shapes and can leak internals | 🟡 | 1 | one user at a time | open |
| 19 | root-LINT-002 | root | Bugs the type system could catch are not reported | 🟡 | 2 | the team | open |
| 20 | root-LINT-001 | root | Lint is the framework default and misses common mistakes | 🟡 | 2 | the team | open |
| 21 | root-COMP-002 | root | Nobody agrees to any terms when they sign up | 🟢 | 1 | all users | open |
| 22 | root-UX-002 | root | Colors and spacing are one-off values | 🟢 | 2 | all customers | open |
| 23 | root-DB-003 | root | The invoice list slows down as data grows | 🟢 | 2 | largest customers first | open |
| 24 | root-LINT-003 | root | Lint warnings never fail the lint command | 🟢 | 1 | the team | open |
| 25 | root-FE-003 | root | Marking an invoice paid feels slow | 🟢 | 2 | one user at a time | open |

## Cross-cutting (one defect, several findings)

| Rollup (scope · class · resource) | Canonical ID | Rolled up under it |
| --- | --- | --- |
| root · missing-async-states · app/(dashboard)/invoices/page.tsx | root-FE-001 | root-UX-001 |
| root · no-ci-quality-gate · .github/workflows | root-INFRA-002 | root-TEST-003 |

The rolled-up findings stay `open` in their own files.

## Audit status

| Scope | Domain | Applies | Plan | Eligible findings | Human checks | Last run | Open 🔴 / 🟡 / 🟢 | Grade · distance |
| ----- | ------ | ------- | ---- | ----------------- | ------------ | -------- | ----------------- | ---------------- |
| root | security | yes | ✅ | 3 | 1 | 2026-12-14 | 3 / 0 / 0 | 🔴 Blocked · 3 blockers to 🟡 |
| root | backend | yes | ✅ | 4 | 0 | 2026-12-14 | 1 / 3 / 0 | 🔴 Blocked · 1 blocker to 🟡 |
| root | testing | yes | ✅ | 3 | 0 | 2026-12-14 | 0 / 3 / 0 | 🟡 At risk · 3 risks to 🟢 |
| root | db | yes | ✅ | 2 | 0 | 2026-12-14 | 0 / 1 / 1 | 🟡 At risk · 1 risk to 🟢 |
| root | infra | yes | ✅ | 3 | 0 | 2026-12-14 | 0 / 3 / 0 | 🟡 At risk · 3 risks to 🟢 |
| root | observability | yes | ✅ | 1 | 0 | 2026-12-14 | 0 / 1 / 0 | 🟡 At risk · 1 risk to 🟢 |
| root | compliance | yes | ✅ | 2 | 1 | 2026-12-14 | 0 / 1 / 1 | 🟡 At risk · 1 risk to 🟢 |
| root | frontend | yes | ✅ | 3 | 0 | 2026-12-14 | 0 / 2 / 1 | 🟡 At risk · 2 risks to 🟢 |
| root | ux | yes | ✅ | 3 | 0 | 2026-12-14 | 0 / 2 / 1 | 🟡 At risk · 2 risks to 🟢 |
| root | lint | yes | ✅ | 3 | 0 | 2026-12-14 | 0 / 2 / 1 | 🟡 At risk · 2 risks to 🟢 |
| root | ai | N-A | — | — | — | — | — | — N-A |

## Human verification required

| ID | Scope | Severity | Gap seen in the repo | What to check, and where |
| -- | ----- | -------- | -------------------- | ------------------------ |
| root-SEC-004 | root | 🟢 | Nothing shows that the Supabase service-role key stays on the server | In the Vercel project settings, that no `NEXT_PUBLIC_` variable holds it. In the live site's JavaScript, that the key does not appear |
| root-COMP-003 | root | 🟢 | Other companies handle customer data, and no agreement with them is recorded | On each vendor's legal page or account settings, that a data-processing agreement is in force |

## Verification follow-up

| ID | Severity | Fix attempted | Check due | State |
| -- | -------- | ------------- | --------- | ----- |
| root-BE-004 | 🟡 | 2026-12-16 | 2026-12-30 | queued |

## Delta since last run

First run, so there is nothing to compare with. On 2026-12-16 `craft-fix` recorded a fix attempt on
root-BE-004. The finding stays `open` until a re-run checks it.
