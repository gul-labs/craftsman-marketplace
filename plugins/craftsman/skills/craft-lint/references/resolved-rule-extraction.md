# Resolved-Rule Extraction

Find out what ESLint enforces on real source files. `--print-config` prints the merged result for one
file.

## Contents

- [Run it](#run-it)
- [Read the output](#read-the-output)
- [Standard rules](#standard-rules)
- [Record](#record)
- [When it cannot run](#when-it-cannot-run)

## Run it

- Use the project's installed ESLint and install nothing. In a monorepo the binary and plugin versions
  are often hoisted: walk up to the repository root before concluding ESLint is missing. Read the
  config first: it is JavaScript and runs when ESLint loads it.
- **Packages:** each one with an ESLint config, a lint script or ESLint installed.
- **File:** a real source file per package: `.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.jsx`, `.mjs`,
  `.cjs`, `.vue`, `.svelte` or `.astro`; not a `.d.ts` and not a config file (judge by file name).
  For a UI app pick a component file, so UI rules resolve. Take a second file for a distinct context
  such as tests or a server-function folder, which may resolve a different rule set.
- **Directory and config:** copy the lint gate. Run from the folder its lint command runs in (the
  repository root when CI lints from there, else the package directory), with the same options
  that change rules or coverage (`--config`, `--flag`, `--rule`, `--ext`, `--ignore-pattern`,
  `--no-ignore`).
  ESLint 9 chooses the flat config from the working directory, ESLint 10 looks up
  from the linted file, and `--config` replaces both searches.

```bash
# ESLint 9 or 10, installed in the project; run from the folder the lint command runs in
./node_modules/.bin/eslint --print-config src/components/Example.tsx
```

The package manager's way of running an installed binary works too. Do not route this through the
`lint` script: scripts append directories or `--fix`. The output is large, so filter it for the rules
below, and give a hanging command about 30 seconds.

## Read the output

- `rules`: rule name to severity, alone or first in an array. `2` or `"error"` is error, `1` or
  `"warn"` is warn, `0` or `"off"` is off, absent is missing.
- `plugins`: the plugins that actually loaded.
- `linterOptions.reportUnusedDisableDirectives`: `2` fails, `1` (the default) only warns. A
  `--report-unused-disable-directives` flag or `--max-warnings` in the lint script does not show here.
- The word `undefined` instead of JSON: the file is ignored, or neither a config block nor `--ext`
  covers it, so it is not linted. For real source or components, that is a finding.

A config that fails to load is a finding when the project's own lint command fails the same way. A
failure caused by your checkout (dependencies missing or partly installed) is a blocked check.

## Standard rules

```text
@typescript-eslint/no-explicit-any
@typescript-eslint/ban-ts-comment
@typescript-eslint/no-floating-promises
@typescript-eslint/no-misused-promises
@typescript-eslint/await-thenable
@typescript-eslint/no-unsafe-assignment
@typescript-eslint/no-unsafe-call
@typescript-eslint/no-unsafe-member-access
@typescript-eslint/no-unsafe-return
@typescript-eslint/no-unsafe-argument
@typescript-eslint/strict-boolean-expressions
@typescript-eslint/no-unnecessary-condition
@typescript-eslint/switch-exhaustiveness-check
@typescript-eslint/no-non-null-assertion
@typescript-eslint/consistent-type-imports
@typescript-eslint/no-import-type-side-effects
react-hooks/rules-of-hooks
react-hooks/exhaustive-deps
react-hooks/set-state-in-effect
react-hooks/purity
react/jsx-no-leaked-render
jsx-a11y/alt-text
jsx-a11y/anchor-is-valid
eqeqeq
curly
no-debugger
no-console
no-restricted-properties
no-restricted-imports
no-restricted-syntax
security/detect-eval-with-expression
security/detect-object-injection
```

The list is a superset. Apply it through the presets in `standard.md`: a backend package needs no
`react*` or `jsx-a11y` rules. "Not applicable" is not "missing"; the gap is a rule the package's
context requires that resolves to warn, off or missing. Replacement plugins use their own prefix
(`@eslint-react/`, `jsx-a11y-x/`), so match them by what the rule checks.

## Record

For each package note the file, the status, the ESLint, `typescript` and `typescript-eslint` versions,
and the required rules that do not fail. Statuses: `ok`, `no-eslint-bin`, `no-representative-file`,
`not-linted`, `print-config-failed`, `json-parse-failed` (keep the start of the error text for the
last two).

In an audit, raw output that a finding relies on goes in
`.craftsman/audits/<scope>/lint/evidence/`. Write nothing when nothing resolved, and do not edit the
project's `.gitignore`. Outside an audit, report in the conversation.

## When it cannot run

Read the config files, the shared configs they `extends`, the lint script, the CI step and the hooks.

- Facts you read directly are `verified`: a rule written as `"off"`, no lint script, no config, no CI
  step.
- What a preset or shared config turns on is `**Confidence:** inferred`. If the package is not
  installed, do not state its contents as fact.
- `no-eslint-bin` in a checkout without installed dependencies goes in `plan.md` (or the reply when
  there is no plan) as a blocked check, not in the findings.
