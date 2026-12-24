# Re-running an audit

A second audit tells the user what changed: what they fixed, what came back, what is new. This file
says how to find what is stale, when a finding may close, and how to compare without losing history.
The identity it matches on, the fingerprint, is defined in `workspace.md`.

**The rule behind everything here: not seen ≠ fixed.** A finding closes only when
this run re-checked that resource and the defect was gone. If the audit that looks for it did not run,
the finding stays `open`. Otherwise the user is told a hole is closed when nobody looked.

## Contents

- [Before you start](#before-you-start)
- [Part 1: what is stale](#part-1-what-is-stale)
- [Part 1.5: review the fix before closing](#part-15-review-the-fix-before-closing)
- [Part 2: compare finding by finding](#part-2-compare-finding-by-finding)
- [Delegated re-runs](#delegated-re-runs)
- [Smaller re-runs](#smaller-re-runs)
- [Fix attempts that are due](#fix-attempts-that-are-due)
- [Edge cases](#edge-cases)
- [The delta report](#the-delta-report)

---

## Before you start

1. Read `master-tracker.md`. If it has no climb sequence, the last run stopped early: finish it. Pairs
   already audited go through Part 1; ❔ Unaudited ones are first runs, unless item 2 finds their file.
   After a run that stopped early the rows and the climb sequence can be older than the files: go by
   each file's stamp (Part 1), not by its row. Step 8 writes every row again.
2. **Do step 1 of the audit loop now,** ignore check and marker included: the copy and the header changes
   below are writes, and another run may own the workspace. Then, before scheduling anything, settle
   each row that reads ❔ Unaudited from what is on disk, because a delegated run that stopped early
   leaves its rows unfilled (the counts command in `synthesis.md` lists every file):
   - no `findings.md`, or one that fails the findings gate: a first run (item 3 keeps the file);
   - a `findings.md` that passes the gate and has a coverage comment: it goes through Part 1 like any
     audited file, and what it did not reach is queued with whatever Part 1 finds stale, once for the
     pair ("An audit that stopped halfway", below);
   - one with no coverage comment whose `plan.md` is missing or has an item neither ticked nor
     skipped with a reason: the audit did not finish, so a first run. Compliance's accessibility item
     skipped because the ux findings did not exist yet is not a finished item: the pair is a first
     run, which reads them now or gets them in this run's follow-up (`delegation.md`, item 4);
   - any other `findings.md`: audited. It goes through Part 1 like the rest, and step 8 fills its row.

   The stopped run's "Seen outside this domain" lines were in its workers' replies and are gone. Say
   in the report that hand-offs between those pairs were not routed, unless every one of them is
   audited again in this run.
3. **Take a copy before writing.** Copy each `findings.md` and `remediation-reviews.md` you are about
   to update to `.craftsman/history/<YYYY-MM-DD-HHMM>/<scope>/<domain>/`. The workspace is git-ignored,
   so this copy is the only way back if a rewrite loses findings.
4. **Files from an older version** may say `driven by <domain>-craft` in the `Generated` line, and the
   comment under it may have an extra word before `coverage:`. Both are valid. After the copy, change
   them to `driven by craft-<domain>` and `<!-- coverage: … -->` and leave the rest of those lines
   alone, so that an area only partly checked still reads ❔ Incomplete.
5. Check for fix attempts that are due (below).

## Part 1: what is stale

Work out what changed since each file was stamped.

**1. List the changed files.**

```
git rev-parse --short HEAD
git status --porcelain
git diff --name-only <stamp-sha>
```

The changed set is the diff from the stamped commit to the **working tree**, plus the untracked files
in `git status`, plus any files the last run recorded as uncommitted. Leave out `.craftsman/`.
Comparing commits alone would miss a fix that was never committed.

**2. Decide for each file.**

| Stamp against current `HEAD` | What changed | Do |
| --- | --- | --- |
| Equal, clean tree, and the last run's tree was clean | nothing | Trust it. |
| Equal, uncommitted changes now or in the last run | those files | Treat them as the changed set and follow the Ancestor row below that fits them. |
| Ancestor | nothing in this scope | Keep it. Note "N commits behind, unchanged". |
| Ancestor | code in this scope | Re-run the domains it touches. Keep discovery if the stack is the same, but check the changed files against the N-A and partial rows of `applicability.md`: code alone can bring a domain in (a direct call to a model API, a first form or upload). |
| Ancestor | dependencies, framework or deploy config, config schema, CI | Regenerate `discovery.md` and `applicability.md` first, then re-run. |
| Commit is gone, or not an ancestor (rebase, other branch, shallow clone) | unknown | Re-discover and re-run every applicable pair, still comparing with the earlier findings. |
| `none (no git)` | unknown | Compare file modification dates with the stamp date. If unsure, re-run every applicable pair. Always compare findings by fingerprint. |

Test ancestry with `git merge-base --is-ancestor <sha> HEAD`, and existence with
`git cat-file -e <sha>^{commit}`.

**3. Widen the set where a change reaches further than its own folder.**

- **Shared code counts for every app that imports it.** If a changed file is in a workspace package,
  add each app that depends on the package (look for it in their `package.json`), for the domains the
  change touches.
- **A new app or a changed workspace manifest** (`pnpm-workspace.yaml`, `turbo.json`, `nx.json`, the
  `workspaces` field), or changed files under no known scope: regenerate discovery and applicability
  before anything else, so a new app is not skipped.
- **A new domain in the plugin.** Git cannot show that Craftsman itself was upgraded. If
  `applicability.md` lacks a row for any domain in the code table in `workspace.md`, regenerate it and
  add the missing pairs as first runs.

**4. Tell the user what you decided,** for example: "Your last audit is 40 commits old. 12 of the
changed files are in `apps/web`, including its dependencies, so I am re-running backend, security and
db there. Nothing changed in `packages/ui`, so its results are kept."

## Part 1.5: review the fix before closing

The old defect being gone does not show that the change was safe. A fix can open a different hole. Do
this for each `open` or `regressed` finding that looks closed and either has a Fix-attempt line or sits
in code that changed since its Last-checked.

1. **Find the change.**

   | Case | Review |
   | --- | --- |
   | The Fix-attempt names a SHA that exists | `<sha>^!`, then `<sha>..HEAD`; also `<last-checked>..HEAD` when available |
   | `working-tree`, still uncommitted | staged, unstaged and untracked changes against `HEAD` |
   | The SHA is gone (squash, rebase), or a `working-tree` fix has since been committed | `<last-checked>..HEAD`, limited to the files the finding and its Fix-attempt name |
   | No Fix-attempt, but the code changed | `<last-checked>..HEAD`; record `none — unrecorded remediation` |
   | No usable diff range (no git, shallow clone, `<last-checked>` gone) | nothing can clear it: record `pending` and what history would be needed |

   A commit range leaves out uncommitted work. In every row, also review the staged, unstaged and
   untracked changes to the code concerned.

   Current code alone cannot show what a change broke (a missing backfill, say), so a review without
   its range stays `pending`, as does one whose code or needed evidence could not be read.
2. **Follow it outward.** Name the property the finding was about, then trace the callers and other
   ways in that the change touches: routes, server actions, jobs, webhooks, data paths, tests. Do not
   stop at the cited line.
3. **Look harder at risky changes:** identity, roles, ownership or tenant checks; amounts, refunds,
   idempotency and payment state; migrations, backfills, constraints and deploy order; transactions,
   uniqueness, deletes and retries; consent and deletion of personal data. Load the domain skill that
   owns the area for that judgement. Check the unhappy paths too: denied, duplicate, expired, invalid,
   rolled back. Read the tests the fix changed, and run them or the project's relevant gate where you
   can, after reading what the script runs (`SKILL.md`, "Boundaries", says when to ask). A migration
   also needs forward application (on a disposable database), its effect on existing data, and its
   rollback or compatibility shown; evidence you cannot get, such as a production step, leaves the
   review `pending`. So does a 🔴 fix to access control, money or deletion with no repeatable
   test, whatever a manual check showed.
4. **Record it** in `remediation-reviews.md` (template in `workspace.md`). If the change caused another
   problem, write that as a finding before closing anything.

The finding becomes `fixed` only if the defect was looked for and is gone, the review is `cleared`, and
any Deployment-state is `active` or `not-applicable`.

## Part 2: compare finding by finding

1. Read the earlier `findings.md` and index it by fingerprint.
2. Audit the surface as if new, with the domain's **current** checklist. Use the earlier `class` and
   `resource` words for the same defect.
3. Set each status:

   | Earlier status | Seen now? | New status |
   | --- | --- | --- |
   | `open` | yes | `open` |
   | `open` | no, re-checked, review cleared if one was needed | `fixed` |
   | `open` | not re-checked, or its review is not cleared | `open` |
   | `regressed` | yes | `regressed` |
   | `regressed` | no, re-checked, review cleared if one was needed | `fixed` |
   | `regressed` | not re-checked, or its review is not cleared | `regressed` |
   | `fixed` (not merged) | yes | `regressed` |
   | `fixed` (not merged) | no, or not re-checked | `fixed` |
   | `fixed (merged into <ID>)` | yes | unchanged; count what you saw as a sighting of `<ID>` |
   | `fixed (merged into <ID>)` | no, or not re-checked | unchanged |
   | `wontfix (reason)` | yes | unchanged; mention it in the delta |
   | `wontfix (reason)` | no | unchanged; note "no longer observed" in the delta |
   | none | yes | `open`, with the next free number |

   One exception: a `wontfix` finding that lists several settings (`unconfirmed-dashboard-settings`,
   `human-checks`) goes back to `open` when you find a setting it does not list. Add the setting, and
   move the old reason into Technical so that what was confirmed stays confirmed.

   Every existing finding keeps its ID.
4. Update Last-checked on each finding you re-checked, and on no others. One whose required review is
   not `cleared` keeps its old stamp, so the next run still sees the changed code. If a fix did not
   hold, add the ` · did not hold (<date>)` suffix (`workspace.md`).
5. Update the file's `Generated` line only when the whole domain was audited.
6. Leave cross-domain merging to step 7 of the audit loop, which redoes it from scratch.

## Delegated re-runs

A subagent does not know this file. Add to each worker's message (the brief file stays as shipped; write what is long once to `<workspace>/rerun-brief.md` and name that path, or send it in full where workers cannot read files they were not sent):

- the path of the earlier `findings.md`;
- Part 2 above, copied verbatim, and Part 1.5 for any finding it wants to close, with the
  `remediation-reviews.md` template copied from `workspace.md` (the brief tells workers not to open
  that file);
- the instruction to load its domain skill first and use the current checklist. New checklist items
  run as first-time checks, and what they find is new.

When the file comes back, compare it with the copy in `history/`. Every earlier ID must still be there
with the same fingerprint (or a recorded rename), and every newly `fixed` finding that needed a review
must have a `cleared` one for its latest attempt. If not, restore the copy and send the audit out again.

## Smaller re-runs

**Named areas only** ("just re-check security"): do Parts 1 and 2 for those pairs. Report the rest as
not re-checked, and leave "Last full run" alone.

**Targeted verification** ("did my fixes hold"): re-check only the findings with Fix-attempt lines, or
the ones the user names, by looking directly at each resource. This takes minutes. Take the copy, do
Part 1.5, and set the status as in Part 2. Report closed ones as "verified fixed (targeted)". Then
run the findings gate on each file you changed and run steps 7 and 8 of the audit loop on
the files as they now are, so that the merge map, the rows, the climb sequence and the headline all
show a closed finding as closed.

- **Never change the file's `Generated` line in a targeted check.** It says that the whole domain was
  audited at that commit. Moving it would hide every other change since then from the next run.
- **The resource must still be there.** If it was removed, renamed or replaced (a route turned into a
  server action, say), do not close the finding, because the defect may have moved with it. Leave it as
  it is and report: "this code was replaced since the audit, so the whole area needs a re-run to follow
  the problem to its new home".

## Fix attempts that are due

At the start of a run, take the latest Fix-attempt line of each `open` or `regressed` finding, leave
out those marked `did not hold`, and work out when each is due (the periods are in `workspace.md`).
List them under "Verification follow-up" in the tracker. Check overdue ones first, 🔴 before the rest.
A due date prompts a check. It says nothing about whether the fix held.

## Edge cases

- **Renamed resource, same defect.** When a new sighting matches an earlier finding in scope, domain
  and class but not in resource, see whether the old resource still exists. If it was renamed or moved,
  keep the ID, update `resource`, and note "resource renamed `<old>` to `<new>`" in Technical.
- **Merge and split.** If two findings turn out to be one, keep the one the merge rule in
  `prioritization.md` allows (at least as severe, and `unverified-from-repo` only if the other is too),
  the lower ID where both qualify, and mark the other `fixed (merged into <ID>)`. Where neither
  qualifies, keep both. If one turns out to be two, the original keeps its ID and the new part
  gets the next number.
- **A domain now applies that did not before,** or a pair has a plan but no findings file: treat it as
  a first run and report it as "first audited", not as new defects.
- **A scope appears or disappears.** A new app is a first run. For a deleted one, or a domain that no
  longer applies, move its own domain folders (not those of a scope nested below it) from `audits/` to
  `history/<YYYY-MM-DD-HHMM>/`, so that its findings are kept but not counted, ranked or graded, and
  write `N-A (archived)` under Applies in its tracker rows. Do the same for one an earlier run marked
  archived and left under `audits/`. If it applies again later, move its latest folder back first and
  compare as usual, so that IDs and `wontfix` decisions carry on.
- **An audit that stopped halfway.** Update only the findings it reached. Keep the old `Generated`
  line, and add a comment under it: `<!-- coverage: checked routes A–E; F–H not reached -->`. If there
  was no earlier audit, stamp the file and add the same comment. Report the remainder as not
  re-checked and queue only that part. The area reads ❔ Incomplete until a run covers it and deletes
  the comment.
- **Severity changed on re-judgement.** Keep the ID, change the severity, and say so in the delta.

## The delta report

Write this into the tracker and lead the chat summary with it:

```
Delta since last run (<date · sha> to <date · sha>):
- ✅ 3 fixed (fix reviewed): apps-web-SEC-001, apps-web-BE-004, packages-ui-UX-003
- ↩ 1 regressed: apps-web-SEC-002 (fixed 2026-05-01, back in this run)
- ➕ 2 new: apps-web-OBS-005, apps-api-INFRA-002
- 🆕 1 area first audited: apps/web compliance
- ⏳ 1 fix review pending: apps-api-DB-003 (still open)
- ❔ 4 not re-checked: backend was not re-run for apps/admin
```

Always include the not re-checked line when any applicable audit did not run, with the reason.
