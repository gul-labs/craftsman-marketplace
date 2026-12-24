---
name: craft-fix
description: >-
  Fixes findings from an existing craft-audit workspace: "fix the findings", "fix SEC-003", "fix the
  first one", "fix the security issues you found", "fix the top five", "keep going", "work through the
  audit", "start the climb", "work on TEST-004", or a regression test for a finding. When
  `.craftsman/` exists and the request refers to something the audit found, this skill applies rather
  than the domain skill, so the fix is approved and recorded. It takes findings in the audit's order,
  re-verifies each against the current code, gets the user's approval, then fixes in batches with
  regression tests; it does not re-audit or re-rank. Requires `.craftsman/` at the project root:
  without it, a scoped fix goes to the relevant craft domain skill and a whole-project assessment to
  craft-audit. Checking whether earlier fixes held is also craft-audit.
---

# Craftsman Fix

`craft-audit` finds and ranks; this skill fixes. It takes findings from the `.craftsman/` workspace,
checks they are still real, gets approval, fixes them with tests, and hands back to `craft-audit` to
confirm. It changes the user's code, so approval comes before the first edit.

## Rules that hold for the whole run

**Ask and wait for a yes before:**

- editing project files (the yes covers the findings it names, nothing else);
- adding or upgrading a dependency, a test runner included;
- running a migration against a real database;
- deleting data;
- any git commit or push;
- changing production config or deploy settings, or anything else that touches production.

**No approval needed:** reading, searching, re-verifying a fingerprint, running the project's
own test, lint and typecheck scripts after reading what they run, and writing inside `.craftsman/`.
Ask before a script or generator that resets data, deploys, or reaches a real database or a paid or
external service. If the user says the code, or a change under review (a contributor's pull request or
branch), is not theirs, ask before running anything from it, config files included.

**Never set a finding to `fixed`, and never edit `Last-checked`.** Only a `craft-audit` re-run that
looks again and reviews the diff does that, because the session that wrote a fix is a poor judge of
whether it works.

**The tracker's order stands.** Take from the top of the climb sequence; no re-ranking for ease or
file proximity.

**Other craft skills' files** are in sibling folders: craft-audit's are under `../craft-audit/`,
next to this skill's folder.

**Without `.craftsman/`** this skill does not apply: a scoped fix goes to the relevant craft domain
skill, a whole-project assessment to `craft-audit`. A new assessment, or checking whether earlier
fixes held, is a `craft-audit` re-run.

## The loop

Read `references/fix-protocol.md` before step 1; it holds the method for each step.

