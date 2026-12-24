# Test Design

A trustworthy test fails only when behavior is wrong, gives the same verdict every run, and owns the
data it needs. Examples are Vitest; in Jest, read `jest.` for `vi.`.

## Contents

- [Behavior, not implementation](#behavior-not-implementation)
- [Sample: behavior assertion](#sample-behavior-assertion)
- [Determinism](#determinism)
- [Assertions](#assertions)
- [Test data](#test-data)
- [Sample: data factory](#sample-data-factory)
- [Isolation](#isolation)

## Behavior, not implementation

Ask whether the assertion would still be correct if someone rewrote the code without changing what
the caller observes.

Where to point the assertion: a function's return value or thrown error; a handler's status, body and
persisted row; what a component shows the user; the columns read back after a write.

Mock only boundaries you don't own: the payment provider, a third-party API, the clock. Spying on
your own repository or service to check it was called replaces the test with a tautology.
`toHaveBeenCalledWith` on an external boundary is legitimate when it is the only observable signal
(the amount you charged).

## Sample: behavior assertion

```ts
// Vitest: passes even if no email goes out, breaks if sendEmail is renamed
it("registers a user", () => {
  const sendEmail = vi.spyOn(mailer, "sendEmail");
  registerUser({ email: "a@example.test" });
  expect(sendEmail).toHaveBeenCalled();
});

// Vitest: asserts the effect, survives any internal refactor
it("sends a welcome email to a new user", async () => {
  await registerUser({ email: "a@example.test" });
  expect(await testMailbox.messages()).toContainEqual(
    expect.objectContaining({ to: "a@example.test", subject: "Welcome" }),
  );
});
```

## Determinism

A test has no hidden inputs: every value that affects the verdict is a literal or something the test
controls.

**Clock.** Prefer passing time in (`now: () => Date`). Where the code cannot take it, fake the timers:

```ts
// Vitest 5
beforeEach(() => vi.useFakeTimers({ now: new Date("2026-01-15T12:00:00Z") }));
afterEach(() => vi.useRealTimers());

it("expires a token 60 minutes after issue", () => {
  const token = issueToken();
  vi.advanceTimersByTime(60 * 60_000 - 1);
  expect(isExpired(token)).toBe(false); // without this, a token that is always expired passes
  vi.advanceTimersByTime(2);
  expect(isExpired(token)).toBe(true);
});
```

**Randomness.** Seed generated data (`faker.seed(42)` in `beforeEach`), stub ID generators when an ID
is asserted, never assert on real entropy.

**I/O.** No live network in unit or integration tests (fake HTTP with MSW; `responses` or `respx` in
Python). Files go to a temp directory the test creates and removes. A test configuration that points
at a hosted database or holds live-mode keys is a finding, whatever the tests do today.

**Time zone and locale** differ between a laptop and CI. Write dates with an explicit `Z`
(`new Date(2026, 0, 15)` is local midnight), start the runner with `TZ=UTC`, and give formatters and
sort comparisons an explicit locale.

## Assertions

- Assert the value, not truthiness: `toEqual`, `toHaveLength`, the exact field.
- A test with no assertion, or one only inside a loop or branch that may not run, cannot fail. For
  async rejections use `await expect(promise).rejects.toThrow("Unauthorized")`, naming the error: a
  bare `toThrow()` also accepts a crash for the wrong reason.
- One behavior per test. Use `it.each` or `pytest.mark.parametrize` with literal expected values for
  many inputs; no loops, conditionals or computed expectations.
- Assert the fields the behavior is about, not `createdAt` and generated IDs.
- Snapshot only small, stable output, preferably inline. A snapshot updated unread is switched off.
- Name the result and the condition: "returns 403 when the caller is not the owner".

## Test data

Each test builds the minimum it needs through a factory with valid defaults and explicit overrides,
so the override shows the precondition under test. A shared mutable fixture hides it and couples
tests to each other. Shared read-only reference data is fine.

**Synthetic only.** Fixtures and seeds are generated, not exported from production: a dump copies
real people's records onto laptops, CI logs and the repo's history. Look for committed `.sql`, `.dump`
or `.csv` files with real-looking names and addresses, and scripts that copy a hosted database into a
test one. Use reserved domains (`example.test`) so a test email cannot reach anyone. For a bug that
only real data shows, reproduce its shape with invented values.

## Sample: data factory

```ts
// Vitest 5: fresh, owned data on every call
function makeUser(over: Partial<User> = {}): User {
  return {
    id: crypto.randomUUID(),
    email: faker.internet.email({ provider: "example.test" }),
    role: "member",
    createdAt: new Date("2026-01-01T00:00:00Z"),
    ...over,
  };
}
```

Derive the factory's type from the schema (`typeof users.$inferInsert`, a Zod type) so it cannot
produce rows production would reject.

## Isolation

Tests succeed alone, in any order and in parallel.

- No test reads a row or a variable another test wrote.
- Restore what you change: spies (`vi.restoreAllMocks()`), mock history (`vi.clearAllMocks()`, on by
  default from Vitest 5), timers, `process.env.X`, module singletons. In pytest, an autouse `yield`
  fixture does the same.
- Database reset (rollback, truncate, a database per worker): `backend-data-testing.md`.
