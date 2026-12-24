---
name: craft-audit
description: >-
  Whole-project production-readiness audit. Use when the user wants the entire app or repo assessed,
  not one part: "is my app production-ready", "review my whole codebase", "take this from MVP to
  production", "I vibe-coded this with Lovable/Replit/Claude, what should I fix before launch", "what
  would a senior engineer fix in this project". Also for returning to an audit: "re-run the audit",
  "did my fixes hold", "where are we". It works out what the project is, runs the craft domain skills
  that apply (ux, frontend, backend, db, security, infra, observability, testing, lint, ai,
  compliance), and keeps a ranked, resumable list in `.craftsman/`. Fires even when no area is named.
  Does not fire for one page, file, endpoint, bug or feature, even when the user calls it
  "production-ready": that goes to the domain's craft skill. Fixing findings already recorded goes to
  craft-fix.
---

# Craftsman Audit: the production-readiness orchestrator

This skill looks at the whole project, decides which craft domains apply, plans an audit for each,
has the domain skills produce the findings, and turns the results into one ranked list the user can
work through over several sessions. The domain skills hold the standards and own each verdict. This
skill owns discovery, applicability, planning, ranking and tracking.

The user is usually a builder who shipped something that works in the demo and has no engineering
background. They have not seen your tool calls. Say what breaks and for whom, then the technical
name, then the fix. They need the few things to do first, not every true statement about the repo.

## Output contract

Everything the audit learns goes on disk in `.craftsman/`, at the root of the audited project:

| File | Holds | Format |
| --- | --- | --- |
| `discovery.md`, `applicability.md`, `README.md` | what the project is, which domains apply | `references/templates.md` |
| `audits/<scope>/<domain>/plan.md` | the checklist for one audit, with skipped items and why | `references/workspace.md` |
| `audits/<scope>/<domain>/findings.md` | the findings, in one exact format | `references/workspace.md`, "Canonical findings.md emission format" |
| `dedup-map.md`, `master-tracker.md` | how duplicates were merged; the climb sequence and grades | `references/templates.md` |

`<scope>` is `root` for a single app and the workspace path in a monorepo (`apps/web`). A finding
belongs in the file whose path matches its scope and domain. **Path binding** is checked before
ranking, and a finding in the wrong file goes back to the audit that wrote it.

Chat gets the short version: the overall grade, what holds it there, and the first 5 to 10 items.

## Boundaries

- This skill reads the project and writes only inside `.craftsman/`, plus one line in `.gitignore`.
  It does not change the project's code. `craft-fix` does that.
- Only a re-check by this skill can mark a finding `fixed`. A claim that something was fixed is not
  evidence that it was.
- Every finding cites what was seen. If the answer lives outside the repo (a dashboard, a hosting
  setting), record the gap and the check a person must make, and never state the answer.
- Never copy a secret's value into any file or message, not even partly masked. Cite the file, the
  line and the variable name. Do not open `.env` files to look.
- Audit the stack the project has. Recommend a tool only where something is missing.

**Ask the user first** before: auditing when the checkout is behind or has diverged from what ships;
taking over a workspace another run has claimed; reading repos or folders outside this project;
deleting or overwriting an existing `.craftsman/`. **No need to ask** to read or search the project,
run `git fetch`, write inside `.craftsman/`, add the ignore line, or run the project's own lint,
typecheck and test scripts after reading what they run. Ask before one that resets data, deploys or
calls a paid or external service. If the user says the code, or a change under review (a contributor's
pull request or branch), is not theirs, ask before running anything from it, config files included, and
otherwise only read; tell each worker which case applies.

A missing tool, a failed command or an absent file does not stop the audit. Work around it, record
what could not be checked, and continue.

## The audit loop

**After a context compaction, or when resuming an earlier session:** load this skill again, read
`.craftsman/master-tracker.md` to see where the run stopped (its rows are written in step 8, so until
then the counts command in `references/synthesis.md` shows which audits have written their file), and re-read the reference for the
current step before writing any file. Do not write findings from memory of the format.

