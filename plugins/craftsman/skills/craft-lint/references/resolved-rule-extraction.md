# Resolved-Rule Extraction (by hand)

The point of this step: find out what ESLint **actually enforces** for real source files, not what a
config file appears to say. Config prose lies (an `extends` chain can turn rules off, a later block
can override an earlier one, an unused plugin never loads). `eslint --print-config` prints the final,
merged result for one file.

This step is mandatory for any scope with a JS/TS ESLint surface. If it cannot run, record why as a
finding or a blocked-verification note; do not skip it silently.

## Rules for running it

- Use the **project's own installed ESLint**: its `node_modules/.bin/eslint`. Do not download ESLint
  or any plugin to run this check, and do not install anything. If the project has no installed
  ESLint, record that (status `no-eslint-bin`) and fall back to reading the config files.
- Run commands from the **repository root** (or from the package directory in a monorepo; see
  Monorepos). Hoisted dependencies live at the repo root; a binary looked up only inside one
  package will wrongly look "missing".
- Read-only: `--print-config` writes nothing to the project. Only the evidence files below are
  written, under `.craftsman/lint-audit/` in the target repo (add that folder to the project's
  `.gitignore` if it is not already ignored, or tell the user to).
- Each command has a 30-second budget. If it hangs or exceeds that, stop it and record
  `print-config-failed` with the reason.

## Step 1: find the packages to check

List every directory that has a `package.json`, skipping `node_modules`, `.git`, `.next`, `.claude`,
`venv`, `dist`, `build`, `coverage`, `.turbo`, `.vercel`, `.output`, `.svelte-kit`, `.nuxt`, `out`
and `vendor`. Keep a directory as a target when **any** of these is true:

1. It contains an ESLint config file: `eslint.config.js|mjs|cjs|ts|mts|cts`, `.eslintrc`,
   `.eslintrc.js|cjs|json|yml|yaml`.
2. Its `package.json` has a script whose name or command mentions `lint` or `eslint`.
3. ESLint is installed for it, i.e. `node_modules/eslint/package.json` exists in that directory or
   any parent up to the repository root.

Useful commands (read-only):

```bash
find . -name package.json -not -path '*/node_modules/*' -not -path './.git/*'
ls eslint.config.* .eslintrc* 2>/dev/null
grep -n '"lint\|eslint' package.json
```

## Step 2: record versions

For each target, read (do not run) the installed versions, looking in the package's own
`node_modules` first and then each parent up to the repository root:

- `node_modules/eslint/package.json` → `version` (ESLint version; `none` if not found)
- `node_modules/typescript-eslint/package.json` → `version`, or if absent
  `node_modules/@typescript-eslint/eslint-plugin/package.json` → `version`

## Step 3: pick one representative file per package

Choose a real source file the config is meant to cover: a `.ts`, `.tsx`, `.jsx`, `.js`, `.mjs` or
`.cjs` file, **not** a `.d.ts` file and **not** a config file (anything with `eslint`, `prettier`,
`postcss`, `tailwind`, `next.config` or `vite.config` in its path). Prefer a file under `src/`,
`app/`, `apps/`, `packages/`, `lib/`, `server/` or `worker/`. If a package has none, record
`no-representative-file` and move on.

For a UI app, pick a `.tsx` file so React/a11y rules resolve; for an API or worker, pick a `.ts`
file. If the package has distinct contexts (source and tests), take one of each; test files
legitimately resolve a different rule set. Each representative gets its own evidence file and its
own matrix row (`<package-slug>.json`, or `<package-slug>--test.json` for the test representative).

## Step 4: print the resolved config

From the package directory, with the project's installed binary:

```bash
mkdir -p /absolute/path/to/repo/.craftsman/lint-audit/print-config
cd path/to/package
./node_modules/.bin/eslint --print-config src/example.ts \
  > /absolute/path/to/repo/.craftsman/lint-audit/print-config/<package-slug>.json
```

Variants, all of which run the project's installed ESLint and download nothing:

- Hoisted monorepo (binary lives at the repo root): `../../node_modules/.bin/eslint --print-config src/example.ts`
  from the package directory, adjusting the `../` count.
