# Lint Standard

## Contents

- [Versions](#versions)
- [TypeScript strictness](#typescript-strictness)
- [Presets](#presets)
- [Rule contract](#rule-contract)
- [Starting config](#starting-config)
- [Adopting on existing code](#adopting-on-existing-code)
- [Gate](#gate)
- [Anti-patterns](#anti-patterns)
- [Other linters](#other-linters)

## Versions

Verified 2026-12. Check the installed package's peer ranges and the vendor's page before relying on
any line here.

- **Target:** ESLint 10.x with flat config and `typescript-eslint` 8. ESLint 9 and 8 are past end of
  life. The version is not the quality bar; the rule contract below is.
- **Real blockers** (Node older than 20.19, 22.13 or 24 allows; a plugin that crashes): stop at ESLint
  9.39.x with flat config as a dated waypoint that names the blocker. A repository on 8 does not stay
  there because 10 is blocked. It stays on 8.57.x, temporarily and with the blocker named, only when
  the blocker rules out 9 too (CI pinned to Node 16, where ESLint 9 cannot run).
- **Legacy config:** ESLint 10 reads only `eslint.config.*`. `.eslintrc*` and `.eslintignore` are
  ignored without error when a flat config exists. Detect them, report them, move their rules and
  ignores into the flat config. A legacy config with no flat config is 🟡 `inferred` when the declared
  ESLint range allows 9 or later (9 does not read it by default, 10 never), 🟢 otherwise.
- **React plugins on ESLint 10:** `eslint-plugin-react` 7.37 and `eslint-plugin-jsx-a11y` 6.10 do not
  list 10 in their peer ranges, so installs warn or fail. Both still run when
  `settings.react.version` is the installed React version; `'detect'` crashes `eslint-plugin-react`.
  A peer warning alone is not a blocker: allow it in the package manager and set the version.
  `eslint-config-next` 16.4 and later handles detection itself.
- **TypeScript 7:** `typescript-eslint` 8 supports TypeScript below 6.1. With 7 installed as
  `typescript`, ESLint stops with "does not support TS 7.0". Keep the 6 API under that name and run
  7 beside it, in `devDependencies`: `"typescript": "npm:@typescript/typescript6@^6"` and
  `"@typescript/native": "npm:typescript@^7"` (`tsc` then runs 7). The alternative is Oxlint's
  type-aware mode. Add no typed ESLint rules to a TypeScript 7 repository until one is in place.
  Native support is tracked in typescript-eslint issue 10940.
- **Next.js 16:** `next lint` and the `eslint` key in `next.config` are gone, and `next build` no
  longer lints. `eslint-config-next` ships flat configs (`/core-web-vitals`, `/typescript`). It turns
  on no typed rules, only a few `jsx-a11y` rules as warnings, and leaves `exhaustive-deps` as a
  warning.
- **`eslint-plugin-react-hooks` 7:** use its `recommended` config, not the two classic rules alone.
  The added rules (`set-state-in-effect`, `purity`, `refs` and others) work without React Compiler.
- **Unknown versions:** with no lockfile and nothing installed, judge by the declared range: if any
  version it allows is affected, report it `inferred` and say the installed version is unknown. The
  missing lockfile is `craft-security`'s finding; name it as outside this domain.

## TypeScript strictness

- TypeScript 6 and 7 are strict by default, so a missing `strict` key is fine. TypeScript 5 and below
  need `"strict": true` written (follow `extends`). An explicit `"strict": false`, or a strict flag
  turned back off, is a finding on any version.
- Once strict is clean, `noUncheckedIndexedAccess` is worth adding.
- A script runs the type checker and CI calls it. Vite and similar bundlers strip types without
  checking them; `typescript.ignoreBuildErrors` in `next.config` switches Next's check off, and
  `eslint.ignoreDuringBuilds` does the same for lint on Next 15 and earlier.

## Presets

Apply by context; a package carries only the rows that match it.

| Preset | Applies to | Purpose |
| --- | --- | --- |
| `base` | all JS/TS packages | correctness, focused-test guards, unused-disable reporting, formatter compatibility |
| `typescript-typechecked` | production TS source | runtime bugs caught through types |
| `node` | APIs, workers, CLIs, libraries | Node globals, backend-safe defaults |
| `react` | React UI code | hooks correctness, render bugs |
| `next` | Next apps | `eslint-config-next` plus the typed and `react` rows |
| `a11y` | user-facing UI | accessibility rules that fail the run |
| `security` | auth, API, file, network, database code | security rules with reviewed exceptions |
| `tests` | test files | limited relaxations, focused-test blocks, layer boundaries |
| `architecture` | project invariants | restricted imports and syntax |

Vue, Svelte and Astro use their own ESLint plugin's recommended rules in place of `react`. Those carry
no accessibility rules (verified 2026-12), so check `a11y` separately: `eslint-plugin-vuejs-accessibility`
for Vue; for Svelte the compiler's `a11y_` warnings, made to fail the run (`svelte/valid-compile` as an
error, or `svelte-check --fail-on-warnings`); the Astro plugin's `jsx-a11y-recommended` config.

## Rule contract

"Error" below means the rule fails the run.

**Base**

- `eqeqeq`, `no-debugger`: error.
- `curly`: error with `all`. `eslint-config-prettier` turns it off, so set it in a block after that
  config. In an audit it is setup advice, not a finding, unless a cited line shows the mistake.
- `no-console`: warn in apps; libraries and scripts as their output needs.
- `no-restricted-properties`: block `describe.only`, `it.only`, `test.only`.
- Unused disable directives: error. The flat-config default is a warning, which passes CI without
  `--max-warnings 0`.
- Formatter compatibility: `eslint-config-prettier` or equivalent after the presets, followed only by
  deliberate overrides such as `curly`.

**Typed TypeScript** (syntax-only linting is not enough for production code)

- Error: `no-explicit-any`, `no-floating-promises`, `no-misused-promises`, `await-thenable`,
  `no-unsafe-assignment`, `no-unsafe-call`, `no-unsafe-member-access`, `no-unsafe-return`,
  `no-unsafe-argument`, `no-non-null-assertion` (production code), `switch-exhaustiveness-check`,
  `consistent-type-imports`, `no-import-type-side-effects`, `ban-ts-comment` (all `@typescript-eslint/`;
  the last one stops `@ts-ignore` and `@ts-nocheck` from switching the checker off for a line or a file).
- `strict-boolean-expressions` and `no-unnecessary-condition`: error. Both need `strictNullChecks`.
  A noisy UI codebase adopts them last, through suppressions.

**React, Next, UI**

- `react-hooks/rules-of-hooks` and `react-hooks/exhaustive-deps`: error (recommended leaves the
  second as a warning), plus the plugin's compiler-backed rules at their recommended level. In an
  audit, `warn` is accepted when the lint script runs with `--max-warnings 0`; a hook alone is not
  enough.
- `react/jsx-no-leaked-render`: error. No preset includes it.
- Next apps: the core web vitals rules.
- `jsx-a11y` recommended for user-facing UI; serious rules fail the run.
- Project design-token rules stay, and raw-color violations are errors.

**Security and architecture**

- Security-plugin recommended rules for API, auth, file, network and database code. Triage noisy ones
  such as object injection individually rather than disabling the preset.
- `no-restricted-imports` and `no-restricted-syntax` for real invariants: server/client boundaries,
  Temporal workflow determinism, no direct database access from the wrong test layer, restricted
  auth or secret modules, design-system boundaries.

**Tests** may relax `no-explicit-any`, `no-non-null-assertion` and selected security rules for tests
that exercise unsafe input. They keep the focused-test guards, promise correctness and layer
boundaries.

## Starting config

Trim to the package's context and add the `a11y`, `security` and `architecture` blocks it needs; JS
files that use platform globals need the `globals` package. Put focused-test guards on test files.

```js
// eslint.config.mjs: ESLint 10, typescript-eslint 8, TypeScript 6, eslint-plugin-react-hooks 7
import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import prettier from 'eslint-config-prettier/flat'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores(['dist/**', '.next/**', 'coverage/**']),
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  { files: ['**/*.{js,mjs,cjs,jsx}'], extends: [js.configs.recommended] },
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      // required here, not switched on by strictTypeChecked
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-import-type-side-effects': 'error',
      '@typescript-eslint/strict-boolean-expressions': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
    },
  },
  {
    // .js and .ts too: custom hooks often live in files with no JSX
    files: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}'],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  },
  prettier,
  // after prettier, which turns curly off
  { rules: { curly: ['error', 'all'], eqeqeq: 'error' } },
  { files: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}'], rules: { 'react-hooks/exhaustive-deps': 'error' } },
])
```

On Next, spread `eslint-config-next/core-web-vitals` first and drop the `reactHooks` block and import:
the preset registers that plugin. Take `cjs` out of the last block's `files` as well: the preset does not
register the plugin for `.cjs`, so ESLint stops with exit 2 on the first such file (tested).

## Adopting on existing code

Turning on every typed rule at once produces a wall of errors that gets switched off again.

1. Start with `no-floating-promises`, `no-misused-promises`, `rules-of-hooks`, `exhaustive-deps` and
   `no-explicit-any`, each set to error.
2. Record what already violates them with `eslint --suppress-rule <rule>` (repeat the flag per rule)
   and commit `eslint-suppressions.json`. From then on a violation fails in any file with no entry, or
   when it takes a file past its recorded count. ESLint compares only the count per file and rule, so a
   new violation that replaces a fixed one in the same file passes: look for that when reviewing changes
   to a listed file.
3. The file is the burn-down list. After fixing entries, run `eslint --prune-suppressions`, or the run
   fails on the stale ones.
4. Add the remaining rules the same way. Prefer this to staged warnings, which nobody reads.

Order of work: resolve the current config and record gaps; move to flat config on the target version;
add typed linting; add context presets; adopt with suppressions; gate CI; add the pre-commit hook once
CI is authoritative. Optionally, a dead-code tool such as knip lists unused files, exports and
dependencies; review before deleting anything.

## Gate

- One lint script that calls the linter directly, run by developers and CI alike:
  `eslint . --max-warnings 0`.
- A CI step runs it and the type check, without `continue-on-error` or `|| true`.
- A pre-commit hook (husky, lefthook or pre-commit, usually with lint-staged) lints changed files with
  the same config. It is a convenience; CI is the gate.

## Anti-patterns

- `next lint` in a script: broken on Next 16 (the command no longer exists), deprecated on 15.
- No CI step runs the linter. `craft-infra` reports this, not this skill. On Next 16 the finding is
  the missing step, not the build, which never lints.
- No local config, only framework defaults.
- TypeScript parser configured without typed rules.
- `any`, hooks-dependency or accessibility rules left as permanent warnings.
- `.eslintrc*` or `.eslintignore` beside a flat config.
- Clusters of `eslint-disable` with unused-disable reporting not failing.
- Formatting rules fighting Prettier or Biome.

## Other linters

Judge the outcomes on the resolved behavior, not on the presence of a config file. Defaults verified
2026-12 (Biome 2.6, Oxlint 1.99):

| Outcome | Biome (`biome.json`) | Oxlint (`.oxlintrc.json`) |
| --- | --- | --- |
| Promise correctness | `noFloatingPromises`, `noMisusedPromises` are nursery: off unless enabled | needs `--type-aware` and its backend package; `typescript/no-floating-promises` then only warns, `no-misused-promises` is off |
| Explicit `any` | `noExplicitAny` is on as a warning | `typescript/no-explicit-any` is off |
| Hooks | `useHookAtTopLevel`, `useExhaustiveDependencies` (React domain) | React plugin is off; `react/rules-of-hooks` must also be enabled |
| Warnings block | `--error-on-warnings` | `--deny-warnings` |

Also check that the recommended correctness rules are on, accessibility rules cover user-facing UI,
formatter rules do not collide, and CI runs the command (a missing CI run is `craft-infra`'s finding). For any other linter, check the same rows in
its documentation; where it cannot express an outcome (typed promise rules, say), report that gap as
the finding and leave the choice of tool to the owner.

**Deno function folders:** `deno lint`, configured under the `lint` key of `deno.json` or `deno.jsonc`
(verified 2026-12), with `deno check` satisfies the folder. Do not demand typed ESLint there.
