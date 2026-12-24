# Worker brief: one domain audit

`craft-audit` copies this file into the audit workspace and sends each worker a short message that
names it. The words in capitals (PROJECT, WORKSPACE, DOMAIN, SCOPE, PATHS, DOMAINS) and any limits are
given in that message.

Audit DOMAIN for scope SCOPE in the project at PROJECT.

Goal: find the DOMAIN defects that matter to the people who use this product, and record them so
they can be ranked with findings from other domains.

Read first: the craft-DOMAIN skill, then WORKSPACE/discovery.md and WORKSPACE/findings-format.md.
Read a skill reference only for a checklist item that applies here, and read its opening (down to the
Contents list), the sections the item names, its Quick-reject checklist if it has one, and any other
section whose heading names something this project has: list the headings with grep -n '^##' <file>,
then read those line ranges. A pointer with no § means the whole file. Samples and walkthroughs
elsewhere in a reference are for building and fixing. Do not read workspace.md or delegation.md: findings-format.md has the format you need.
Read in batches: ask in one message for every file and line range you already know you need (the skill,
discovery.md and findings-format.md together; then the reference sections and project files a group of
checklist items needs), not one per turn. Each extra turn re-reads everything gathered so far.
In scope: PATHS.
Out of scope: other domains, other scopes, and any change to the project's code.
Domains in this run: DOMAINS. Where a skill, or the owner table in findings-format.md, says another
domain reports a defect "when it is in the run", use this list. If the owning domain is not in the
list, write the finding yourself.

Do:
1. Write WORKSPACE/audits/SCOPE/DOMAIN/plan.md. It starts with `# <Domain> Audit Plan — SCOPE` and the
   same `> Generated:` line as findings.md. Under `## From discovery`, list as `- [ ]` items what
   discovery.md shows for this domain: the capabilities present (and the checklist sections that
   cannot apply, with reasons), each invariant whose owning domain is DOMAIN, to be checked at
   every call site, and, for content or configuration defects, the contract, fixture, seed, generator
   or prompt to trace them to, with every surface generated from it. Under `## Checklist`, list the
   skill's "Audit checklist (for craft-audit)" items, fitted to this project. If the file already
   exists, add what it lacks.
2. Work through the plan. Tick each item you checked. Leave a skipped item unticked and end its line
   with "(skipped — reason)". If an item needs a tool you cannot run, use the evidence you can read
   and mark the finding "inferred", or skip the item.
3. Write findings to WORKSPACE/audits/SCOPE/DOMAIN/findings.md in the format, and at the severity
   levels, that findings-format.md gives. It is the only accepted shape. Write the
   file even if there are no findings. If you cannot cover the whole surface, add
   "<!-- coverage: checked …; not reached … -->" under its "> Generated" line.

Limits: write only inside your own audits/SCOPE/DOMAIN/ folder. Do not install packages, run
migrations or contact production. Run a project script only after reading what it runs, and skip one
that resets data, deploys or calls a paid or external service (list it under "Skipped checks"). If the
message says the code, or a change under review, is not the user's, run no project code, config files
included. Do not open .env files, and never write a secret's value anywhere.
The limits in the message that sent you here apply as well.

Done means: every checklist item is ticked or has a skip reason, and both files are on disk. Reply with:
- the paths you wrote, and the number of findings by severity;
- "Skipped checks": each one with its reason;
- "Stated, not checked": settings the project's docs say are on, which you could not see;
- "Seen outside this domain": serious problems that belong to another domain, one line each: the
  owning domain, file, line and the consequence. Do not write findings for them. (The exception is
  the one in the line on DOMAINS above: a defect your skill or the owner table gives you when its
  owner is not in the run is a finding, not a line here.)
