# Worked example: what a `craft-audit` run produces

If you have not run `craft-audit` yet, this is what you get when you do: a folder of plain-language
findings about your app, organized so you can see what to fix first and check off each one when it is
actually fixed, not just claimed fixed.

> **This is an illustration, not a real audit.** Every file under `.craftsman/` was written by hand for
> a fictional app. The citations, commit SHAs and findings are invented. Use it to see how the files fit
> together, and take the exact formats from the skill's own references.

The real output lives in a git-ignored `.craftsman/` folder inside the audited project, so it never
ships with the plugin. This folder shows one whole set you can read from top to bottom.

## The fictional project

**Invoicely** is an invoicing app (Next.js App Router and Supabase Postgres, deployed on Vercel), built
with Claude in a weekend. It demos well and is nowhere near ready for real customers. It is a single
app, so there is one scope: `root`.

## How to read it

1. `.craftsman/master-tracker.md`: **start here.** What to fix first, the grade of each area, the checks
   only a person can make.
2. `.craftsman/audits/root/<domain>/findings.md`: the full findings for one area. `plan.md` next to it
   shows what was checked, and what was skipped and why.
3. `.craftsman/discovery.md`: what the project is, with the files that show it.
4. `.craftsman/applicability.md`: which craft domains apply, and why.
5. `.craftsman/dedup-map.md`: how findings reported by more than one area were merged.
6. `.craftsman/README.md`: the short guide the skill leaves for the user.

All ten applicable domains were audited. The ai domain does not apply, because the app calls no model.
The compliance findings state what the code does and which rule that touches, for the owner or a
lawyer to decide. They are not legal advice.

Each finding has a stable ID and a fingerprint. A re-run would not rewrite these files. It would check
each finding against the current code, close the ones that are really fixed, catch any that came back,
and lead with what changed.
