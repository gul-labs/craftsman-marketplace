# Quality tooling evidence

What to look for in step 2 about linting, type checks, hooks and the CI gate, and which domain owns a
problem found there. A quality setup is worth having when it catches real bugs and everyone runs it.
One that nobody runs, or that complains about safe code, teaches people to ignore it.

**Who owns what:**

- **infra:** whether checks run and can block: the CI gate, hooks, the shared `quality` script, and
  their absence.
- **lint:** what the checks say: rules, resolved config, severities, suppressions (craft-lint →
  `references/standard.md`).
- **Python and other languages:** craft-lint covers JavaScript and TypeScript. A missing or unenforced
  ruff, flake8, mypy or equivalent is an infra finding.

## What to look for

Record each as present, with its file, or absent:

- **Linter:** `eslint.config.*`, `.eslintrc.*`, `biome.json`, `.stylelintrc.*`, ruff or flake8 settings
  in `pyproject.toml`, `.flake8`.
- **Formatter:** `.prettierrc.*`, `prettier.config.*`, a `prettier` key in `package.json`.
- **Scripts:** `lint`, `lint:fix`, `format`, `typecheck`, `check`, `quality` in `package.json`, or
  targets in a Makefile or `Taskfile.yml`.
- **Hooks:** `.husky/`, `lefthook.yml`, `.pre-commit-config.yaml`, `lint-staged`.
- **CI:** any workflow that runs lint, typecheck or tests on a pull request. Whether it is *required*
  is a branch-protection setting that the repo does not show, so treat it as `unverified-from-repo`.
- **TypeScript strictness:** `strict` in `tsconfig.json`, or which of its flags are on.

If none of these exist, the first recommendation is one check that runs in CI. More rules can follow.

## What good looks like

**One command, the same everywhere.** A single `quality` (or `check`) script runs lint, typecheck and
fast tests. Developers run it before pushing and CI runs the same script. The usual failure is drift:
someone tightens a rule in CI and nobody updates the local script. In a workspace, define it at the root
and have it run each package's own.

```json
"scripts": {
  "lint": "eslint .",
  "typecheck": "tsc --noEmit",
  "quality": "pnpm lint && pnpm typecheck"
}
```

Use the project's own package manager and tools.

**A hook for speed, CI for authority.** A pre-commit hook on staged files catches most mistakes in
seconds, but `--no-verify` skips it. The gate that counts is a CI job marked as a required check. Lint
and typecheck are the cheapest signal, so they run first (craft-infra → `references/ci-cd.md`). If the
repo already has a hook manager, extend it rather than adding a second.

**lint-staged that is actually found.** It reads the nearest config: a `lint-staged` key in
`package.json`, a `.lintstagedrc*` file, or `lint-staged.config.*`. The `package.json` key must hold
the config itself, not a path to a file. Two configs in one folder is a finding, because it is unclear
which one applies.

**Strictness with a direction.** `"strict": true` for new projects. An older project can switch flags
on one at a time, `strictNullChecks` first, if what remains is written down.

> Last reviewed: 2026-12 (lint-staged config names checked against its source).
