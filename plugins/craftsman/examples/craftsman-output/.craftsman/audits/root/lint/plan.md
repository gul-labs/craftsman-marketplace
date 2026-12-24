# Lint Audit Plan — root

> Generated: 2026-12-14 · commit a1bec8f · driven by craft-lint · scope: root

Scope for this surface (from discovery): TypeScript + Next/React, default or weak ESLint if any, no
typed-lint contract, no CI max-warnings gate. Steps sourced from craft-lint's `## Audit checklist`.

- [x] Applicability: TypeScript and React on ESLint, full checklist → `references/standard.md`
- [x] Inventory and versions: `.eslintrc.json`, a `next lint` script, no CI, no pre-commit → `references/standard.md`
- [x] Resolved rules: `--print-config` on a dashboard page → `references/resolved-rule-extraction.md`
- [x] Coverage: first-party source under `app/` and `lib/` is linted
- [x] Typed linting → root-LINT-002
- [x] Rules that should fail → root-LINT-001
- [x] TypeScript strictness: strict mode is on in `tsconfig.json`; no script type-checks → root-LINT-004
- [x] Gate: the lint command → root-LINT-003; CI wiring is root-INFRA-002
- [x] Anti-patterns: `next lint` → root-LINT-003
- [ ] Live violations (skipped — sizing left to the change that turns the rules on)
- [x] Migration plan: in the Fix lines above → `references/standard.md`
- [ ] Check after a change (skipped — nothing changes during an audit)
