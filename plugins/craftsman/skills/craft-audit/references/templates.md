# Templates for the files at the top of `.craftsman/`

Every file the orchestrator writes outside `audits/` has its template here. The files inside
`audits/<scope>/<domain>/` are in `workspace.md`. Fill in every section. Write "none found" where
there is nothing to say, because a later step reads these headings. Keep each template's shape: every
heading once, on its own line at the margin, at the level and in the words shown, with no number, and no other heading at any level contains a section name a later step reads (Scopes, Audit status, Climb sequence, Human verification required, Exact-key groups, Semantic reconciliation, Attestation); one table to a section, with its outer pipes and the
column names shown, each once; one verdict per domain per scope and one status row per pair; no raw HTML outside code.

## Contents

- [`README.md`](#readmemd)
- [`discovery.md`](#discoverymd)
- [`applicability.md`](#applicabilitymd)
- [`dedup-map.md`](#dedup-mapmd)
- [`master-tracker.md`](#master-trackermd)
- [Grade rules](#grade-rules)

---

## `README.md`

The first file a returning builder opens. It has to make sense without any other file.

```markdown
# .craftsman — production-readiness audit workspace

> Generated: <date> · commit <sha> · craft-audit

This folder holds a Craftsman audit of <project>. It is git-ignored: working state, not source.

## How to read this folder

- **`master-tracker.md`** — start here: what to fix first, the grade of each area, what changed since
  the last run.
- **`discovery.md`** — what this project is, with the files that show it.
- **`applicability.md`** — which craft domains apply here, and why (<N> of <total>).
- **`audits/<scope>/<domain>/findings.md`** — the full findings for one area.
- **`audits/<scope>/<domain>/plan.md`** — what was checked there, and what was skipped and why.
- **`audits/<scope>/<domain>/remediation-reviews.md`** — evidence that a fix was reviewed before its
  finding was closed. Appears after the first review.
- **`dedup-map.md`** — how findings reported by more than one area were merged.

`<scope>` is `root` for a single app, or the folder of an app or package (`apps/web`).

Grades describe the project at the commit shown in `master-tracker.md`. If the code has moved since
(`git log <sha>..HEAD --oneline`), run the audit again before relying on them.

## Continuing

Areas marked ❔ Unaudited in `master-tracker.md` have not been checked yet, or belong to a run that
stopped before its last step. Ask for "re-run the audit"
with this folder in place: it picks up where it stopped and compares instead of starting over. To
start fixing, say "fix the findings".
```

## `discovery.md`

```markdown
# Discovery

> Generated: <date> · commit <sha> · craft-audit

## Shipping target
<branch or commit audited, and why; or "unknown — audited the working checkout". Add "remote not
refreshed" if the fetch failed, and "plus uncommitted changes: <files>" if there were any.>

## Shape
<one shape from references/discovery.md> — <the files that show it>

## Maturity
<pre-Tier-1 | partially Tier-1 | post-Tier-1> — <evidence for each: tests, CI, validated config,
auth, and authorization on each resource>

## Toolchain
- Package manager: <name> (<lockfile>)
- Frameworks: <name and exact version> (<config or dependency>)
- Build and deploy: <how> (<file>)

## Existing stack
| Surface | Chosen | Evidence (file) |
| --- | --- | --- |
| Auth | <name or none> | <file> |
| Database and access | <name or none> | <file> |
| Hosting and runtime | <name or none> | <file> |
| Observability | <name or none> | <file> |
| Validation | <name or none> | <file> |
| AI | <name or none> | <file> |

## Users and data
- Who uses it and where: <locales, currencies, countries, stated audience> — <files>
- Legal pages, trackers, consent tooling, third-party fonts and scripts: <what exists> — <files>
- Email, SMS, billing, uploads, signup: <what exists> — <files>

## Scopes
- <scope> — <path> — <shape> — <one-line purpose>

## Quality tooling
<lint, format, typecheck, hooks, CI gate: what exists and what is absent, with files>

## Capabilities
- <capability, e.g. browser-dom-css, sql-postgres> — <file>

## Invariants
| Rule | Source | Call sites found by | Covered / excluded | Owning domain |
| --- | --- | --- | --- | --- |

## Unknowns
- <what the repo cannot show, written as a question for the user>
```

## `applicability.md`

One row per craft domain. In a monorepo, repeat the table for each scope, under a `## <scope>` heading
that spells the scope as its folder under `audits/` does. A Verdict cell holds one of `applies`,
`partial` or `N-A` and nothing else. In `discovery.md`, the Scopes section holds only
`- <scope> — <path> — <shape> — <purpose>` lines at the margin, one per scope, each with exactly those
three dashes: no field holds a dash of its own, ` - `, ` * ` or ` 1. `, and any other line in the section fails.

```markdown
# Applicability

> Generated: <date> · commit <sha> · craft-audit
> <N> of <total> domains apply.

| Domain | Verdict | Capability evidence | Sections that run / are skipped | Reason |
| --- | --- | --- | --- | --- |
| ux | applies / partial / N-A | <capability and file> | <sections run; sections skipped and why> | <one line> |
| frontend | | | | |
| backend | | | | |
| db | | | | |
| security | | | | |
| infra | | | | |
| observability | | | | |
| testing | | | | |
| lint | | | | |
| ai | | | | |
| compliance | | | | |
```

A `partial` row names both the sections that run and the ones skipped.

## `dedup-map.md`

Written in step 7, before the tracker is filled in. It shows that duplicates were looked for by
matching names **and** by comparing what the findings cite. Where two scopes give the same ID prefix
(`apps/web-admin` and `apps/web/admin`), write the ID as `<ID> (<scope>)` in its row. Only IDs in the IDs cell, or named by the
decision, are merged. A Decision cell under
Exact-key groups reads `roll up under <ID>` or `keep separate (<reason>)`; under Semantic reconciliation
it reads `roll up` or `keep separate`, with the ID or the reason in the last column.

```markdown
# Deduplication Map

> Generated: <date> · commit <sha> · craft-audit
> Raw eligible findings: <N> · Exact-key groups: <N> · Semantic candidates reviewed: <N> · Distinct eligible defects: <N>

## Exact-key groups
| Evidence key (scope · class · resource) | IDs | Decision |
| --- | --- | --- |
| <key> | <IDs> | roll up under <ID> / keep separate (<reason>) |

## Semantic reconciliation
| Candidate IDs | Evidence compared | Decision | Canonical ID / reason |
| --- | --- | --- | --- |
| <IDs> | <same route, table, file:line, ...> | roll up / keep separate | <ID or reason> |

## Attestation
Semantic reconciliation completed. Search basis: <what was compared>. <Say `0 candidates after
review` here if there were none.>
```

- **Raw eligible findings:** every `open` or `regressed` finding, except those marked
  `unverified-from-repo`.
- **Distinct eligible defects:** the same set with each merged group counted once. The tracker's
  headline uses this number. The findings files keep every original.

## `master-tracker.md`

The tracker fills up in three stages:

1. **Skeleton (step 3):** the header and the Audit status table, one row per applicable (scope,
   domain), each ❔ Unaudited.
2. **Inline runs only, as each audit ends (step 6):** that row, from the counts command in
   `synthesis.md`. A delegated run leaves the rows for step 8.
3. **Step 8:** every Audit status row and grade from the counts command on the final files, then
   everything else.

```markdown
# Master Tracker

> Generated: <date> · commit <sha> · craft-audit
> Applicable domains: <N> of <total> · Last full run: <date, or — with what was left out>

**Overall readiness: 🔴 Blocked** — <what holds it there, and what reaches the next grade>

## Climb sequence (do these first)

| # | ID | Scope | Finding (plain language) | Severity | Tier | Blast radius | Status |
| - | -- | ----- | ------------------------ | -------- | ---- | ------------ | ------ |
| 1 | apps-web-SEC-001 | apps/web | Anyone can open another customer's invoice by changing the URL | 🔴 | 1 | all customers | open |
| 2 | packages-ui-UX-003 | packages/ui | ... | 🟡 | 1 | one screen | open · fix-attempted 2026-06-25 · verification due 2026-07-09 |

## Cross-cutting (one defect, several findings)

| Rollup (scope · class · resource) | Canonical ID | Rolled up under it |
| --- | --- | --- |
| apps/api · cron-never-runs · scheduled jobs | apps-api-INFRA-001 | apps-api-BE-001 |

## Audit status

| Scope | Domain | Applies | Plan | Eligible findings | Human checks | Last run | Open 🔴 / 🟡 / 🟢 | Grade · distance |
| ----- | ------ | ------- | ---- | ----------------- | ------------ | -------- | ----------------- | ---------------- |
| apps/web | security | yes | ✅ | 6 | 1 | <date> | 2 / 3 / 1 | 🔴 Blocked · 2 blockers to 🟡 |
| apps/web | ux | yes | ✅ | 4 | 0 | <date> | 0 / 2 / 2 | 🟡 At risk · 2 risks to 🟢 |
| apps/web | db | yes | ✅ | 1 | 1 | <date> | 0 / 0 / 1 | ⚪ Unconfirmed · 1 human check to 🟢 |
| apps/admin | security | partial | ⏳ | — | — | — | — | ❔ Unaudited |
| apps/web | ai | N-A | — | — | — | — | — | — N-A |

## Human verification required

| ID | Scope | Severity | Gap seen in the repo | What to check, and where |
| -- | ----- | -------- | -------------------- | ------------------------ |
| apps-web-INFRA-004 | apps/web | 🟡 | Nothing shows that preview and production use separate databases | Compare the database settings of both environments in the hosting dashboard |

## Verification follow-up

| ID | Severity | Fix attempted | Check due | State |
| -- | -------- | ------------- | --------- | ----- |
| packages-ui-UX-003 | 🟡 | 2026-06-25 | 2026-07-09 | queued / overdue / deferred (<reason>) |

## Delta since last run
<see references/rerun.md, "The delta report"; "First run" if there was none>
```

**Climb sequence.** One row per distinct eligible defect, in the order set by `prioritization.md`.
`unverified-from-repo` findings go under Human verification required instead.

**Status cell.** `open` or `regressed`. After a fix attempt it becomes
`open · fix-attempted <YYYY-MM-DD> · verification due <YYYY-MM-DD>`, and `verification overdue
<YYYY-MM-DD>` once the date has passed; a `regressed` finding keeps that word in place of `open`.
`craft-fix` updates this cell. It is display only: counts and grades treat the finding as still `open`
or `regressed` until a re-run resolves it. When a re-run sees the defect again, the cell goes back to
plain `open` or `regressed` and the Verification follow-up row goes, or `craft-fix` would keep skipping it.

**Cross-cutting.** Merging happens only here. Each finding keeps its own ID, fingerprint and status in
its own file, and "rolled up under" is not a status. Leave the section out if nothing was merged.

**Empty sections.** Write "none" under Human verification required and Verification follow-up when
they have no rows, so a reader knows they were considered.

## Grade rules

Compute one grade for each applicable (scope, domain) from its `findings.md`, on every run. "Open"
here means `open` or `regressed`. "Eligible" means not marked `unverified-from-repo`.

| Grade | Means | Rule |
| ----- | ----- | ---- |
| 🔴 **Blocked** | not ready for real users | at least one open eligible 🔴 |
| 🟡 **At risk** | usable, with holes | no open eligible 🔴, at least one open eligible 🟡 |
| ⚪ **Unconfirmed** | nothing bad found, but a check only a person can make is still open | no open eligible 🔴 or 🟡, at least one open `unverified-from-repo` finding rated 🔴 or 🟡 |
| 🟢 **Solid** | production-grade for this surface | none of the above: only 🟢 open, or nothing |
| ❔ **Unaudited** | applies, not checked yet | applicable, no `findings.md` |
| ❔ **Incomplete** | only partly checked, so no readiness grade | `findings.md` has a `<!-- coverage: ... -->` line, whatever is open |
| — **N-A** | does not exist here | marked N-A in `applicability.md` |

- **Overall readiness** is stated once, as `**Overall readiness: <mark> <grade>**` (the words appear
  nowhere else in the tracker), and is the worst
  applicable grade, in this order: 🔴, 🟡, ❔, ⚪, 🟢. A project is
  not solid while part of it is unchecked. Open 🔴 and 🟡 found in an ❔ Incomplete area still count.
- An ❔ Incomplete cell names what was not covered: `❔ Incomplete · not covered: routes F–H`.
- **Distance** is how many items stand between a surface and the next grade: blockers to 🟡 (or to whichever
  grade is left when the surface has no risks), risks to 🟢 (or to ⚪ when an open 🔴 or 🟡 human check also remains),
  human checks to 🟢.
- No numeric scores. They suggest a precision the audit does not have.