- The project's package manager can run its installed binary too (for example `pnpm exec eslint
  --print-config src/example.ts` or `yarn eslint --print-config src/example.ts`) when the lockfile
  shows that manager. Only use this form when ESLint is already a dependency.
- Do **not** route `--print-config` through the project's `lint` script unless you have read the
  script: lint scripts usually append directories or `--fix`, which changes the result or edits
  files. Use the `lint` script as evidence of how CI lints, not as the extraction command.

Redirect the output to a file in the evidence directory because the JSON is large.

If the command exits non-zero, times out, or prints something that is not JSON, record the status
`print-config-failed` or `json-parse-failed` with the first ~4000 characters of stderr (or the
parse error), and continue with the next package. A failed extraction is itself a finding: the team
cannot reliably reason about what linting is enforcing.

## Step 5: read the output

The JSON has a `rules` object (rule name → severity or `[severity, ...options]`) and, for legacy
configs, a `plugins` array. Record:

- `ruleCount` = number of keys in `rules`.
- The plugin list, if present.

Normalize the severity of a rule from its value (take the first element when it is an array):

| Value | Status |
| --- | --- |
| `2` or `"error"` | error |
| `1` or `"warn"` | warn |
| `0` or `"off"` | off |
| key absent (`null`/undefined) | missing |

Then check **each** of these 30 standard rules and mark it error / warn / off / missing:

```text
@typescript-eslint/no-explicit-any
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
sonarjs/cognitive-complexity
security/detect-eval-with-expression
security/detect-object-injection
```

A quick way to read one rule from the saved JSON, with no extra tooling:

```bash
grep -n '"@typescript-eslint/no-floating-promises"' -A 2 .craftsman/lint-audit/print-config/package-slug.json
```

(`node -e` against the JSON file also works if you prefer to loop over all 30.)

Count per package: how many are error, warn, off and missing, out of 30.

This list is a **superset**, not a per-package requirement. Apply it through the context presets in
`standard.md`: a backend package does not need `jsx-a11y/*` or `react-hooks/*`, a docs package may
need almost none. "Not applicable" is not "missing". The finding is a rule that the package's
context requires but resolves to warn, off or missing.

## Step 6: summarize across the repo

Group packages by their top-level directory (for example `apps`, `packages`, or `.` for a
single-package repo). For each group, report:

- how many packages were checked, how many resolved (status `ok`) and how many failed;
- the **best** resolved package: the one with the most `error` rules, breaking ties by fewest
  `missing`;
- that package's common gaps: up to the first 8 missing rules, 4 warn rules and 4 off rules, 12
  total;
- if nothing resolved, say `no resolved config`.

Order groups by best error count, highest first.

## Step 7: write the evidence

Under `.craftsman/lint-audit/` in the target repo, write:

- `standard-rule-gap-matrix.md`: one row per package with columns Project/package, ESLint version,
  Status, Resolved rule count, Standard errors (`n / 30`), Warn, Off, Missing, Biggest gaps (up to 6
  missing + 3 warn + 3 off, as code-formatted rule names). Add the line "Generated from
  `eslint --print-config` where possible. Failed or not-installed projects require fallback
  config-file inspection."
- `print-config/<package-slug>.json` (and `<package-slug>--test.json`): the raw `--print-config`
  output for each representative that resolved.

These Markdown files and the raw JSON are the whole evidence contract; nothing downstream reads
any other file. (The maintainer copy of the old script in the repo also writes JSON summaries;
the skill does not need them.)
- A short status list: for every target, its status (`ok`, `no-eslint-bin`,
  `no-representative-file`, `print-config-failed`, `json-parse-failed`), the representative file,
  the ESLint and typescript-eslint versions, and any error text.

## Status codes

| Status | Meaning | What to do |
| --- | --- | --- |
| `ok` | Config resolved | Classify the 30 rules |
| `no-eslint-bin` | No installed `eslint` binary found from the package up to the repo root | Record as a finding; fall back to reading config files |
| `no-representative-file` | No suitable source file in the package | Pick a file by hand or mark the package N-A |
| `print-config-failed` | Non-zero exit, timeout or signal | Record the error text; fall back to config files |
| `json-parse-failed` | Output was not JSON | Record the parse error; fall back to config files |

## Monorepos

Resolution depends on where you run from. If you extract for one workspace package, still find the
binary and plugin versions by walking **up to the true repository root**: hoisted dependencies sit
there, and stopping at the package directory will wrongly report `no-eslint-bin` or missing
versions. Always run `--print-config` from the package directory, using the root binary path when
dependencies are hoisted: the working directory changes which config ESLint resolves, so running
from the repository root can report the wrong package's rules.

## Fallback when extraction fails

Read the config files directly (`eslint.config.*`, `.eslintrc*`, shared configs they `extends`),
the lint script, CI lint step and pre-commit setup, and mark every conclusion
`**Confidence:** inferred`, since you did not see the resolved result.
