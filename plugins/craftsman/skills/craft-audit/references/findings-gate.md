# Findings gate: the check every `findings.md` must meet

Run this in step 7, before merging anything, and on each file as its audit returns in step 6. Re-runs
match findings by exact text, so a malformed file loses history without any error showing. Check every
file, not a sample. The format itself is in `workspace.md`, "Canonical findings.md emission format".

## Contents

- [Step 1: search](#step-1-search)
- [Step 2: read](#step-2-read)
- [Files the search cannot judge](#files-the-search-cannot-judge)
- [Result and failure](#result-and-failure)

---

## Step 1: search

Run these from the project root. They only read.

```
grep -rnE '^## ' .craftsman/audits --include=findings.md | grep -vE ':## [A-Za-z0-9][A-Za-z0-9-]*-(UX|FE|BE|DB|SEC|INFRA|OBS|TEST|LINT|AI|COMP)-[0-9]{3} · severity (🔴|🟡|🟢) · status (open|fixed|regressed|wontfix \(.+\)|fixed \(merged into .+\))$'
grep -rnE '^[[:space:]>*+0-9.-]*#{1,6} .*(severity *(🔴|🟡|🟢)|status +(open|fixed|regressed|wontfix)|-(UX|FE|BE|DB|SEC|INFRA|OBS|TEST|LINT|AI|COMP)-[0-9]{3})' .craftsman/audits --include=findings.md | grep -vE '^[^:]+:[0-9]+:## '
grep -rnE '^- +\*\*(Severity|Status):\*\*' .craftsman/audits --include=findings.md
grep -rcE '^## ' .craftsman/audits --include=findings.md
grep -rhoE '^\*\*[^*]+:\*\*' .craftsman/audits --include=findings.md | sort | uniq -c
```

1. The first command lists headings that break the grammar. It must print nothing.
2. The second lists findings hidden under another heading level, a quote mark or a list marker. It
   must print nothing. (A finding title underlined with `===` or `---` is the same fault. Watch for
   it when you read the file.)
3. The third lists severity or status repeated as a bullet. It must print nothing.
4. The fourth counts the findings in each file.
5. The last counts each label. The five required labels must all have the same count, equal to the
   total from the fourth command. No label may appear outside the eight in the format.

If no search tool is available, check the same five points by reading.

## Step 2: read

For each file, confirm what a search cannot see:

1. **Path binding.** For `audits/<scope>/<domain>/findings.md`:
   - the folder name is a domain in the code table in `workspace.md`;
   - every heading uses that domain's code, and starts with the scope with each `/` turned into `-`;
   - every fingerprint has `scope=` equal to the path's scope, slashes kept, and `domain=` equal to
     the folder name;
   - no two headings in a file share an ID, and every `merged into <ID>` leads to a record under
     `audits/` that is not itself merged. A merged record is no more severe than an `open` or
     `regressed` record it leads to, and that record is `unverified-from-repo` only if the merged one was.
2. **Fields.** Each finding has the five required fields once each, in order. A value may run over
   several lines. The fingerprint has four non-empty parts separated by ` · `, inside backticks.
3. **Values.** Last-checked is `YYYY-MM-DD · <sha>` (4 to 40 lower-case hex characters) or
   `YYYY-MM-DD · none (no git)`. After it come only Confidence, then Deployment-state, at most once
   each, then any Fix-attempt lines, with the values the format allows. A `fixed` finding has no
   Deployment-state other than `active` or `not-applicable`.
4. **Stamp.** The file has its `> Generated: … · commit … · driven by craft-<domain> · scope: …` line.
   A file with no findings is valid if it has this line. `<domain>` and `scope:` in it are the folder's
   own (`<domain>-craft` from an older version also counts). Above the first finding there is only the
   title, this line, comments or `None found.`, and every label is written exactly as the format shows, at the start of its own line. A label written another way or further along a line fails (its colon outside the bold, a dash for the colon, no bold, or a label word followed by one of its field's values with no word between); code spans are exempt, and a comment holds no finding heading and no label. No raw HTML tag
   or entity stands outside code: write `<img>` in backticks, or it vanishes when the file is rendered.

## Files the search cannot judge

- An applicable (scope, domain) with no `findings.md` has not been audited. Leave it ❔ Unaudited; it
  is not a clean result.
- A folder or file that cannot be read fails the gate. A partial scan never counts as a good one.
- No `findings.md` anywhere fails the gate.

## Result and failure

Record each file as good, with its counts by severity and status, or as failed, with the line and the
rule it broke. The gate is met when no file fails.

A file that fails stops synthesis for that file. Send it back to the audit that wrote it with the
failing lines and the format section (in a delegated run, the path of `findings-format.md` in the workspace: do not paste it), or, if you wrote it yourself, correct it. Then check it again.
Do not write something that converts broken shapes, and do not move a finding into another file
yourself: guessing at damaged text corrupts findings, and the audit that wrote them still has the
evidence.
