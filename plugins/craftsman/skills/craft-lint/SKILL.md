---
name: craft-lint
description: >-
  Craftsman standard for linting and static quality gates: ESLint version and flat config, typed
  TypeScript linting, TypeScript strict mode, React, Next, accessibility and security rules,
  zero-warning CI and pre-commit gates. Use when work touches ESLint, lint rules or failures, lint
  config migration, turning on strict mode, quality scripts, pre-commit linting, "standardize
  linting" or "should we use Biome or Oxlint". Gives the full standard for JavaScript and TypeScript
  on ESLint, judges Biome, Oxlint and other linters on the same outcomes without forcing a migration,
  and does not apply to code with no JavaScript or TypeScript, such as Python-only. Whole-project
  readiness → craft-audit.
---

# Lint Craft

Judge a lint setup by what it enforces on real source files and by where it blocks, not by what the
config appears to say. An `extends` chain or a later block can switch a rule off without anyone
noticing. Three outcomes make a gate worth having:

1. Correctness rules are on, and runtime-risk rules fail the run.
2. Rules that fight the formatter are off.
3. The gate runs in CI and on changed files.

ESLint is the worked example. Read only the reference sections your applicable checklist items point
to.

## Which projects this covers

| Project | Verdict |
| --- | --- |
| JavaScript or TypeScript on ESLint | Full checklist |
| JavaScript or TypeScript on Biome, Oxlint or another linter only | Partial: judge the three outcomes; ESLint-only items are N-A for that reason |
| JavaScript or TypeScript with no linter | Applies; the missing linter is a finding |
| A Deno function folder checked by `deno lint` and `deno check` | Satisfied for that folder; do not demand ESLint there |
| No JavaScript or TypeScript (Python-only, Go, Rust, docs) | N-A, with one line naming the linter present |

Do not propose moving to ESLint because a project uses another linter. A missing or unenforced Python,
Go or Rust linter goes to infrastructure: in an audit, name it under "Seen outside this domain".

## Audit or change

**Audit.** Leave the project as it is. Reading and searching need no approval. Neither do the
installed ESLint with `--print-config` and the project's own lint and typecheck scripts, after reading
what they run: an ESLint config is JavaScript that runs when ESLint loads it, and a script with `--fix`
rewrites files, so do not run that one. Ask before anything that resets data, deploys or calls a paid
or external service. If the user says the code, or a change under review (a contributor's pull request or
branch), is not theirs, ask before running anything from it, ESLint and its config files included.
Install nothing, and do not fetch a linter from a registry to run a check, because the installed
version is the one that gates the code. In an audit, write only inside
`.craftsman/audits/<scope>/lint/`.

**Change.** Make the smallest config, package and script edits that reach the outcomes, using the
project's package manager. Ask before running `--fix` across the whole repository, because it rewrites
files the task did not name. Then re-run `--print-config`, the lint command with `--max-warnings 0`,
and the typecheck if typed rules were added; record exactly what could not run.

## Reference index

- `references/standard.md`: versions and compatibility traps, TypeScript strictness, presets, rule
  contract, a tested starting config, adoption on existing code, the gate, anti-patterns, other
  linters. Read the sections an item names, and § Versions before proposing any change.
- `references/resolved-rule-extraction.md`: how to run `--print-config`, read its output, the
  standard rule list, and what to do when it cannot run. Read for a project on ESLint.

## Severity in this domain

- 🔴 Rare: a disabled or missing rule has already let through a break that users hit (a conditional
  hook that crashes a screen, an un-awaited payment write), cited by file and line. If the domain
  that owns that code is in the run, name it under "Seen outside this domain" and keep the gate
  finding 🟡.
- 🟡 The gate does not protect: no linter, a broken lint command, promise or hooks rules not failing,
  production TypeScript linted without types, strict mode off, files left unlinted.
