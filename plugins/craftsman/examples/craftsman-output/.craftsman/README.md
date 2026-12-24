# .craftsman — production-readiness audit workspace

> Generated: 2026-12-14 · commit a1bec8f · craft-audit
> (Illustrative example — see `../README.md`. Not a real audit.)

This folder holds a Craftsman audit of Invoicely. It is git-ignored: working state, not source.

## How to read this folder

- **`master-tracker.md`** — start here: what to fix first, the grade of each area, what changed since
  the last run.
- **`discovery.md`** — what this project is, with the files that show it.
- **`applicability.md`** — which craft domains apply here, and why (10 of 11; ai does not).
- **`audits/<scope>/<domain>/findings.md`** — the full findings for one area.
- **`audits/<scope>/<domain>/plan.md`** — what was checked there, and what was skipped and why.
- **`audits/<scope>/<domain>/remediation-reviews.md`** — evidence that a fix was reviewed before its
  finding was closed. Appears after the first review, so there is none here yet.
- **`dedup-map.md`** — how findings reported by more than one area were merged.

`<scope>` is `root` for this single-app repo.

Grades describe the project at the commit shown in `master-tracker.md`. If the code has moved since
(`git log a1bec8f..HEAD --oneline`), run the audit again before relying on them.

## Continuing

Areas marked ❔ Unaudited in `master-tracker.md` have not been checked yet. Ask for "re-run the audit"
with this folder in place: it picks up where it stopped and compares instead of starting over. To
start fixing, say "fix the findings".
