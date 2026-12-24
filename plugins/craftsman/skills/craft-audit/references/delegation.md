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

Workers only read the project and write their own findings file, so they do not conflict. When the
session runs subagents without stopping for a permission prompt on each call (auto mode, or reads and
`.craftsman/` writes already allowed), start every domain's worker in one message: the audit then
takes as long as its slowest domain, not the sum of the waves. Otherwise run up to 4 at a time,
security, db and backend first, because more floods the user with prompts. On a stack the skills
handle unusually (the first worker's file fails the gate on format), fix the brief before starting
the rest.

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
   project, such as spending limits, or none>."
   Add only what that one worker needs, such as a routed "Seen outside this domain" line.

Copy both files afresh on every run and leave the brief as shipped: what differs between runs and
between workers goes in the message. If workers cannot read files they were not sent, send the brief
and the format section in full.

For a re-run, add the items listed in `rerun.md`, "Delegated re-runs", to each worker's message.

## When a worker returns

1. Confirm the files exist, and run the findings gate on them (`findings-gate.md`).
2. Update that pair's row in the tracker.
3. Take each "Seen outside this domain" line to the domain that owns it: into the message that starts
   its worker if it has not started (the shared brief file stays as it is), or back to it with the file and line if it finished without the finding. Do not write the
   finding yourself. If that domain is N-A, check whether that verdict was right. Before synthesis, each
   routed line is either a finding in the owning domain or has its reason for not being one written in
   that domain's `plan.md`.
4. Compliance's accessibility item reads `craft-ux`'s findings, which do not exist while both run. When
   both have returned, send compliance that one item with the path of the ux findings file. Do not wait
   idle for the answer: gate the other files, update their tracker rows and route their lines meanwhile,
   then gate the compliance file once it answers, before the merge.
5. Send the follow-ups of items 3 and 4, and any correction from the discovery review, together, in one
   message, when the last worker of the wave has returned: they run at the same time, so the round costs one worker's answer, not one per line. An
   answer starts a second round only if it names a new line for another domain. Do not wait idle for
   the answers: run the gate on the files no follow-up touches and pool their findings for step 7
   meanwhile, then gate and add each answered file before the merge.

**If a worker could not write files,** have it reply with the complete contents of each file in one
fenced block, save that text exactly, and run the gate. If the text arrives damaged (`&gt;` for `>`,
cut off), ask again. Do not repair it: guessing at damaged text puts wrong code into findings.
