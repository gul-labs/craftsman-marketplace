# Delegation: running a large audit without filling this conversation

**3 (scope, domain) pairs or fewer run inline. More than 3 are delegated, one subagent per pair.** A
subagent keeps the skill text and file reading of its audit out of the main conversation, where a dozen
audits would crowd out the work. In return it starts cold, costs tokens of its own, and hands back only
its report. Below that number the trade is not worth it. If the harness has no subagents, run the pairs
one after another; the files on disk carry the state between them.

## Contents

- [Planning](#planning)
- [Waves](#waves)
- [The worker brief](#the-worker-brief)
- [When a worker returns](#when-a-worker-returns)

## Planning

Each audit writes its own `plan.md` as its first act (the worker brief says how): what `discovery.md`
shows for its domain, each invariant the domain owns, then the domain's checklist. This conversation
writes no plans for delegated audits and never holds every domain skill at once. For an inline audit,
write the plan yourself from the template in `workspace.md` when you load the domain skill. For
content or configuration, the plan names the contract, fixture, seed, generator or prompt that
governs it.

## Waves

Workers only read the project and write inside their own audit folder (`findings.md`, `plan.md`), so
they do not conflict. When the
session runs subagents without stopping for a permission prompt on each call (auto mode, or reads and
`.craftsman/` writes already allowed), start every domain's worker in one message: the audit then
takes as long as its slowest domain, not the sum of the waves. Otherwise run up to 4 at a time,
security, db and backend first, because more floods the user with prompts. On a stack the skills
handle unusually (the first worker's file fails the gate on format), put the correction in the message that
starts each of the rest; the brief file stays as shipped.

Use a worker that can write files. Some harnesses offer search-only subagents, and those cannot save
their findings.

## The worker brief

The brief is a file in this skill, `references/worker-brief.md`. Copy it and send each worker a few
lines. Typing the brief or the format out for every worker is slow (in a timed ten-domain run it took
longer than the audits themselves), and a retyped format can drift, which makes files fail the
findings gate.

1. Copy the format section and the brief into the workspace with one command, not by typing them out:
   `awk '/^## Canonical findings.md emission format/{f=1} f' <this skill's folder>/references/workspace.md > <workspace>/findings-format.md && cp <this skill's folder>/references/worker-brief.md <workspace>/worker-brief.md`
   With no shell, read that section (it runs to the end of the file) and the brief, and write each to
   the same place once.
2. Send each worker: "Read `<workspace>/worker-brief.md` and follow it with PROJECT=<absolute path of
   the project>, WORKSPACE=<absolute path of `.craftsman`>, DOMAIN=…, SCOPE=…, PATHS=…,
   DOMAINS=<every domain being audited for this scope>. Limits: <restrictions from the user or the
   project, such as spending limits or "the code (or the change under review) is not the user's", or
   none>."
   Add only what that one worker needs, such as a routed "Seen outside this domain" line.

Copy both files afresh on every run and leave the brief as shipped: what differs between runs and
between workers goes in the message. If workers cannot read files they were not sent, send the brief,
the format section and `discovery.md` in full.

For a re-run, add the items listed in `rerun.md`, "Delegated re-runs", to each worker's message.

## When a worker returns

1. Confirm the files exist, and run the findings gate on them (`findings-gate.md`).
2. Write no counts or grades into the tracker yet. Step 8 fills them from one run of the counts command
   (`synthesis.md`, "Counts for the tracker"), after the follow-up answers of item 5, because an answer
   can add a finding or change one. Until then a row reads ❔ Unaudited; the only row changes are the
   ones the discovery review causes (SKILL.md, step 5).
3. Do not check "Seen outside this domain" lines yourself: the domain that owns a line answers for it.
   When every worker has returned and the discovery review, if one ran, has answered (a worker that review adds
   returns first too), group the lines by owning domain (and by scope, where
   the audit has several) and send each owning worker its lines in one follow-up:

   ```
   Other audits saw these in your domain: <the lines, each with file, line and consequence>.
   For each, reply with one line: the ID of the finding in your file that already covers it; or add it
   as a finding (same format, next number) and name the new ID; or the reason it is not a finding,
   which you also write in your plan.md. Report nothing else, and no new "Seen outside" lines.
   ```

   Where workers run in waves, a line whose owner has not started yet goes, with the same request for
   one answer per line, in the message that starts that owner, and is left out of the follow-up; the
   shared brief file stays as it is. If the owning domain is N-A, check whether that verdict was
   right: if it stands, write the line and the reason under that domain in `applicability.md`; if not,
   the domain gets a worker and the line goes in the message that starts it; wait for that worker before
   sending the follow-ups, so that the lines it reports join them. On a re-run, a line for an applicable domain whose earlier audit is kept
   starts one worker for that domain with the standard message and this follow-up in place of a full
   audit: it reads the brief and format, then answers each line against its existing findings file and plan. A line for a domain the user left out of this audit goes in the
   report as seen and not audited. Do not write the finding yourself. Before the merge, each line is a finding in the owning domain, or has its
   reason written in that domain's `plan.md` (in `applicability.md` where the domain is N-A), or is
   one of those report lines (a line for a domain left out, or one that first appears in a follow-up
   answer: item 5).
4. Compliance's accessibility item reads `craft-ux`'s findings, which do not exist while both run. In
   the same round, send compliance that one item with the path of the ux findings file. Where ux was
   not audited there is nothing to send: compliance has recorded the item as skipped, as its skill says.
5. Send the follow-ups of items 3 and 4, and any correction from the discovery review, together, in one
   message, as calls that run in the background where the session has them. They run at the same
   time and there is one round: a follow-up answer cannot open another. A correction may still report a serious
   problem outside its domain; that line goes in the report as seen and not audited, as item 3 allows, and opens no round. Do not wait for them. Go
   straight on to stages a and b of step 7 (`synthesis.md`) for every file on disk and look for the
   merge candidates. An answer can only change its own domain's `findings.md` and `plan.md`: when it arrives, run
   the gate on that findings file again and replace that domain's findings in the pool with what the file
   now says (a severity, a confidence or a citation may have changed under the same ID), without
   starting over. Write `dedup-map.md` and the final tracker when the last answer is in.

**If a worker could not write files,** have it reply with the complete contents of each file in one
fenced block, save that text exactly, and run the gate. If the text arrives damaged (`&gt;` for `>`,
cut off), ask again. Do not repair it: guessing at damaged text puts wrong code into findings.
