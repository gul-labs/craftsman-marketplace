# Testing Audit Plan — root

> Generated: 2026-12-14 · commit a1bec8f · driven by craft-testing · scope: root

Scope for this surface (from discovery): no test runner and no test files; Supabase with a public key
in the browser; the paths that matter are sign-in, invoice create and mark-paid, and invoice fetch.
Steps sourced from craft-testing's `## Audit checklist`.

- [x] Runner and existing tests: none found → `references/test-design.md`
- [x] No tests at all: name the first three → root-TEST-001 → `references/strategy.md`
- [ ] Critical paths → `references/strategy.md` (skipped — no tests to match them against; root-TEST-001 names the first three)
- [x] Hosted backend: access rules tried as two real users and a signed-out caller → root-TEST-002 → `references/hosted-backends.md`
- [ ] Behavior, not internals → `references/test-design.md` (skipped — no tests exist)
- [ ] Determinism → `references/test-design.md` (skipped — no tests exist)
- [ ] Test data → `references/test-design.md` (skipped — no tests exist)
- [ ] Flake and cover-ups → `references/flake.md` (skipped — no tests exist)
- [ ] UI tests → `references/frontend-testing.md` (skipped — no component or browser tests)
- [ ] Data boundary → `references/backend-data-testing.md` (skipped — no backend tests)
- [ ] Discriminative evidence (skipped — nothing is covered)
- [ ] Promises in code (skipped — no privacy policy, terms or pricing copy that makes one)
- [x] Merge gate: checked; no suite, so no run can hide a skipped or retried test → `references/strategy.md`

## Seen outside this domain

The missing pipeline (`.github/workflows/`) is infra's: nothing checks a change before it merges →
`root-INFRA-002`.