0. **Precheck.**
   - No `.craftsman/` at the project root: say that `craft-audit` runs first ("is my app
     production-ready") and stop.
   - `.craftsman/.run-in-progress` exists: another run claims the workspace, so change nothing yet.
     Say what the marker holds (untouched for over an hour is probably a leftover) and continue only
     after the user confirms that run is abandoned. → `craft-audit` → `references/workspace.md`
     § Concurrency marker
   - **Claim the workspace** before the first write to `.craftsman/`, with a create that fails if the
     marker is already there (the label is unique to this run):
     `(set -C; printf '%s\n' 'craft-fix <date> <time> <label> <step>' > .craftsman/.run-in-progress)`.
     If it fails, another run holds the workspace: ask, as above, and replace the marker only after the
     user's yes. Refresh it at each step. Read it before you refresh or delete it: if the label is not
     yours, another run has taken over, so stop and tell the user.
   - **Handing over mid-run.** When the user accepts a `craft-audit` re-check or re-run, delete your
     marker first so the audit can claim the workspace. Claim it again and re-read the tracker before
     you go on.
   - **Overdue checks.** A 🔴 finding whose latest `Fix-attempt` is over 7 days old and unverified
     comes first: say so and offer the targeted re-check (`craft-audit` → `references/rerun.md`).
     Start a new set after that, or after the user defers it; record the reason and date in the
     tracker's Verification follow-up table.
   - **Staleness.** Compare the workspace stamp with the working tree, uncommitted work included. If
     changed files touch the scopes of the findings in play, recommend a `craft-audit` re-run; the
     user may decline. → fix-protocol "Staleness"
   - **Gated surfaces.** Check `.craftsman/gated-surfaces.md`, the project's
     `CLAUDE.md`/`AGENTS.md`/README, and what the user said in chat.

1. **Pick.** Eligible means `open` or `regressed` with no fix waiting for verification.
   - A finding ID (`SEC-003`, `root-SEC-003`): that one.
   - A domain ("fix the security findings"; compliance findings are domain `compliance`, IDs
     `…-COMP-NNN`): the first 10 eligible there, in tracker order; say how many remain.
   - Nothing named: the first 5 eligible climb-sequence rows.

   List the skipped `fix-attempted` rows in one line as waiting for verification, and offer a
   targeted re-check.

2. **Re-verify each pick** against the current code. Drop a defect that is no longer observable,
   report it as "likely already fixed or moved, to be confirmed at the next re-run", and let the next
   eligible row take its place (in the same domain, for a domain request). A finding the user named by
   ID is not replaced with another: report it.

3. **Present and wait.** One row per pick:

   ```
   1. root-SEC-001 🔴 — anyone can open another customer's invoice by changing the URL · batch A (app/api/invoices/[id])
   2. root-BE-004 🟡 — same route, accepts any input · batch A
   3. root-OBS-002 🟢 — failed webhook deliveries leave no trace · batch B (lib/webhooks)

   Approve all, or name a subset (e.g. "just 1 and 2")?
   ```

   Ask these in the same message when they apply:
   - **Uncommitted work.** `git status --porcelain` shows changes in files a pick touches: name them
     and ask whether to commit first (recommended), stash, or build on top. Otherwise the fix mixes
     with that work and cannot be undone cleanly.
   - **No test runner.** Propose the smallest one the stack supports as part of the first fix, and ask
     (`craft-testing` → `references/strategy.md`).
   - **No git.** Say there is no undo safety net and suggest `git init` with a first commit.

   Unapproved picks are "declined this round" in the stop summary; raise them again only if asked.

4. **Plan-first and gated findings.** Get a short written plan confirmed before editing for:
   - 🔴 findings touching auth, migrations or data handling;
   - at any severity, changes to how data is deleted, how consent is recorded or honoured, or what
     marketing messages are sent, because a wrong fix creates the exposure it was meant to remove;
   - payment or billing, identity, tenant-isolation and PHI/PII code.

   A finding in a gated surface stays out of the batch at any severity: present finding, risk, test
   plan and rollback, and stop until the owner explicitly approves that change. A small diff can still
   be a high-risk one. → "Plan-first gate"

5. **Execute the approved set**, one surface-batch (findings touching the same files) at a time, in
   this session unless "Delegating a batch" says a subagent is worth it. A rolled-up finding is fixed
   once, at its canonical owner. Before the first edit, read what the project's test, lint and
   typecheck scripts run, ask first where the rules above say so, then run them to learn what already
   fails. For each batch:
   1. Change the code (minimal diff, surrounding style, no drive-by refactors) and add one repeatable
      regression test per fix to `craft-testing`'s standard. Only if the owner declined a test runner:
      check by hand, and record in the `Fix-attempt` line that no repeatable test exists and why. A 🔴 fix to
      access control, money or deletion is not verified that way: the line calls the check not repeatable,
      and the remediation review stays `pending` with that reason.
   2. Run the same scripts.
   3. Commit only this batch's files, if the user said yes. → "Executing a batch"
   4. Record the attempt (step 6).

   If the check fails because of this change, fix it or undo this batch's own edits, leaving the rest
   of each file as it was. A fix that fails its own test gets no `Fix-attempt` line. A failure that
   was there before the change is reported, and the run continues.

6. **Record the attempt** in the finding's record:
   `**Fix-attempt:** <date> · <identity> · <one line: what changed>`
   `<identity>` is the short SHA of the batch's commit, or the literal `working-tree` when
   uncommitted. The status in the heading stays as it is. In `master-tracker.md`, the climb-sequence
   Status cell becomes `open · fix-attempted <YYYY-MM-DD> · verification due <date>` (🔴 7 days,
   🟡 14, 🟢 next release or 30 days); a `regressed` finding keeps that word in place of `open`.
   → "The Fix-attempt annotation", "Rollup handling"

7. **Stop and hand off.** Delete your marker. Report what was fixed, what tests were added, what was
   skipped and why, and what is still uncommitted. Offer verification at its real cost: a targeted
   re-check of this session's fixes, or a re-run of the changed domains, not another full audit. A
   new set starts only when the user asks ("keep going"). → "Stopping rule"

## Reference index

| Task | Load |
| ---- | ---- |
| Read before step 1: picking, staleness, re-verification, batching and parallel fixers, rollups, plan template, gated surfaces, fixer brief, Fix-attempt annotation, stopping checks | `references/fix-protocol.md` |

From craft-audit, when a step needs it:

- Record format, status words, fingerprint, marker: `craft-audit` → `references/workspace.md`
- Tracker layout (Status cell, Cross-cutting, Verification follow-up): `craft-audit` → `references/templates.md`
- Climb sequence and severity tiers: `craft-audit` → `references/prioritization.md`
- Staleness and targeted verification: `craft-audit` → `references/rerun.md`
