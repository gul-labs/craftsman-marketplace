# Lint Findings — root

> Generated: 2026-12-14 · commit a1bec8f · driven by craft-lint · scope: root

## root-LINT-001 · severity 🟡 · status open
**What breaks (plain language):** A common React mistake, an effect that misses a value it depends on
and so works with stale data, only prints a warning. Bad code still "passes lint."
**Technical:** `.eslintrc.json` extends only `next/core-web-vitals`, with no project rules. On
`app/(dashboard)/invoices/page.tsx`, `--print-config` shows `react-hooks/exhaustive-deps` as a warning,
and the lint script does not fail on warnings. Rules that need type information are in
`root-LINT-002`.
**Fix:** Set `react-hooks/exhaustive-deps` to error in `.eslintrc.json`. See craft-lint → `standard.md`
(rule contract).
**Fingerprint:** `scope=root · domain=lint · class=rule-not-failing · resource=.eslintrc.json`
**Last-checked:** 2026-12-14 · a1bec8f

## root-LINT-002 · severity 🟡 · status open
**What breaks (plain language):** Lint never looks at types, so whole classes of bugs, such as a save
that is never waited for or an unchecked `any` value, are not reported in the editor or in CI.
**Technical:** No typed-lint setup: `no-floating-promises`, `no-misused-promises`, `no-explicit-any`
and the `no-unsafe-*` rules are not on.
**Fix:** Enable type-aware lint. See craft-lint → `standard.md`.
**Fingerprint:** `scope=root · domain=lint · class=no-typed-linting · resource=.eslintrc.json`
**Last-checked:** 2026-12-14 · a1bec8f

## root-LINT-003 · severity 🟢 · status open
**What breaks (plain language):** The lint command succeeds however many warnings it prints, so they
pile up and people learn to ignore them.
**Technical:** The `lint` script in `package.json` is `next lint` (deprecated on Next 15, removed in
16) with no `--max-warnings 0`. Running it in CI is `root-INFRA-002`.
**Fix:** Call the linter directly with `eslint . --max-warnings 0`, fixing or baselining what it
reports. See craft-lint → `standard.md` (gate).
**Fingerprint:** `scope=root · domain=lint · class=lint-gate-cannot-fail · resource=package.json`
**Last-checked:** 2026-12-14 · a1bec8f

## root-LINT-004 · severity 🟢 · status open
**What breaks (plain language):** No command checks the types on its own, so a type error turns up only
when Vercel builds the deploy, after the change was pushed.
**Technical:** No script in `package.json` runs `tsc --noEmit`. `next build` type-checks, but only at
build time.
**Fix:** Add a `typecheck` script that runs `tsc --noEmit` beside lint. Running it in CI is
`root-INFRA-002`. See craft-lint → `standard.md`.
**Fingerprint:** `scope=root · domain=lint · class=no-typecheck-script · resource=package.json`
**Last-checked:** 2026-12-14 · a1bec8f
