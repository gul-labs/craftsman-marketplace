---
name: craft-testing
description: >-
  Craftsman standard for automated tests. Use when writing, reviewing or auditing tests, or whenever
  someone says "add tests", "write a test", "what should I test", "is this tested enough", "make the
  tests reliable", "why is this test flaky" or "tests are green but production breaks", or works with
  Vitest, Jest, Playwright, Testing Library, MSW, Pytest, mocks or fixtures. Covers what deserves a
  test, unit, integration and end-to-end choice, database and access-rule tests (including Supabase
  row-level security), deterministic synthetic data, mocking boundaries, flaky tests and which suites
  block a merge. Hands CI pipeline wiring to craft-infra, security correctness to craft-security and
  the visual audit of rendered UI to craft-ux.
---

# Testing Craft

A small suite the team trusts, on the paths where a bug means a breach, lost data or lost money:
sign-in, access control, payments, and writes that cannot be undone (including account deletion). The
method and opinions live here; the project's runner, framework and existing coverage live in the
repo, so discover them first and follow the repo's conventions.

**Load little.** Open only the references that your task, or your applicable checklist items, point
to.

## Discover before you add

- Runner and scripts: `package.json` or `pyproject.toml`, `vitest.config.*`, `jest.config.*`,
  `playwright.config.*`, `pytest.ini`, `conftest.py`.
- Built-in runners leave no dependency: `bun test`, `deno test` or `node --test` in scripts or CI,
  imports from `bun:test`, `node:test` or `@std/assert`, tests under `supabase/`. Cypress and
  WebdriverIO count as end-to-end. Search for test files before reporting that there are none.
- Read a few existing tests to judge whether they can fail. Read CI workflows to see which suites
  gate a merge.

