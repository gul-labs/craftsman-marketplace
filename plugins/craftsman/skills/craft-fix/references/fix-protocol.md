# Fix Protocol — the fix workflow in depth

The method behind the loop in `SKILL.md`. It covers the fix workflow only: the finding record format,
the fingerprint and the status words are defined in `craft-audit` → `references/workspace.md`.

## Contents

- [What one invocation covers](#what-one-invocation-covers)
- [Precheck and concurrency](#precheck-and-concurrency)
- [Staleness](#staleness)
- [Parsing the invocation](#parsing-the-invocation)
- [Fingerprint re-verification](#fingerprint-re-verification)
- [Source-of-truth consistency](#source-of-truth-consistency)
- [Batching by surface](#batching-by-surface)
- [Rollup handling](#rollup-handling)
- [Plan-first gate](#plan-first-gate)
- [Gated surfaces](#gated-surfaces)
- [Executing a batch](#executing-a-batch)
- [Delegating a batch](#delegating-a-batch)
- [The Fix-attempt annotation](#the-fix-attempt-annotation)
- [Stopping rule](#stopping-rule)

---

## What one invocation covers

One invocation executes one approved pick-set: everything the user approved at step 3, surface-batch
by surface-batch. If the approved set spans three separate surfaces, all three land in this
invocation. It ends when the approved set is finished, not when the first batch is.

---

## Precheck and concurrency

An existing `.craftsman/.run-in-progress` means an audit or another fix session may still be writing
findings and the tracker. Change nothing until the user has confirmed that run is abandoned, then
replace its marker with your own; two runs do not write at once.

This skill claims the workspace too, so that an audit does not start under it. Give the marker a session
label unique to this run, and claim it with a create that fails if the file is already there:

```
(set -C; printf '%s\n' 'craft-fix <date> <time> <label> <step>' > .craftsman/.run-in-progress)
```

If the create fails, another run holds the workspace, even if you saw no marker a moment ago: ask before
taking over, and replace the marker only after the user's yes. Read it before each refresh and before
deleting it. If the label is not yours, another run has taken over (for example while this one waited
for approval): stop, write nothing more to `.craftsman/`, leave that marker alone and tell the user.

When the user accepts a `craft-audit` re-check or re-run partway through, delete your marker first,
because the audit claims the workspace itself. Afterwards claim it again and re-read the tracker, which
the audit may have changed.

Delete your marker when the run finishes, including when the user approves nothing. An
interrupted run leaves it behind, and the next session asks about it. Spec: `craft-audit` →
`references/workspace.md` § Concurrency marker.

---

## Staleness

Each workspace artifact carries a `> Generated: <date> · commit <sha>` stamp. Take the stamp of the
`findings.md` files the picks come from and list what changed since, uncommitted work included,
because an earlier session may have fixed things without committing:

- `git diff --name-only <stamped-sha>` compares the stamp with the working tree.
- `git status --porcelain` adds the untracked files.
- Add any files `discovery.md` lists under "plus uncommitted changes": the audit read those versions,
  and if they were reverted since, neither command shows it.

| Result | Do |
| ------ | -- |
| No changed file touches the scopes of the findings in play | Proceed. Being many commits behind is not by itself a reason to stop. |
| Changed files touch those scopes | Recommend a `craft-audit` re-run first. If the user declines, proceed and say so in the stop summary. |
| The stamped commit is missing or not an ancestor of `HEAD` | Staleness cannot be scoped. Say so and recommend a re-run. |
| No git (`commit none`) | Only the date is available. Say so; re-verification is the protection for each pick. |

---

## Parsing the invocation

**Waiting for verification** means a fix was recorded and no audit has judged it: the climb-sequence
Status cell says `fix-attempted`, or the newest `Fix-attempt` line has no ` · did not hold` suffix
and is dated on or after `Last-checked`. The exception: when the latest entry in
`remediation-reviews.md` is `follow-up-found` and reviews that newest `Fix-attempt`, the finding is
eligible again, with the review as input. A review of an earlier attempt does not count. **Eligible**
means status `open` or `regressed` and not waiting.

Three shapes, in priority order:

1. **A finding ID** (`SEC-003`, `root-SEC-003`, `apps-web-SEC-001`) resolves to exactly one record.
   Users often type the bare suffix while tracker labels carry a scope prefix:
   - One label ends in that suffix: use it.
   - Several do (`apps-web-SEC-003` and `packages-api-SEC-003`): list them with their scopes and ask.
   - None does (a typo such as `SEC-33`): say so and list that domain's open IDs. A near match is not
     the finding the user named, so do not substitute it.
2. **A domain name** ("fix the db issues", "fix the compliance findings"): the first 10 eligible
   findings of that domain across the applicable scopes, in tracker order. If more remain, say
   "10 shown, N more remain — say 'keep going' for the next ten." A longer list is too much to review
   at the approval step.
3. **Nothing named** ("fix the findings", "work through the audit", "start the climb"): the first 5
   eligible rows of the master tracker's climb sequence, top to bottom.

"Keep going" takes the next eligible rows, leaving out those already attempted, dropped or declined
in this session.

The climb sequence already encodes severity and sequencing, so do not re-sort it by file proximity or
easy wins. A row leaves the pick only for a stated reason: waiting for verification, or no longer
observable. Either way, report it. For shapes 2 and 3, take the next eligible row (for a domain, from
that domain). A finding the user named by ID is not replaced with another: say why it dropped out and,
if it is waiting, offer the targeted re-check.

A finding listed under the tracker's **Human verification required** (`unverified-from-repo`) is not
in the climb sequence. If the user names one, say which check a person has to make; change code only
if there is a repo gap to close.

---

## Fingerprint re-verification

Before presenting a candidate, check it against the current tree:

1. Read its `**Fingerprint:**` line (`scope`, `domain`, `class`, `resource`) and the `file:line` in
   its `**Technical:**` line.
2. Open the file, or search for the resource if the line has moved, and confirm the same class of
   problem is still observable on the same resource.
3. **Match:** proceed. Line drift alone does not disqualify; `resource` is the anchor.
4. **No match** (resource gone or renamed beyond recognition, or the defect class no longer applies):
   drop it and say "`root-SEC-003` looks already fixed or the code has moved on — will be confirmed
   at the next `craft-audit` re-run, not marking it fixed here." Add one note under the record in
   `findings.md`: `> re-verified <date>: not observed — pending audit confirmation`. Status stays as
   it is, and the note is not a `Fix-attempt` line (no SHA, no claim of resolution).
5. **Partial drift** (same resource, different mechanism, such as a REST route that became a server
   action): proceed, and say where the change will now land.
6. **A prior `Fix-attempt` exists and the defect is still there:** tell the user the earlier attempt
   did not hold, whether or not an audit has added the ` · did not hold` suffix yet. The new fix
   differs from or extends the recorded approach. The suffix itself is the audit's to write.

Do this even when the workspace looks current: a few commits can remove a defect without making the
workspace look stale.

---

## Source-of-truth consistency

When a finding changes user-visible content, configuration, generated output, policy text or a
prompt, repairing the rendered file alone can leave the defect able to return. Before editing, trace
what governs it (design or product contract, fixture, seed, content generator, template, prompt,
schema default, build transform) and name it in the plan.

After the change, inspect what that source can regenerate and run the narrowest relevant generator or
test, after reading what it runs and asking where "Baseline" below says to. If the governing source is
unknown or cannot be checked, the fix is not finished; say so. Note the source and the downstream
evidence in the `Fix-attempt` line, where the audit's review will find it. A direct defect in
hand-written code needs none of this.

Where a finding says a stated claim (privacy policy, terms, a success message) does not match the
code, whether to change the code or the claim is the user's decision: present both. The method is in
`craft-compliance` → `references/claim-verification.md`.

---

## Batching by surface

A surface is the set of files and routes a fix will touch. Group the approved picks by surface, not
by severity or order:

- Two findings on `app/api/invoices/[id]/route.ts` make one batch and one diff, even from different
  domains (a security IDOR and a backend validation gap on the same route).
- Findings on disjoint files (the invoices route and the logging setup) are separate batches.

---

## Rollup handling

The tracker's "Cross-cutting" section records one real defect that appears as findings in several
domains. Check it before batching.

- Fix it once, at the canonical owner named in the rollup row.
- Add the `Fix-attempt` line to the canonical record and to every record rolled up under it.
- Update only the canonical owner's climb-sequence row; rolled-up children have none.
- If the user names a rolled-up child ("fix SEC-002" where it is rolled up under `DB-001`), say which
  record owns the fix and why before proceeding: "`SEC-002` is the same defect as `DB-001`, missing
  RLS; `db` owns the fix, so I'll fix it there and annotate both."

---

## Plan-first gate

These need a short plan the user confirms before any edit, because a wrong fix here turns into an
incident:

- 🔴 findings touching auth, migrations or data handling.
- At any severity: changes to how data is deleted, how consent is recorded or honoured, or what
  marketing messages are sent. A wrong fix creates the exposure it was meant to remove.
- Payment, checkout, subscription and billing code, identity and tenant isolation, and PHI/PII
  handling.

The plan may go in the same message as the pick list.

```
Fix plan: <ID> — <one-line what breaks>
Change: <the specific code or schema change, named files>
Risk: <what could go wrong, e.g. "migration is additive, no backfill" or
       "existing rows without org_id need a backfill">
Test: <the regression test that will prove it>
Rollback: <revert the commit, reverse this batch's edits, down-migration or feature flag>
Proceed? (waiting for confirmation)
```

Writing a migration file is part of the edit. Running it against a real database, or running a
backfill or cleanup that deletes data, needs its own yes. Other mechanical 🟡/🟢 fixes (a validation
schema, a loading state, a version range) go straight to execution once the batch is approved.

---

## Gated surfaces

A gated surface is one the project has declared off limits to autonomous fixing. Sources, in order of
precedence: `.craftsman/gated-surfaces.md`, a statement in the project's `CLAUDE.md`/`AGENTS.md`/
README, or the user saying so in chat. Nothing declared means only the plan-first gate applies; no
setup is required.

A finding whose file matches is not fixed with the batch, at any severity and even after the batch is
approved. Present the finding, risk, test plan and rollback plan, then stop. It is edited only after
the owner explicitly approves that change, by name. A review the declaration asks for comes on top:
one that was only requested, or finished without approval, is not approval.

A one-line diff is not a low-risk diff. A real case: the top finding on a payments repo was to add the
missing `await` on a webhook signature check. Applied naively, it activates a verification path that
had been dormant since it was written; if the derived `notificationUrl` does not byte-match the URL
configured at the provider, every real webhook now returns 401 and subscription renewals stop
silently.

An example `.craftsman/gated-surfaces.md`, a glob and a reason per entry (any similar shape works):

```
app/api/webhooks/**       reason: payment webhook signature enforcement, do not touch without review
lib/billing/**            reason: billing math, human-approved changes only
```

---

## Executing a batch

**Baseline.** Before the first edit, run the project's own test, lint and typecheck scripts after
reading what they run, and note what already fails, so an old failure is neither blamed on the fix nor
allowed to hide one. Ask before a script or generator that resets data, deploys, or reaches a real
database or a paid or external service. If the user says the code, or a change under review (a
contributor's pull request or branch), is not theirs, ask before running anything from it, config files
included. If a script cannot run (missing tool, unavailable service), record that and carry on;
installing something to make it run needs approval.

**Order.** Each step depends on the one before:

1. Code change and a repeatable regression test. With no test runner, propose the smallest one the
   stack supports as part of the first fix, and ask. Only if the owner declines: check by hand, and
   write in the `Fix-attempt` line that no repeatable test exists and why. A manual check is not
   equivalent to a test, so do not report it as one. A 🔴 fix to access control, money or deletion is
   still applied, but not recorded as verified: its remediation review stays `pending` for that reason.
2. Run the same scripts.
3. Commit, if the user said yes.
4. Append the `Fix-attempt` line.

**If the check fails.**

- Caused by this change: fix it within the batch, or undo this batch's edits. Undo by reversing the
  lines this batch wrote and removing files it created. Restoring whole files, resetting or stashing
  would also discard the user's other work. No `Fix-attempt` line is written for a fix that fails its
  own test.
- Already failing before the change: say so, confirm the new test succeeds and nothing new fails, and
  continue.

**Committing.** Ask before each commit, or once for all the batches in this set. Run
`git diff --cached --name-only` first: a plain `git commit` also takes whatever the user had already
staged. Add the batch's new files, then commit by path, each path in single quotes:

```
git --literal-pathspecs add -- '<new file>'
git --literal-pathspecs commit -m "…" -- '<batch file>' '<batch file>'
```

This leaves other staged work staged and out of the commit. Without `--literal-pathspecs`, git reads
`[id]` as a pattern even inside quotes: `app/[id]/page.tsx` also commits changes in `app/i/page.tsx`.

A commit by path takes the working copy and replaces any version the user had staged. If a batch file
is in the staged list, do not commit it until the user has committed their staged version or agreed to
that. If one of the batch's files holds the user's earlier uncommitted changes, say so when asking,
because the commit takes those too. Name the findings in the message
(`fix: scope invoice query to org (root-SEC-001)`), so history and workspace point at each other.

---

## Delegating a batch

Fixing in the main session is the default. A subagent keeps a large batch out of the main context,
but it starts cold, costs tokens and returns only its report. It is worth it for several disjoint
batches, or a mechanical, well-specified fix, which a cheaper model can do where the harness allows.
Fixes behind the plan-first gate stay in the main session, since they turn on tradeoffs a brief cannot
settle in advance.

Parallel fixers need pairwise disjoint file sets; two writers on one file silently lose an edit, so
merge batches that share a file. Run the check after all of them have returned.

The brief carries:

1. **Goal:** make the described defect stop being true, with a regression test.
2. **The finding record, verbatim,** from its `##` heading through any `Fix-attempt` lines. If an
   earlier attempt did not hold, say so and require a different or extended approach.
3. **Reference paths** that the record's `Fix:` line points to; the subagent reads them itself.
4. **Scope:** the files this batch may touch. Anything else is reported, not edited.
5. **Repo conventions:** test framework, test and lint commands, and style notes that would otherwise
   cause a reformat.
6. **Restrictions:** minimal diff, surrounding style, no drive-by refactors; no commit or push, new
   dependency, migration against a real database, data deletion, production change, or writing in
   `.craftsman/`. Read what a script runs before running it; report, do not run, one that resets data,
   deploys, or reaches a real database or a paid or external service. If the code, or a change under review
   (a contributor's pull request or branch), is not the user's, say so and name what they approved
   running; the subagent runs nothing else from it.
7. **Done and report:** files changed, test added and its result, anything unresolved, and any serious
   problem seen outside the scope (file and line). It re-checks only the fingerprint it was given.

Leave the rest of the workspace, the tracker and other findings out of the brief; they invite scope
creep and second-guessing severity.

---

## The Fix-attempt annotation

```
**Fix-attempt:** <date> · <identity> · <one-line what changed>
```

It goes at the end of the finding's record, after `Last-checked` and any `Confidence`,
`Deployment-state` or earlier `Fix-attempt` lines. Earlier lines are the repair history; keep them.
The full grammar is in `craft-audit` → `references/workspace.md`.

| Situation | Identity |
| --------- | -------- |
| A commit landed for this batch | Its short SHA |
| No commit, or the user declined | The literal `working-tree` |

The pre-change `HEAD` SHA would claim the fix lives where it does not. If the work is committed later,
updating `working-tree` to the new SHA or leaving it are both fine.

Say in the line what a reader cannot see from the code: a missing test (why, and what was checked by
hand), or a change that is not live yet (unapplied migration, flag off). Example:

```
**Last-checked:** 2026-06-19 · a1b2c3d
**Fix-attempt:** 2026-06-24 · working-tree · scoped invoice query to the caller's org; no repeatable test (owner declined a test runner); checked by hand once: org B gets 404 on org A's invoice
```

The heading keeps its status and `Last-checked` stays untouched. Only a `craft-audit` re-run that
looks for the defect again and clears its review of the diff may set `fixed`
(`craft-audit` → `references/rerun.md`, "not seen ≠ fixed").

In the tracker, the canonical owner's climb-sequence Status cell reads
`open · fix-attempted <YYYY-MM-DD> · verification due <date>`: 7 days for 🔴, 14 for 🟡, next release
or 30 days for 🟢. It is display only; counts and grades treat the finding as before. A `regressed`
finding keeps that word in place of `open`.

---

## Stopping rule

Finish every batch in the approved set, then stop. A new pick-set starts only when the user asks,
even if their first request covered more than was approved; this keeps each run reviewable and the
approval meaningful.

Before reporting, confirm:

- each fixed finding has its `Fix-attempt` line and tracker cell, and no heading status or
  `Last-checked` changed;
- every dropped, skipped, declined or gated pick has a reason;
- the diff holds nothing beyond the approved findings;
- the `.run-in-progress` marker this run wrote is deleted.

Then report what was fixed, the tests added, what was skipped and why, and any check that could not
run. If work is still uncommitted, say so and offer once to commit it. Finally offer verification:
`craft-audit` can re-check just the findings with this session's `Fix-attempt` lines, reviewing their
diffs, or re-run only the domains whose files changed. That is not another full audit.
