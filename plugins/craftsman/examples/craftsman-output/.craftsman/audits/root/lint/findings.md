# Lint Findings — root

> Generated: 2026-12-14 · commit a1bec8f · driven by craft-lint · scope: root

## root-LINT-001 · severity 🟡 · status open
**What breaks (plain language):** Lint is the framework default, so some React mistakes only warn and
other common ones are not checked at all. Bad code still "passes lint."
**Technical:** `.eslintrc.json` extends only `next/core-web-vitals`, with no project rules. On
`app/(dashboard)/invoices/page.tsx`, `--print-config` shows `react-hooks/exhaustive-deps` as a warning
and `eqeqeq`, `curly` and `react/jsx-no-leaked-render` off. Rules that need type information are in
`root-LINT-002`.
**Fix:** Add a deliberate rule set on top of the framework preset, in a flat config. See craft-lint →
`standard.md` (rule contract and starting config).
**Fingerprint:** `scope=root · domain=lint · class=weak-default-eslint · resource=.eslintrc.json`
**Last-checked:** 2026-12-14 · a1bec8f

## root-LINT-002 · severity 🟡 · status open
**What breaks (plain language):** Lint never looks at types, so whole classes of bugs, such as a save
that is never waited for or an unchecked `any` value, are not reported in the editor or in CI.
**Technical:** No typed-lint setup: `no-floating-promises`, `no-misused-promises`, `no-explicit-any`
and the `no-unsafe-*` rules are not on. No script runs `tsc --noEmit` either.
**Fix:** Enable type-aware lint and add a `typecheck` script that runs beside it. See craft-lint →
`standard.md`.
**Fingerprint:** `scope=root · domain=lint · class=no-typed-lint · resource=.eslintrc.json`
**Last-checked:** 2026-12-14 · a1bec8f

## root-LINT-003 · severity 🟢 · status open
**What breaks (plain language):** The lint command succeeds however many warnings it prints, so they
pile up and people learn to ignore them.
**Technical:** The `lint` script in `package.json` is `next lint` (deprecated on Next 15, removed in
16) with no `--max-warnings 0`. Running it in CI is `root-INFRA-002`.
**Fix:** Call the linter directly with `eslint . --max-warnings 0`, fixing or baselining what it
reports. See craft-lint → `standard.md` (gate).
**Fingerprint:** `scope=root · domain=lint · class=max-warnings-not-zero · resource=package.json`
**Last-checked:** 2026-12-14 · a1bec8f
