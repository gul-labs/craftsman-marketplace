# Synthesis protocol — validating findings and building the climb sequence

This is step 7 of the audit loop in `SKILL.md`, in full. Run these four stages in order, before
writing `master-tracker.md`. The ranking *philosophy* (tiers, persona voice, what "first" means)
lives in `prioritization.md`; this file is the mechanical procedure that feeds it.

## a. Collect and validate

Read every `audits/<scope>/<domain>/findings.md` from disk and work through the **Findings gate** in
`workspace.md` (section "Findings gate (mandatory, cannot be skipped)") for every file. You apply it
by reading the files; nothing ships with the plugin to run it for you, and it cannot be skipped.
Record each file's result: passing, or its failing lines and checks.

A file that fails any check is a **blocker** — do **not** synthesize from it and do **not** invent a
normalizer that accepts broken variants. Re-run that domain audit (prefer re-prompting the domain
subagent with the failed file plus the canonical template) or fix the file before continuing.
Path binding is part of that gate: shape-valid findings in the wrong file are blockers too — do not
re-home them during synthesis.

The second gate, the **Synthesis gate** below, runs after stage c and before `master-tracker.md`
is written.

### Remediation closure check

Before accepting any `open → fixed` transition that has a Fix-attempt or changed code since the
finding's last check, read that domain's `remediation-reviews.md`. Require a matching `cleared`
review record with diff provenance and the original invariant; a missing, `pending`, or
`follow-up-found` record blocks that transition rather than weakening the finding.

## b. Flatten

Build a single pooled list of all findings. For small audits (≤ 3 domain/scope pairs) do this
inline. For large audits, delegate to a synthesis agent with the full findings list pasted as input
— it flattens, deduplicates, and returns the ranked list; you write the tracker from that output.

## c. Deduplicate and reconcile

Apply steps 2–2c of `prioritization.md` — dedup/merge, cross-domain rollup, and cross-scope
same-resource merge. Write `dedup-map.md` before the tracker: exact-key groups, semantic candidates,
every reconciliation decision, and raw versus distinct eligible counts. A zero semantic-rollup
outcome requires an explicit review record.

### Synthesis gate (mandatory, cannot be skipped)

After `dedup-map.md` is written and before `master-tracker.md` is written, work through this
checklist by reading `.craftsman/dedup-map.md` and the findings files. It cannot be skipped because
the exact keys happened not to match.

1. **The map exists.** `.craftsman/dedup-map.md` (at the workspace root, next to `audits/`) is
   present. If it is missing, the gate fails here: semantic reconciliation cannot be assumed from
   the findings alone. Stop and write it.
2. **The summary line is there.** The map contains one line of the form
   `Raw eligible findings: <N> · Exact-key groups: <N> · Semantic candidates reviewed: <N> · Distinct eligible defects: <N>`
   with whole numbers (spacing around the colons and `·` may vary). If it is missing, the gate
   fails; checks 3–6 can't be run until it exists.
3. **The raw count is real.** Count the eligible findings across every `findings.md` anywhere under
   `audits/`. A finding is eligible when its heading line looks like
   `## <ID> · severity <🔴|🟡|🟢> · status open` or `… · status regressed`, with nothing after the
   status, and no line in its block (up to the next finding heading) is exactly
   `**Confidence:** unverified-from-repo` once surrounding spaces are trimmed. The `Raw eligible
   findings` number must equal that count.
4. **Both sections exist.** The map contains a `## Semantic reconciliation` heading and a
   `## Attestation` heading.
5. **A zero needs a reason.** If `Raw eligible findings` is more than 1 and `Semantic candidates
   reviewed` is 0, the map must contain the words `search basis` and, somewhere after them, the
   words `0 candidates after review` (as the Attestation template asks). Letter case doesn't
   matter.
6. **Every candidate has a decision.** If `Semantic candidates reviewed` is more than 0, count the
   table rows between `## Semantic reconciliation` and `## Attestation` — lines starting with `|`,
   not counting the `| --- |` divider row or the header row. There must be at least as many rows
   as candidates.

The gate checks only these six things. `Exact-key groups` and `Distinct eligible defects` must be
present in the summary line, but this gate does not recount them.

**Recording the result.** Note it as passing, or as `fail` with each check that failed (for check 3, both
the number in the map and the number you counted). **On failure**, do not write the tracker: fix
`dedup-map.md` (recount, add the missing section, attestation or decision rows) and run the gate
again.

## d. Rank and write

Sort 🔴 Tier 1 → 🟡 Tier 1 → 🔴 Tier 2 → 🟡 Tier 2 → 🟢, then write the master tracker. Keep
`unverified-from-repo` items out of ordinary distinct-defect totals and the climb sequence; surface
them under **Human verification required** instead.

After presenting the climb sequence to the user, tell them the fix path: to start fixing, invoke
`craft-fix` (or say "fix the findings" / "fix `<ID>`") — it works through the climb sequence with
their approval, and the next re-run of `craft-audit` verifies what actually got fixed.