Post one line in chat after discovery ("single Next.js app, early stage"), after applicability
("8 domains apply, 8 audits to run"), and as each domain audit returns ("security done: 4
findings, 2 critical, 3 audits left").

**0. Look for an earlier audit.** If `.craftsman/` exists, this is a re-run. Read
`references/rerun.md` before going further. It decides what is stale, how findings are compared, and
when one may close. Steps 2 to 5 then run only for what is stale, step 6 compares instead of
rewriting, and steps 7 and 8 always run, so grades are never carried over. If the user only wants to
know whether certain fixes held, use its targeted verification mode.

**1. Set up the workspace.** → `references/workspace.md`

- **If the user asked for no changes:** do steps 2 and 3 in chat only, without the `git fetch`. Say
  that the remote was not refreshed, what the project is, which domains apply, and the few most serious
  things already visible. Call it a preview, not an audit, and ask permission to create the workspace
  for the full run.
- **Every run, before any other write:** check for symbolic links, then claim the workspace by creating
  `.craftsman/.run-in-progress` with the command in `references/workspace.md`, "Concurrency marker",
  which fails if the marker is already there. If it fails, ask before taking over.
- **Fresh run:** tell the user in two or three sentences what will be audited, that results go in a
  git-ignored `.craftsman/` folder (they can choose to commit it), and that they will get a grade and
  a short ordered list. With the marker in place, add the ignore entry, confirm the ignore works, and
  write the `README.md`.
- **Re-run:** confirm `.craftsman` is still ignored and restore the entry if it is gone, unless the
  user chose to commit the folder.

**2. Discover what the project is.** → `references/discovery.md`, `references/quality.md`

First confirm that this checkout is what ships: fetch, then compare with the default branch (exact
commands in `references/discovery.md`). If it is behind or diverged, ask which tree to audit. No
remote is common and is not an error.

Then read the evidence and write `.craftsman/discovery.md` with a file citation for each claim: the
shape, the stack, the maturity level, the quality tooling, the capabilities, and the project's own
stated rules (invariants).

**3. Decide which domains apply.** → `references/discovery.md`, "Classifying which domains apply"

Mark every craft domain applies, partial or N-A in `.craftsman/applicability.md`, with evidence. Then
write the skeleton of `.craftsman/master-tracker.md`, one ❔ Unaudited row for each (scope, domain)
pair that applies. From here on, an interrupted run can be resumed.

Tell the user how many (scope, domain) audits this means. Above 8, offer a first round of security,
db, backend and infra only; with no one to ask, run them all.

**4. Leave the plans to the audits.** Each audit writes its own `plan.md` as it starts: the lines of
`discovery.md` that concern its domain (capabilities, and each invariant the domain owns as an item
covering all call sites), then the domain's checklist. Writing every plan here first delays all the
audits and repeats what `discovery.md` already says. Mirror the pairs in your task list.
→ `references/workspace.md`, `references/delegation.md`

**5. Have discovery reviewed** when there are more than 3 pairs, because a wrong stack or a missed
domain is repeated in every audit that follows. Run one review subagent with `discovery.md` and
`applicability.md`. It looks for a misidentified stack, a domain wrongly marked N-A or left out, and an
invariant given to the wrong domain. Do not wait for it: copy the worker brief and the format file that
step 6 needs, then start the review and step 6's workers together, in one message. When the review
answers, confirm by search any claim that something is missing before you accept it, and correct
`discovery.md` and `applicability.md`. A correction that changes what a started worker should check
goes to that worker with the other follow-ups (`references/delegation.md`, "When a worker returns"). A
domain the review adds gets its worker then, and a finding an earlier worker wrote for a defect that
domain owns is merged into the owner's in step 7 (`references/prioritization.md`, "Merging
duplicates"), so each defect still has one finding; one it removes is marked N-A and its audit folder
moves to `history/`, so its findings are not counted; either way add the pair's row to the tracker as ❔ Unaudited, or mark it N-A. Only a
misidentified stack restarts the workers. Where the session prompts for each subagent call, wait for the review first: it is cheaper than
approving workers twice.

**6. Run the domain audits.** → `references/delegation.md`

- **3 pairs or fewer:** run them inline. Load the domain skill, work through its checklist, write
  `findings.md`.
- **More than 3 pairs:** give each pair to its own subagent, all at once (with the review of step
  5) where the session does not prompt per call and otherwise in waves of 4. Copy the brief and the format into the workspace with one command and send each worker
  a few lines that point at them (`references/delegation.md`): do not type the brief out. A subagent costs tokens and starts cold, but it keeps a large audit
  from filling this conversation.
- Fill the tracker rows from the files, never from a worker's reply: the counts command in
  `references/synthesis.md` ("Counts for the tracker") prints every row's numbers. Inline, run it after
  each audit. In a delegated run the rows wait for step 8, when the follow-up answers are in and every
  file has passed the gate: an answer can add a finding or change one, an edit per worker is slow, and
  until then the files on disk are the record.
- What an audit reports as "seen outside this domain" goes to the domain that owns it. In a delegated
  run that domain's worker answers for each line, in one round, while you validate and pool the findings
  (`references/delegation.md`; the merge waits for the last answer, and a line that first appears in one of those answers opens no second round: it is reported as seen and not audited); inline, check it when you run that domain.

**7. Validate, merge and rank.** → `references/synthesis.md`

Read `references/synthesis.md` and run its stages in order. The findings gate
(`references/findings-gate.md`) runs on every file. Duplicates are merged and recorded in
`dedup-map.md`, which then goes through the synthesis gate. A file that fails goes back to its audit;
do not reshape bad output yourself. When a finding says something is missing altogether, take the
suggested default from `references/recommended-stack.md`. The step ends with an ordered list in hand:
🔴 (Tier 1 before Tier 2), then 🟡 Tier 1, 🟡 Tier 2, 🟢. → `references/prioritization.md`

**8. Finish the tracker and tell the user.** → `references/templates.md`, "`master-tracker.md`"

1. Run the counts command on the final files and write every Audit status row and grade from it.
   Then fill in the climb sequence, the cross-cutting table and the human checks. Grades are
   computed from the findings files, never chosen. The overall grade is the worst surface, in the
   order 🔴 Blocked, 🟡 At risk, ❔ Unaudited or Incomplete (partly checked), ⚪ Unconfirmed, 🟢 Solid; an open
   eligible 🔴 or 🟡 in an ❔ Incomplete area still makes the whole 🔴 or 🟡. On a re-run, add the delta.
2. Run the tracker check in `references/synthesis.md`.
3. Present the result as `references/prioritization.md` ("How much to surface at once") describes.
   End with the way forward: "fix the findings" or "fix `<ID>`" starts `craft-fix`, which asks before
   it changes anything, and re-running this audit confirms what was really fixed.
4. Delete `.craftsman/.run-in-progress`. If the run stops before this point, leave the marker.

## Reference index

| When | Read |
| --- | --- |
| Step 0, when `.craftsman/` exists: what is stale, comparing findings, reviewing fixes, targeted checks, the delta report | `references/rerun.md` |
| Steps 1, 4 and 6, before writing any file under `audits/`: layout, marker, stamps, finding identity, the findings format | `references/workspace.md` |
| Steps 1 to 3 and 7 to 8, before writing a file at the top of `.craftsman/`: README, discovery, applicability, dedup map, tracker and grade rules | `references/templates.md` |
| Steps 2 and 3: what ships, evidence to read, project shape, scopes, maturity, which domains apply | `references/discovery.md` |
| Step 2: lint, typecheck, hook and CI-gate evidence, and which domain owns each | `references/quality.md` |
| Steps 4 and 6: inline or delegated, waves, the worker brief | `references/delegation.md` |
| Step 6: the brief every worker reads, copied into the workspace as it is | `references/worker-brief.md` |
| Step 7: the order of work, the synthesis gate, the tracker check | `references/synthesis.md` |
| Step 7: the check every `findings.md` must meet | `references/findings-gate.md` |
| Steps 7 and 8: severity, tiers, merging duplicates, ranking, what to say in chat | `references/prioritization.md` |
| Step 7, when a finding says something is missing: a default to suggest | `references/recommended-stack.md` |

The domain audits come from the sibling skills: `craft-ux`, `craft-frontend`, `craft-backend`,
`craft-db`, `craft-security`, `craft-infra`, `craft-observability`, `craft-testing`, `craft-lint`,
`craft-ai` and `craft-compliance`.