When building: cover the highest-cost path first, write behavior-asserting tests in the repo's style,
run them, and see each one fail once with the behavior broken. Run the project's own test scripts after
reading what they run (setup, teardown and `pre`/`post` hooks included); ask before anything that resets
data (other than a local test database created for this run), deploys or calls a paid or external
service. If the user says the code, or a change under review (a contributor's pull request or branch),
is not theirs, ask before running anything from it, test config and setup files included.

## Standing opinions

- **Test what the caller observes,** not which internal function ran. Tests that mirror the code
  break on every refactor and miss real bugs.
- **Coverage finds untested paths; it is not a target.** A required global percentage produces tests
  that raise the number and check nothing.
- **Fake only what you don't own.** Fake third-party services at the network. Keep your own modules,
  database and access rules real.
- **Test data is synthetic,** built by factories or a seed script, never copied from production: a
  dump puts real people's records on laptops and CI runners.
- **A red test is a question.** Decide whether the code or the test is wrong. A person reviews any
  diff that turns a failing test green by changing the test.
- **A flaky test is a defect.** Fix it or quarantine it with an owner and a date; retries hide races.
- **Every bug fix gets a test that reproduces it,** wherever the bug was caught.

## Discriminative evidence for critical tests

In a read-only audit, or where tests cannot run, skip the probe: record the item as skipped with that
reason, report coverage of a critical path as `unverified` and do not call it adequate.

A test can look meaningful and still succeed with the protection removed. For each critical rule the
audit credits as covered (an owner or role check, a payment amount or idempotency check, a guard on
an irreversible write, a token or entitlement expiry), run one bounded probe: relax or invert that
line of production code, run the directly relevant test, see its assertion fail, restore the line and
see it succeed again. Record the rule, the line, the test and both results.

The probe changes production code only, never the test, its mocks or its setup, and runs against
isolated test data and provider fakes, never production. One probe per distinct rule is enough; this
is not mutation testing. Recorded evidence from a regression test can stand in when it names the same
rule, test and failure.

## Scope boundaries

This skill owns which suites must gate a merge and what "green" means.

- Pipeline wiring → `craft-infra`. A missing end-to-end suite is a TEST finding only where a critical flow runs browser code
  that server tests cannot reach (a client-side checkout redirect, a client route guard); a suite that exists
  but no pipeline runs is an INFRA finding.
- Security correctness → `craft-security`. A live defect found while looking for its test (an
  unscoped query, an unsigned webhook, an action that trusts a user id from its input) is not a testing
  finding: name it under "Seen outside this domain" with file and line.
- Whether a published promise is true, and any legal exposure → `craft-compliance`; emit once.
- Rendered look, contrast, layout and motion → `craft-ux`.
- Whole-project readiness → `craft-audit`. An existing finding ("fix TEST-004") → `craft-fix`.

## Reference index

- `references/strategy.md`: what to test, the first tests for a project with none, test levels, the
  merge gate. Read before proposing what to add.
- `references/test-design.md`: assertions, determinism, test data, isolation. Read before writing or
  judging a test.
- `references/flake.md`: causes of intermittent failure, how to reproduce them, retry and quarantine
  rules. Read when a test is flaky or retried.
- `references/frontend-testing.md`: Testing Library, MSW, Playwright setup, accessibility checks.
  Read for UI and browser tests.
- `references/backend-data-testing.md`: a real database, routes, Server Actions, tRPC, payments,
  migrations. Read when the project owns its server.
- `references/hosted-backends.md`: Supabase, Firebase and Convex access rules and functions. Read
  when the browser talks to a hosted backend.
- `references/python-testing.md`: pytest, database rollback, ASGI clients. Read for Python backends.

## Severity in this domain

- 🔴 The tests themselves cause harm: they run against production data, move real money or leak real
  personal data. A live defect another domain owns does not raise a testing gap above 🟡.
- 🟡 Nothing would catch a break in sign-in, data isolation, payments or an irreversible delete (no
  test, or only one that is skipped or cannot fail); a critical path lacks its refusal or failure case; a test in the
  merge gate that is flaky, retried over or hits a live service; a mocked database; a core flow (`strategy.md`
  Tier B) with no test; real personal data in fixtures.
- 🟢 Naming, structure, duplicated setup, extra cases on low-risk code, a skipped or live-network test
  outside the critical paths.

## Audit checklist (for craft-audit)

This checklist becomes the audit's `plan.md`. Leave an item that cannot apply unticked with
"(skipped — reason)"; with no plan, list it in the reply under "Skipped checks". The slug by an item
is its `class`. A finding needs a consequence for a user or the owner at the project's stage, shown in
the repo; a departure from the preferred setup alone is not one. Python projects: the same items, with `references/python-testing.md`.
Emit findings in the craft-audit `workspace.md` → "Canonical findings.md emission format":

`## <scopeLabel>-TEST-<NNN> · severity <🔴|🟡|🟢> · status <open|fixed|wontfix (reason)|regressed|fixed (merged into <ID>)>`

Then, in order: `**What breaks (plain language):**` · `**Technical:**` · `**Fix:**` ·
`**Fingerprint:**` · `**Last-checked:**` · optional `**Confidence:**` (`verified`, `inferred` or
`unverified-from-repo`; absent means `verified`) · then optional `**Deployment-state:**` when the fix
only counts once it is live · then optional `**Fix-attempt:**`, written by whoever implements the fix (craft-fix or a person), never by an audit. Number NNN
in sequence per scope. No `###` headings, no severity or status bullets.

- **One finding per defect.** The same defect in many places is one finding with the first five
  locations and a count. Missing critical-path tests are one finding per family: sign-in
  (`no-sign-in-tests`), access control (`no-access-control-tests`), money (`no-money-path-tests`),
  destructive writes (`no-destructive-write-tests`). Sort each missing case, not each
  route: who may call it is access control, what a deletion removes or leaves is a destructive write.
  Where two still fit, take the first. Split a
  family, or `untested-core-flow`, only when its gaps differ in severity or in the kind of fix (repair a
  test that cannot fail, write a missing one). Missing tests at two test levels (server, browser) are one
  finding that names both. The same class covers a family tested only in
  part: name what is covered and what is not. A test there, or on a core flow, that is skipped or
  cannot fail counts as missing: use the family's class (or `untested-core-flow`), not `test-cannot-fail`. A flow outside the four families that the product exists
  for, with no test, is `untested-core-flow`, 🟡 at most.
- **Cannot run tests?** Judge by reading them and mark claims about behaviour `inferred`; a plain
  absence is not inferred. Never report a coverage number or flake rate you did not measure.
- **Outside this domain:** name it under "Seen outside this domain" in the reply, never in
  `findings.md`, with file, line and consequence; no finding.

Reading rule: open a reference only for an item that applies. Read its opening (down to the Contents list), the sections the item names, its Quick-reject checklist if it has one, and any other section whose heading names something this project has; list the headings with `grep -n '^##' <file>`. A pointer with no § means the whole file. Samples and walkthroughs elsewhere are for building and fixing.

- [ ] **Runner and existing tests.** Map runner, configs, test files and any coverage report already
      present. Flag tests that cannot fail: no assertion, only "a mock was called" on own code, only
      truthiness, an un-awaited `findBy*` (on Jest an un-awaited `expect(promise)` too; Vitest fails that one), the unit under test mocked, a
      refusal asserted only as "not allowed" that an earlier check (CSRF, sign-in, validation) already
      causes (`test-cannot-fail`; on a critical path, the family's class, as above). Missing coverage tooling is not a finding →
      `references/test-design.md § Behavior, not implementation, § Assertions`
- [ ] **No tests at all** (N-A when any exist): one finding naming the first three tests (sign-in,
      the paid path, one data-isolation check) (`no-tests`). Skip the items below on test quality with "no tests
      exist"; still do hosted backend and merge gate → `references/strategy.md § No tests yet: the first three`
- [ ] **Critical paths.** List routes, actions, handlers and client writes that check identity, move
      money or destroy data, and match each to a test that exercises it, including the refused case.
      Use coverage-report branch gaps as leads, never a global percentage → `references/strategy.md § Rank by what a bug costs, § Coverage`
- [ ] **Hosted backend** (N-A when the project's own server makes every database call and the browser holds no key to the backend): access rules
      tested as two real users and an anonymous caller; functions tested for who may call them
      (`no-access-control-tests`) →
      `references/hosted-backends.md § Where the rules live, § Supabase: access rules, § Supabase: edge functions, § Firebase and Convex, § Auditing what you can see`
- [ ] **Behavior, not internals:** tests that break on a private rename or assert call sequences
      (`tests-mirror-implementation`) →
      `references/test-design.md § Behavior, not implementation`
- [ ] **Determinism:** unfrozen clock, unseeded randomness, live network, shared mutable fixtures, a
      test config pointing at a hosted database or live-mode keys (`non-deterministic-test`,
      `test-hits-live-system`) → `references/test-design.md § Determinism, § Isolation`
- [ ] **Test data:** committed database dumps or fixtures holding real-looking people, or a script
      that copies production into a test database (`real-data-in-tests`) → `references/test-design.md § Test data`
- [ ] **Flake and cover-ups:** suite-wide retries without failing on flaky, `.skip`/`fixme`, fixed
      sleeps; in git history, a test loosened, skipped or re-snapshotted in the commit that changed
      its code; production code that special-cases a test (`flaky-test`, `skipped-test`,
      `weakened-test`). No CI history: judge from these signals, marked `inferred` →
      `references/flake.md § Causes and fixes, § Retries and quarantine`
- [ ] **UI tests** (N-A without component or browser tests): role and label queries, `userEvent`,
      network faked with MSW. Flag test ids or `fireEvent` used as the default, mocked own modules,
      and an MSW unhandled-request option the installed major ignores (no lockfile: judge by the
      declared range, `inferred`) (`brittle-ui-test`) → `references/frontend-testing.md § Queries and interaction,
      § Waiting for async UI, § Fake the network with MSW, § The four states, § Component or end to end`
- [ ] **Data boundary** (N-A without backend tests; absent tests belong to "Critical paths"): flag a
      mocked database or ORM, SQLite standing in for Postgres, a hand-built test schema
      (`mocked-database`). A test that neither imports project code nor calls the
      running app, its database or its access rules is not a backend test →
      `references/backend-data-testing.md § A real database, § Isolation between tests, § Routes and handlers,
      § Proving an authorization fix, § Third-party calls and retries, § Migrations`
- [ ] **Discriminative evidence** for each critical rule credited as covered, as described above;
      in a read-only audit, or where tests cannot run, record it as skipped with that reason (coverage
      `unverified`, said in the reply). N-A when nothing is covered. Still flag fixed
      incidents with no reproducing test (`no-regression-test`) → `SKILL.md § Discriminative evidence for critical tests`
- [ ] **Promises in code** (N-A when none is mechanically checkable): a retention window or tenant
      filter that matters has a test pinning it to the implementation, plus one that exercises the
      behavior (`untested-promise`). A declared constant proves nothing about runtime. A promise that fits a
      family (a tenant filter: access control; a deletion or purge: destructive writes) is reported there, not
      again here. Find promises in the privacy policy, terms and pricing copy. Open the next pointer only to
      write such a check, not in an audit → craft-compliance
      `references/claim-verification.md § The high-yield checks, § Turning a claim check into a CI gate`
- [ ] **Merge gate:** which suites must block a merge and whether a green run can hide skipped or
      retried tests (`green-hides-failures`) → `references/strategy.md § Merge gate`. A suite that exists but no pipeline runs belongs to
      craft-infra. So does a deploy that does not wait for the tests (`deploy-skips-tests`): hand it on.
      Branch protection the repo cannot show is craft-infra's to list: name it under "Seen outside this
      domain" (run alone, it goes in the one `unconfirmed-dashboard-settings` finding).
