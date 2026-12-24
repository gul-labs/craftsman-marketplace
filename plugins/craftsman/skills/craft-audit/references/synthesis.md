# Synthesis: from findings files to an ordered list

Step 7 of the audit loop, in order. It ends with a ranked list in hand. Step 8 writes the list and the
grades into the tracker. How to rank and merge is in `prioritization.md`; this file is the sequence and
the checks.

## Contents

- [a. Validate](#a-validate)
- [b. Collect](#b-collect)
- [c. Merge and record](#c-merge-and-record)
- [d. Rank](#d-rank)
- [Counts for the tracker](#counts-for-the-tracker)
- [Tracker check](#tracker-check)

## a. Validate

Run the findings gate (`findings-gate.md`) on every `audits/<scope>/<domain>/findings.md`. Do not build
on a file that fails: send it back, then check again.

**On a re-run,** also check every finding that moved to `fixed`. If it has a Fix-attempt line, or its
code changed since it was last checked, `remediation-reviews.md` in the same folder must hold a
`cleared` review of this remediation: it quotes the latest Fix-attempt line (or
`none — unrecorded remediation`) and records the invariant and a diff provenance that covers the
change being closed. Clearance of an earlier attempt does not count. If the record is missing, does
not match or says anything else, the finding stays as it was.

## b. Collect

Pool all findings with their scope, domain, severity, status, confidence and cited evidence. One
command lists every finding with what merging and ranking need, wrapped lines included:

```
find .craftsman/audits -name findings.md -exec awk 'FNR==1{print "== " FILENAME; p=0} /^## |^\*\*/{p=0} /^## |^\*\*(What breaks|Technical|Fingerprint|Confidence)/{p=1} p' {} +
```

Work from that list (run it per scope if the output is cut off). Open a findings file only to compare
the fixes of two merge candidates or to quote a finding in the report: reading every file again costs
time and adds nothing else. For a very large
audit the pooling can go to one subagent that returns the merge candidates and a ranked list. You
check its decisions and write the results.

## c. Merge and record

Merge duplicates as described in `prioritization.md`, "Merging duplicates", and write `dedup-map.md`
from the template in `templates.md`. Then run the synthesis gate.

### Synthesis gate

It exists because "no duplicates" is easy to claim and hard to notice when wrong. Check
`.craftsman/dedup-map.md` against the findings files:

1. **The map exists.**
2. **It has the summary line:** `Raw eligible findings: <N> · Exact-key groups: <N> · Semantic
   candidates reviewed: <N> · Distinct eligible defects: <N>`, on one line, with whole numbers.
3. **The raw number is right.** It equals the count of finding headings across all `findings.md` files
   whose status is exactly `open` or `regressed`, leaving out findings whose Confidence value is
   `unverified-from-repo`: the sum of the `eligible` numbers the counts command below prints.
4. **It has both sections,** `## Semantic reconciliation` and `## Attestation`.
5. **A zero is explained.** If there is more than one raw finding and no candidate was reviewed, the
   attestation says what the search basis was, followed by the words `0 candidates after review`.
6. **Every candidate has a decision.** The Semantic reconciliation table has at least as many rows as
   the candidate count, and each row fills all four columns.

The gate does not recount the exact-key groups or the distinct total. Check those yourself. If the gate
fails, correct the map and check again. Until then, do not fill in the climb sequence or the overall
grade.

## d. Rank

Put the merged list in the order given in `prioritization.md`, "The order": 🔴 (Tier 1 before Tier 2),
🟡 Tier 1, 🟡 Tier 2, 🟢. Set the `unverified-from-repo` findings aside for "Human verification
required". Go to step 8.

## Counts for the tracker

The Audit status rows are computed from the findings files, not typed from a worker's reply. One
command prints a line for each file:

```
find .craftsman/audits -name findings.md -exec awk 'function close_finding(){ if (s=="open"||s=="regressed") { if (v!="🔴"&&v!="🟡"&&v!="🟢") odd++; else if (u) h[v]++; else e[v]++ } else if (s!=""&&s!~/^(fixed|wontfix)/) odd++; s="" } { sub(/\r$/,"") } /^ ? ? ?(```|~~~)/{ fence=!fence; next } tolower($0) ~ /<!--.*coverage/{ c=1 } fence{ next } /^## /{ close_finding(); split($0,a," · "); v=a[2]; sub(/^severity /,"",v); s=a[3]; sub(/^status /,"",s); u=0 } /^[ \t]*\*\*Confidence:\*\*/{ if (index($0,"unverified-from-repo")) u=1 } END{ close_finding(); printf "%s | eligible %d | open 🔴/🟡/🟢 %d / %d / %d | human checks 🔴/🟡/🟢 %d / %d / %d%s%s\n", FILENAME, e["🔴"]+e["🟡"]+e["🟢"], e["🔴"], e["🟡"], e["🟢"], h["🔴"], h["🟡"], h["🟢"], (c ? " | coverage comment: ❔ Incomplete" : ""), (odd ? " | " odd " heading(s) not counted: read the file" : "") }' {} \;
```|~~~)/{ fence=!fence; next } tolower($0) ~ /<!--.*coverage/{ c=1 } fence{ next } /^## /{ close_finding(); split($0,a," · "); v=a[2]; sub(/^severity /,"",v); s=a[3]; sub(/^status /,"",s); u=0 } /^[ \t]*\*\*Confidence:\*\*/{ x=$0; sub(/^[ \t]*\*\*Confidence:\*\*[ \t]*/,"",x); sub(/[ \t]+$/,"",x); if (x=="unverified-from-repo") u=1 } END{ close_finding(); printf "%s | eligible %d | open 🔴/🟡/🟢 %d / %d / %d | human checks 🔴/🟡/🟢 %d / %d / %d%s\n", FILENAME, e["🔴"]+e["🟡"]+e["🟢"], e["🔴"], e["🟡"], e["🟢"], h["🔴"], h["🟡"], h["🟢"], (c ? " | coverage comment: ❔ Incomplete" : "") }' {} \;
```

Each line gives the file, the number of eligible findings (`open` or `regressed`, with a Confidence
value other than `unverified-from-repo`), those split by severity, and the open human checks by
severity. Fenced code is skipped, so a quoted label or heading counts for nothing. "coverage comment"
means the file is ❔ Incomplete: any comment that speaks of coverage counts, the older form with a word
before `coverage:` included, and one quoted inside evidence too, because the safe reading of an odd
one is "not finished". "heading(s) not counted" means a finding whose severity or status the command
could not read: open the file and settle it before writing the row. Apply the grade rules in
`templates.md` to these numbers. The numbers mean nothing for a file that fails the findings gate, so
run the gate first.

The other cells of a row come from elsewhere: Applies from `applicability.md`, Plan from whether the
pair's `plan.md` exists, Last run from the date in the file's `> Generated` line, and what an
❔ Incomplete area did not cover from its coverage comment.

Run it in step 8 on the final files (in an inline run, also after each audit), for the tracker check
below, after a targeted re-check changes a status (`rerun.md`), and to see what is on disk when
resuming.

## Tracker check

Run this in step 8, after writing `master-tracker.md` and before telling the user anything. A grade that
disagrees with the findings is the most damaging mistake this audit can make.

1. Each row of the Audit status table shows the grade that the rules in `templates.md` give for that
   `findings.md`, and its counts match the file: run the counts command again and compare. A row reads N-A only if `applicability.md` says so and
   its file has no open finding; an `N-A (archived)` row (`rerun.md`) needs no `applicability.md` row.
   Every scope in `discovery.md` has a verdict for all 11 domains, and an N-A domain has no graded row.
2. Every applicable (scope, domain) without a `findings.md` reads ❔ Unaudited, and one whose file has
   a `<!-- coverage: ... -->` line reads ❔ Incomplete.
3. The overall grade is the worst one in the table, in the order 🔴, 🟡, ❔, ⚪, 🟢, counting the open
   findings of ❔ Incomplete areas too.
4. The climb sequence has one row per distinct eligible defect, and no `unverified-from-repo` finding.
   Every other eligible finding is named, with one that is on it, in a `roll up` row of `dedup-map.md`.
5. Every open `unverified-from-repo` finding is listed under "Human verification required".