- 🟢 Hygiene. These count without a live violation, because the mistake would ship unseen: no
  accessibility linting where the app has screens (`standard.md` names each framework's check), no security plugin where it has sign-in, API or
  database code, a linter major past end of life. Type-import style, unused-disable reporting and
  pre-commit alignment need a live case in the repo.

## Audit checklist (for craft-audit)

When `craft-audit` plans a linting audit for a scope, these items become the `plan.md` todo list. Skip
an item that does not apply with a one-line reason (with no plan, list it in the reply under "Skipped
checks"). The slug by an item is its `class`. Emit findings in the format of craft-audit
`workspace.md` → "Canonical findings.md emission format" (authority):

`## <scopeLabel>-LINT-<NNN> · severity <🔴|🟡|🟢> · status <open|fixed|wontfix (reason)|regressed|fixed (merged into <ID>)>`

Example only: `## <scopeLabel>-LINT-001 · severity 🟡 · status open`

Required fields under each heading, in order, with these exact labels:
`**What breaks (plain language):**` · `**Technical:**` · `**Fix:**` · `**Fingerprint:**` ·
`**Last-checked:**` (optional `**Confidence:**` — `verified | inferred | unverified-from-repo`, absent
means `verified` — then optional `**Deployment-state:**` when the fix only counts once it is live,
then optional `**Fix-attempt:**`, written by whoever implements the fix (craft-fix or a person), never by an audit).
Number NNN sequentially per scope and domain. Do not use `###` headings, the
`## ID · 🔴 · open` shorthand, or severity and status as body bullets.

A finding needs a consequence for a user or the owner at the project's stage, shown in the repo; a
departure from the preferred setup alone is not one (the 🟢 list above says which gaps count). One finding per defect: rules that are not
failing for one cause (no typed config, say) are one finding that lists them, several missing presets
are one finding unless their levels differ, and the same violation in many places is one finding with the first five locations
and a count. A serious problem that belongs to another domain gets no finding here; name it in the
reply, not in `findings.md`, under "Seen outside this domain" with file, line and consequence
(`workspace.md` has the exception for a domain not in the run).

Reading rule: open a reference only for an item that applies. Read its opening (down to the Contents list), the sections the item names, its Quick-reject checklist if it has one, and any other section whose heading names something this project has; list the headings with `grep -n '^##' <file>`. A pointer with no § means the whole file. Samples and walkthroughs elsewhere are for building and fixing.

- [ ] **Applicability.** Decide the verdict from the table above, using `package.json`, config files
      and source extensions (`no-linter`). → `references/standard.md § Other linters`, only when the linter is not ESLint
- [ ] **Inventory and versions.** Installed versions of the linter, `typescript`, `typescript-eslint`
      and the framework; config files; lint and typecheck scripts; formatter config; CI steps;
      pre-commit (`.husky/`, `lefthook.yml`, `.pre-commit-config.yaml`, lint-staged). Check the
      TypeScript and ESLint majors first: they decide which fixes work (`unsupported-lint-version`).
      → `references/standard.md § Versions`
- [ ] **Resolved rules.** For each package and context, `--print-config` on a representative file. If
      ESLint is not installed, read the config files, mark conclusions about presets `inferred`, and
      note the blocked check in `plan.md` or the reply; an uninstalled checkout is not a finding. N-A without
      ESLint. → `references/resolved-rule-extraction.md § Run it, § Read the output, § Standard rules, § Record`; without ESLint installed,
      only `references/resolved-rule-extraction.md § When it cannot run`
- [ ] **Coverage.** All first-party source is linted: component files (`.tsx`, `.vue`, `.svelte`,
      `.astro`) and function folders (`supabase/functions/`, `convex/`, Firebase `functions/`), which
      often sit outside the config or `tsconfig.json`. Check ignore patterns and config `files`
      globs: flat config lints `.js`, `.mjs` and `.cjs` by default and skips, without an error, any other extension that neither a `files` glob nor the lint command's `--ext` names (`unlinted-source`). `deno lint` with `deno check` covers a Deno function folder. On a hosted backend, SQL migrations, access rules and dashboard settings are N-A here.
      → `references/resolved-rule-extraction.md § Run it, § Read the output`
- [ ] **Typed linting.** Production TypeScript is linted with type information. On TypeScript 7 without
      a working setup, report it as blocked by TypeScript 7, not as neglect (`no-typed-linting`). N-A
      without TypeScript.
      → `references/standard.md § Versions, § Rule contract`
- [ ] **Rules that should fail.** Rules the package's context requires that resolve to warn, off or
      missing (`rule-not-failing`, `missing-lint-presets`). `warn` is accepted when the lint script
      runs with `--max-warnings 0`. In a hook alone the flag does not count, because a hook can be
      skipped: list those rules in the gate finding. Promise, hooks and `any` rules count without
      a hit, and so does every rule the config turns off by name for application source: list each one, except
      `curly` and a rule made redundant by another active rule, the type checker or the framework (core
      `no-unused-vars` beside its `@typescript-eslint` version). An off scoped to
      tests, generated files or copied-in components counts only when it drops a promise, hooks or
      focused-test rule. Any other absent rule (`eqeqeq`), and `curly` absent or off, counts only with a cited line where the
      mistake it prevents would change behaviour; otherwise it is setup advice. Name the class by the cause:
      typed rules absent because nothing supplies type information, `no-typed-linting`; a rule turned off,
      missing while its plugin is loaded, or at a `warn` not accepted above, `rule-not-failing`; an absent plugin or preset,
      `missing-lint-presets`. → `references/standard.md § Presets, § Rule contract`
- [ ] **TypeScript strictness.** Strict mode is on and a script type-checks (`no-strict-mode`,
      `no-typecheck-script`). N-A without TypeScript.
      → `references/standard.md § TypeScript strictness`
- [ ] **Gate.** The lint command works, calls the linter directly and fails on warnings
      (`lint-gate-cannot-fail`).
      This skill owns what the lint and typecheck scripts contain, including
      `|| true`, a loosened `--max-warnings`, and `ignoreBuildErrors` or `ignoreDuringBuilds` in the build config. A pre-commit hook that runs a weaker command than the script is also
      reported here. Whether CI runs them and
      blocks a merge or a deploy, and a workflow step that swallows the exit code, are `craft-infra`'s
      findings (`no-ci-quality-gate`, `ci-gate-bypassed`): do not report CI wiring here. Run alone, the required
      check is a dashboard setting (`workspace.md`, `unconfirmed-dashboard-settings`).
      → `references/standard.md § Gate`
- [ ] **Anti-patterns.** `next lint`, legacy config files that are no longer read, unused disable
      comments that do not fail, formatter conflicts (`stale-lint-config`, `unused-disable-not-failing`,
      `formatter-conflict`). → `references/standard.md § Anti-patterns, § Versions`
- [ ] **Live violations.** Search the source (or read the lint script's output) for what the missing
      rules would catch: `any`, `@ts-ignore`, `eslint-disable`, un-awaited calls. Use it to size each
      finding and cite up to five; every kind of hit goes in a finding (`@ts-ignore` with `any`).
- [ ] **Migration plan.** The smallest ordered change that reaches the outcomes without a wall of new
      errors. It goes in the Fix line of the main finding, not in one of its own. →
      `references/standard.md § Adopting on existing code`
- [ ] **After a change only:** `--print-config`, lint and typecheck confirm it. N-A in an audit.
