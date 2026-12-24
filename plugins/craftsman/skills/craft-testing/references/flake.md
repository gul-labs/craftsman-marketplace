# Flaky Tests

A flaky test succeeds and fails on the same code. It teaches the team that red means "run it again",
and then a real regression gets the same treatment. Treat it as a deterministic bug with a hidden
input (time, order, concurrency, a leaked handle, the network): find the input, then apply the fix
for that cause.

## Contents

- [Reproduce on demand](#reproduce-on-demand)
- [Causes and fixes](#causes-and-fixes)
- [Retries and quarantine](#retries-and-quarantine)

## Reproduce on demand

Run the file many times with the project's installed runner or its `package.json` script:

```bash
# Vitest
./node_modules/.bin/vitest run path/to/flaky.test.ts --repeats=50 --bail=1
# Jest has no repeat option, so loop; the subshell stops at the first failure and returns its exit code
(for i in $(seq 50); do ./node_modules/.bin/jest path/to/flaky.test.ts --runInBand || exit "$?"; done)
# Playwright
./node_modules/.bin/playwright test flaky.spec.ts --repeat-each=50
```

Then change one thing at a time to find the cause:

| Change | If the result changes, suspect |
| --- | --- |
| Run alone, then inside the full suite | Shared state or contention |
| Shuffle order (Vitest `--sequence.shuffle`, Jest `--randomize`) | Order dependence |
| One worker (Playwright `--workers=1`, Vitest `--maxWorkers=1`, Jest `--runInBand`) | Contention |
| Pin `TZ` and freeze the clock | Time |
| Make unhandled network calls errors | Live I/O |

A shuffled run prints its seed; replay it (`--sequence.shuffle --sequence.seed=<n>`, Jest `--randomize --seed=<n>`) while fixing: the
seed alone runs the files in their usual order, and the failure seems gone. If
a test fails only after some other test, run halves of the preceding files to find the polluter. The
polluter is the bug.

## Causes and fixes

**Time.** Fails overnight, near month ends or in another time zone; compares against `Date.now()`.
Fix: inject a clock or fake the timers, start the runner with `TZ=UTC` (`test-design.md`). A value
captured at module load (`const START = Date.now()`) is read before `beforeEach` runs: fake before
importing.

**Missing await.** Fails on a slower machine, React `act()` warnings, a sleep added "to fix it". Fix:
await the condition (`findBy*`, `waitFor`, Playwright's web-first `expect`), never a duration.
Fire-and-forget code with nothing to await needs a completion signal.

The exception is proving something never happens (no second notification): an immediate absence check
succeeds before a delayed duplicate appears. Advance fake timers past a stated window or, where the
clock cannot be faked, observe for that bounded window, then assert.

**Order and shared state.** Green alone, red in the suite. Look for module singletons, shared rows,
`process.env.X` left changed, globals, spies not restored. Fix: give each test its own data and
restore what it changes. `vi.resetModules()` only affects imports made afterwards:

```ts
// Vitest 5: a top-level import keeps the old instance
beforeEach(() => vi.resetModules());

it("starts with an empty cache", async () => {
  const { cache } = await import("../src/cache");
  expect(cache.size).toBe(0);
});
```

**Leaked resources.** "Did not exit", open-handle warnings, one test's handler answering another. Fix:
every acquire has a release (server, pool, interval, listener; `server.resetHandlers()` for MSW). Find
the culprit with Jest `--detectOpenHandles` or Vitest `--reporter=hanging-process`.

**Live network.** Fails with outages, rate limits or someone else's changes to a shared sandbox. Fix:
fake third parties at the network (`frontend-testing.md`) and run a disposable local database
(`backend-data-testing.md`).

**Animation and navigation (browser tests).** A click lands mid-transition, screenshots differ by a
few pixels, `waitForTimeout` before an action. Fix: web-first assertions, and animations off as in
`frontend-testing.md`, "Playwright setup".

**Parallel contention.** Green with one worker, red with several; `EADDRINUSE`; clobbered temp files.
Fix: give each worker its own database, port and temp directory, or bind port `0`.

```ts
// Vitest: VITEST_POOL_ID stays within maxWorkers; VITEST_WORKER_ID keeps growing
const slot = process.env.VITEST_POOL_ID ?? "";
if (!/^\d+$/.test(slot)) throw new Error("VITEST_POOL_ID must be all digits"); // it goes into SQL
const dbName = `test_db_${slot}`;
```

Jest uses `process.env.JEST_WORKER_ID`; Playwright uses `testInfo.parallelIndex`. Running serially
confirms the cause but leaves the bug in place.

## Retries and quarantine

**Suite-wide retries hide bugs.** A retry turns a real race, in the test or the product, into green.
Two retry setups are acceptable:

- One retry in CI together with Playwright's `failOnFlakyTests`: it records a trace and the run still
  fails.
- Retries scoped to one test or project whose nondeterminism is outside your code, such as a smoke
  test against a deployed environment, with flaky results reported.

A retry on a unit or component test is covering one of the causes above.

To catch order and contention flake while a test is new, run the suite in CI shuffled and in
parallel, not only serially.

**Quarantine what you cannot fix today.** Move it out of the blocking gate into a lane that still runs,
open a tracking ticket that links the failing run and names the suspected cause and an owner, and give
it a date to be fixed or deleted. A `skip` with no record is a deleted test that looks alive.
