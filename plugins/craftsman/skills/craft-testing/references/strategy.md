# Testing Strategy

Spend the testing effort where failure is expensive, prove those paths through their real parts, and
skip tests that only raise a number. Three real tests on sign-in, payment and isolation protect an
MVP better than two hundred unit tests asserting that mocks returned what they were told to.

How the pipeline runs the suites (runners, caching, shards) belongs to craft-infra `ci-cd.md`; this
file decides which suites block a merge.

## Contents

- [Rank by what a bug costs](#rank-by-what-a-bug-costs)
- [No tests yet: the first three](#no-tests-yet-the-first-three)
- [Test levels](#test-levels)
- [What not to test](#what-not-to-test)
- [Coverage](#coverage)
- [Merge gate](#merge-gate)
- [Later, once the critical paths hold](#later-once-the-critical-paths-hold)

## Rank by what a bug costs

Easy-to-test code (formatters, pure helpers) is usually low-risk code, so rank by damage instead.

- **Tier A: a breach, lost data or lost money.** Sign-in, access control (can user A read or write
  user B's data?), payments and entitlements, deletes (account deletion included), irreversible state
  changes. These are tested against real logic: real database, real auth check.
- **Tier B: visible and recoverable.** Creating the main record, the primary list, onboarding.
- **Tier C: cosmetic or self-correcting.** Formatting, display-only values, internal tools.

To triage an untested repo, list every route, action, handler and client-side write that checks
identity or changes the database, and start there. When the browser writes to a hosted backend
directly, the access rules are those handlers (`hosted-backends.md`). `DELETE
/api/orgs/:id/members/:userId` deserves three tests (owner can, member cannot, another org cannot)
before any date formatter gets one.

## No tests yet: the first three

Do not propose a pyramid to a project with nothing. Propose these, in this order:

1. **Sign-in.** A browser test: a seeded user signs in and sees their own data; a wrong password
   does not get in.
2. **The paid path.** A server-side test: the amount charged comes from the server, not the request;
   a retry does not charge twice; the webhook that grants access refuses an unsigned or forged event.
   With no payments, take the write users would least forgive losing.
3. **One data-isolation check.** Two real users: B cannot read, change or delete A's record, and a
   signed-out caller cannot either.

The minimum harness: the runner the framework template ships (else Vitest) plus Playwright, or
pytest; a `test` script; synthetic seed data; a disposable local database. Adding a runner is a new
dependency, so say which before installing it. Once these three are green in CI, grow toward 5 to 15
integration tests on Tier A (a Craftsman starting default; tune it to the project), adding failure
cases (expired token, declined card, partial write).

## Test levels

| Level | Catches | Misses | How many |
| --- | --- | --- | --- |
| Unit | Complex pure logic: pricing, permission resolution, state machines | Wiring, real queries, auth | Where there is real logic, not one per file |
| Integration | The seams: handler, auth, query and schema together | Browser behavior, cross-page journeys | Most of the suite |
| End to end | Whether the shipped flow works at all | Which layer broke; exhaustive cases | A few critical journeys |

For a typical TypeScript web app, default to this shape (the "testing trophy"): a static base of type
checking, lint and runtime validation, a large integration layer, a thin end-to-end cap. Its bugs
live in the seams, such as an action that forgets to re-check authorization or a query that is wrong
against the real schema. A test needing more than one or two mocks to stand up wanted to be an
integration test.

Use a unit-heavy pyramid where the risk really is in computation.

## What not to test

- Framework and library internals (routing works, React re-renders, the ORM builds SQL, the payment
  SDK sends requests). Test your use of them.
- What the type checker already proves.
- Getters, passthroughs, re-exports.
- Snapshots of whole component trees or large objects: they break on every intended change and get
  re-recorded unread. A snapshot of a small, stable serialized value is fine.
- Glue code with database, auth and logger all mocked: it tests the test's own wiring. Replace it
  with an integration test.

## Coverage

Coverage says which lines ran, not whether a bug would be caught.

- Read it for the Tier A modules and look at what never ran: an untested branch in an authorization
  check or payment path is a finding.
- If the project gates on coverage, scope the gate to Tier A directories and use branch coverage. A
  repo-wide percentage rewards tests with no real assertion.
- No coverage tooling is missing visibility, not a finding. Report a gap only when you can show a
  Tier A path or branch is untested (a Tier B core flow with no test at all is `untested-core-flow`,
  🟡 at most).

## Merge gate

**Blocks every pull request:** type check, lint, unit and integration tests.

**Blocks merge to the deploy branch:** the critical-flow end-to-end tests (and later load and
contract suites). Move them earlier if they are fast and stable.

Each critical sign-in and payment flow that runs browser code server tests cannot reach has a
happy-path test in a real browser among them (provider in
test mode or faked, never live keys): broken checkout navigation or a return redirect can leave every
server-side test green. Where the pages are rendered on the server and no critical flow depends on
browser code that server tests cannot reach, a missing browser suite is not a finding (critical routes
with no test are the critical-path findings, whatever the level).

**Green means** every required test ran and succeeded for a real reason. Skipped or `fixme` tests on
a critical path, commented-out assertions and suite-wide retries make green untrue; surface them in
the gate. A flaky test leaves the blocking set for a tracked lane with an owner and a date
(`flake.md`), never silently.

## Later, once the critical paths hold

Only then: full failure-path coverage of Tier A and B, contract tests between separately deployed
services and for outside APIs the app depends on, load tests where there is a latency or throughput target, and mutation testing (for
example Stryker) on Tier A modules to check that the tests detect injected bugs. Proposing any of
these to a project whose critical paths are untested spends the effort in the wrong place.
