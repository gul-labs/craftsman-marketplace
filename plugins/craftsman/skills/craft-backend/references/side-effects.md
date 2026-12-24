# Side Effects

A half-finished mutation is often worse than a failed one: the customer is charged and has no order, or
has a confirmation for an order that was rolled back. Three habits prevent most of it: related writes
commit together, anything that leaves the database happens after the commit, and everything can safely
run twice.

> **Scope split.** This file owns ordering, idempotency, outside calls, jobs, and the sending rules for
> email and SMS. Constraints and transaction mechanics are **`craft-db`** → `integrity.md`. Timeout,
> retry and backoff values are **`craft-infra`** → `scale-resilience.md`; the platform's scheduler
> configuration is `craft-infra` too. Alerts on failed or missed jobs are **`craft-observability`** →
> `operational-readiness.md`.
>
> Writes inside one database that can half-finish, including an event row committed before an effect made only of
> database writes, are `craft-db`'s `non-atomic-write`. The order between a database write and an outside
> call is this skill's, an event row committed before an effect that calls another service included: a
> failed effect is then skipped on the retry as already seen (`side-effect-no-idempotency`).

## Contents

- [Order: commit, then act](#order-commit-then-act)
- [No queue yet](#no-queue-yet)
- [The outbox](#the-outbox)
- [Idempotency keys](#idempotency-keys)
- [Idempotency record in Postgres](#idempotency-record-in-postgres)
- [Outside calls](#outside-calls)
- [Handlers that run twice](#handlers-that-run-twice)
- [Claiming a job](#claiming-a-job)
- [Scheduled work](#scheduled-work)
- [Email and SMS](#email-and-sms)
- [Quick-reject checklist](#quick-reject-checklist)

## Order: commit, then act

Writes that belong together go in one transaction. Emails, webhooks, charges and other network calls stay
outside it: a rollback cannot undo them, and a slow provider would hold locks and a connection.

```ts
// TypeScript, any database client with a transaction helper
const order = await db.transaction(async (tx) => {
  const order = await tx.orders.create(input);
  await tx.auditLog.create({ orderId: order.id, event: "created" });
  return order;
});
await queue.enqueue("send-confirmation", { orderId: order.id }); // after commit, not in a finally block
```

**Exception:** a queue stored in the same database (pg-boss, Supabase Queues, Procrastinate, a Convex
scheduler call inside a mutation) should enqueue on the same transaction. Then the job exists exactly when
the data does. Check that the enqueue really uses the transaction's connection.

If the worker reads from a replica, the row may not be there yet: read from the primary or retry.

## No queue yet

In a serverless function, work started without `await` may be cut off when the response is sent.

- `await` it if it is short and the user needs the outcome.
- `after()` in Next.js, `waitUntil` on Vercel and Cloudflare, and `EdgeRuntime.waitUntil` on Supabase keep
  the function alive, but the work is not retried. They suit analytics and cache warming.
- Email, payments and anything a user would miss need durable work: a queue in the existing Postgres, or a
  hosted runner (Inngest, Trigger.dev, Vercel Workflows, Temporal). Choose the one that adds the fewest
  new parts to this project.

FastAPI's `BackgroundTasks` runs in the web process and is lost in a crash, or in a restart that outlasts
the platform's grace period: treat it like `after()`.

## The outbox

Between "committed" and "enqueued" a crash loses the job without an error. Where that matters and the queue
is a separate system, write the job as a row in the same transaction and let a relay send it.

```sql
-- Postgres: the relay claims a batch, so several relays can run
SELECT id, type, payload FROM outbox_events
WHERE status = 'pending' AND next_attempt_at <= now()
ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED;
```

Enqueue each row, then mark it `sent` in the same transaction as the claim. A crash in between sends it
twice, so consumers must tolerate duplicates. On failure raise `attempts` and move `next_attempt_at`. After
a set number of failures mark the row `dead` and alert, so one bad event does not block the rest. Delete
sent rows on a schedule. This is the one place where a short enqueue inside a transaction is acceptable.

For work whose loss is harmless, enqueueing after commit is enough.

## Idempotency keys

Users double-click, networks retry, and a client that times out cannot know whether the charge went
through. Any endpoint where a repeat costs money, sends a message or creates a duplicate needs a key.

The client creates one key per intent (when the checkout opens, not on each click) and reuses it for every
retry. A different card or amount is a new attempt with a new key, allowed only once the earlier attempt is
known to have failed. While its outcome is unknown, refuse the new one and look the charge up first: to the
provider, two keys are two charges. On Stripe, confirm the order's one PaymentIntent again with the new
card. A new amount needs a cancel first (`§ Outside calls`).

**What a repeat with the same key does:**

| State of the first attempt | Stored as | The repeat |
| --- | --- | --- |
| Still running | `pending`, lease valid | `409 REQUEST_IN_PROGRESS`. Does not call the provider |
| Known success | `complete` | Returns the stored response. Does not call the provider |
| Known failure (the provider declined) | `declined` | Returns the same decline. Does not call the provider |
| Unknown (timeout, lost connection, provider 5xx, crash) | `pending`, lease expired | Takes over and repeats the call with the same provider key, so the provider returns the first result instead of charging again |
| Unknown, and near the provider's key retention limit | `pending`, too old | Does not call the provider. A person or a reconciliation job looks the charge up |
| Any state, but the request differs | unchanged | `422 IDEMPOTENCY_KEY_REUSED` |

A timeout is not a failure. Recording it as one invites a second charge.

**The key belongs to the caller.** Store and look it up by account, operation and key together, with the
account taken from the session. A lookup by key alone can hand one customer another customer's response (that exposure is
`craft-security`'s finding alone when it is in the run: name it there and write no finding here for the
missing account in the lookup).

**When the mutation only touches your database** it is simpler: insert the key with
`ON CONFLICT (account_id, operation, key) DO NOTHING RETURNING key`, do the work and store the response, all
in one transaction. A concurrent repeat waits for the first commit, gets no row back, and reads the stored
response.

## Idempotency record in Postgres

```sql
-- Postgres
CREATE TABLE idempotency_records (
  account_id   text NOT NULL,
  operation    text NOT NULL,
  key          text NOT NULL,
  request_hash text NOT NULL,
  status       text NOT NULL CHECK (status IN ('pending', 'complete', 'declined')),
  response     jsonb,
  lease_until  timestamptz NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, operation, key)
);
ALTER TABLE orders ADD COLUMN payment_key text; -- the one key whose charge is pending or paid
```

```ts
// Node, Postgres through any client with query(sql, params) and a transaction helper that rolls back on a throw
type Outcome = { status: number; body: unknown };

export async function createCharge(
  accountId: string, // from the session, never from the request
  key: string,       // parsed: a UUID
  input: { orderId: string; amount: number }, // amount computed on the server and fixed on the order
): Promise<Outcome> {
  const id = [accountId, "charge", key];
  const requestHash = sha256(JSON.stringify([input.orderId, input.amount]));

  // 1. Reserve before calling the provider. The primary key decides the race, so there is no read first.
  const isNew = await db.transaction(async (tx) => {
    const reserved = await tx.query(
      `INSERT INTO idempotency_records (account_id, operation, key, request_hash, status, lease_until)
       VALUES ($1, $2, $3, $4, 'pending', now() + interval '2 minutes')
       ON CONFLICT (account_id, operation, key) DO NOTHING RETURNING key`,
      [...id, requestHash],
    );
    if (reserved.rows.length === 0) return false; // a repeat of this key
    const order = await tx.query( // a new key: claim the order, so that a second key cannot charge it too
      `UPDATE orders SET payment_key = $1, status = 'payment_pending'
       WHERE id = $2 AND account_id = $3 AND amount = $4 AND status = 'unpaid' RETURNING id`,
      [key, input.orderId, accountId, input.amount],
    );
    if (order.rows.length === 0) // the throw also undoes the insert
      throw new AppError(ErrorCode.CONFLICT, "This order has changed, or is paid or being paid", 409);
    return true;
  });
  if (!isNew) {
    const { rows: [seen] } = await db.query(
      `SELECT request_hash, status, response, created_at < now() - interval '23 hours' AS too_old
       FROM idempotency_records WHERE account_id = $1 AND operation = $2 AND key = $3`,
      id,
    );
    if (seen.request_hash !== requestHash)
      throw new AppError(ErrorCode.IDEMPOTENCY_KEY_REUSED, "This key was used for a different request", 422);
    if (seen.status !== "pending") return seen.response; // same answer again, success or decline
    if (seen.too_old)
      throw new AppError(ErrorCode.UPSTREAM_UNAVAILABLE, "We are still confirming this payment", 503);
    const claimed = await db.query( // only one repeat wins an expired lease
      `UPDATE idempotency_records SET lease_until = now() + interval '2 minutes'
       WHERE account_id = $1 AND operation = $2 AND key = $3
         AND status = 'pending' AND lease_until < now() RETURNING key`,
      id,
    );
    if (claimed.rows.length === 0)
      throw new AppError(ErrorCode.REQUEST_IN_PROGRESS, "This payment is already being processed", 409);
  }

  // 2. Call the provider. The key is the same on every attempt.
  let status: "complete" | "declined" = "complete";
  let outcome: Outcome;
  try {
    const charge = await billing.charge(input, { idempotencyKey: `${accountId}:charge:${key}` });
    outcome = { status: 201, body: { chargeId: charge.id } };
  } catch (err) {
    if (!isDecline(err)) { // outcome unknown: the row stays pending, and the client repeats with this key
      logger.error({ err, key }, "charge outcome unknown"); // needs the safeErr serializer: error-contract.md
      throw new AppError(ErrorCode.UPSTREAM_UNAVAILABLE, "We could not confirm the payment yet", 503);
    }
    status = "declined";
    outcome = handleError(new AppError(ErrorCode.PAYMENT_DECLINED, "The card was declined", 402));
  }

  // 3. Record the result outside the try. If this write fails, the row stays pending and a repeat
  //    runs step 2 again with the same provider key.
  await db.transaction(async (tx) => {
    const closed = await tx.query(
      `UPDATE idempotency_records SET status = $4, response = $5
       WHERE account_id = $1 AND operation = $2 AND key = $3 AND status = 'pending' RETURNING key`,
      [...id, status, JSON.stringify(outcome)],
    );
    if (status === "declined" && closed.rows.length > 0) // free the order for a new key
      await tx.query(
        `UPDATE orders SET payment_key = NULL, status = 'unpaid'
         WHERE id = $1 AND account_id = $2 AND payment_key = $3 AND status = 'payment_pending'`,
        [input.orderId, accountId, key],
      );
  });
  return outcome;
}
```

What makes this hold:

- **`isDecline` is narrow.** It is true only when the provider states that no money moved
  (`StripeCardError`). Everything else counts as unknown.
- **The lease is longer than the provider timeout,** including the SDK's own retries. Two minutes is a
  Craftsman starting default for a 30-second timeout: tune it to yours.
- **The age limit is shorter than the provider's retention.** Stripe API v1 keeps keys for at least 24
  hours and may treat the key as new after that (verified 2026-12), hence 23. Check your provider.
- **A reconciliation job closes old pending rows.** Send your order id as metadata, look the charge up, and
  let the verified webhook settle it. Stripe v1 also replays a stored 500 for the same key, so a retry alone
  may never resolve one.
- **Keep the record longer than a client can retry,** then delete `complete` and `declined` rows on a
  schedule, or the table grows without limit. Do not delete pending rows.
- **The key guards one attempt, not the order.** `orders.payment_key` is the lasting guard: at most one
  payment per order that is pending or paid. Only a known failure clears it. The reconciliation job may do so
  when the lease has expired and the provider reports the attempt failed or cancelled: it closes the row and
  clears the claim in one transaction, as step 3 does, with `lease_until < now()` in the first update. Finding
  no charge is not proof, because the request may still be on its way. Past the age limit, a person decides.
- **No secrets in the stored response.** Store only what the client receives.

## Outside calls

```sql
-- Postgres. The invariant: an order's amount changes only while it is 'unpaid', so the claim freezes it.
ALTER TABLE orders ADD COLUMN payment_attempt int NOT NULL DEFAULT 0, ADD COLUMN payment_intent_id text;
-- reprice: no row means a payment is in progress or done
UPDATE orders SET amount = $3 WHERE id = $1 AND account_id = $2 AND status = 'unpaid' RETURNING id;
-- claim
UPDATE orders SET status = 'payment_pending'
WHERE id = $1 AND account_id = $2 AND status IN ('unpaid', 'payment_pending')
RETURNING amount, payment_attempt, payment_intent_id;
-- attach: a slow request from an earlier attempt gets no row
UPDATE orders SET payment_intent_id = $4
WHERE id = $1 AND account_id = $2 AND payment_attempt = $3 AND status = 'payment_pending' RETURNING id;
-- reopen after a refusal that created no intent (orders.reopenUnstarted)
UPDATE orders SET status = 'unpaid', payment_attempt = payment_attempt + 1
WHERE id = $1 AND account_id = $2 AND payment_attempt = $3 AND payment_intent_id IS NULL AND status = 'payment_pending' RETURNING id;
-- reopen, only after the intent is cancelled
UPDATE orders SET status = 'unpaid', payment_intent_id = NULL, payment_attempt = payment_attempt + 1
WHERE id = $1 AND account_id = $2 AND payment_intent_id = $3 AND status = 'payment_pending' RETURNING id;
```

```ts
// stripe-node 23: claim, call with a stable key, attach the result. Each `orders` method is one statement above.
// Use this or createCharge for an order, never both.
const claim = await orders.claim(orderId, accountId);
if (!claim) return orders.getPaymentResult(orderId, accountId); // already paid or cancelled
const intent = claim.payment_intent_id
  ? await stripe.paymentIntents.retrieve(claim.payment_intent_id) // a repeat reuses the first one
  : await stripe.paymentIntents.create(
      { amount: claim.amount, currency: "usd", metadata: { orderId } },
      { idempotencyKey: `order:${accountId}:${orderId}:${claim.payment_attempt}` }, // new after a reopen
    ).catch(async (err) => {
      // Stripe refused the request itself (an amount below its minimum): no intent exists, so free the order,
      // or it stays payment_pending with no way back. Any other failure may have created one: keep the claim.
      if (err instanceof Stripe.errors.StripeInvalidRequestError)
        await orders.reopenUnstarted(orderId, accountId, claim.payment_attempt);
      throw err;
    });
if (intent.amount !== claim.amount) { // some code broke the invariant: never "fix" the intent here
  logger.error({ orderId, intentId: intent.id }, "payment.amount.mismatch"); // alert on this
  throw new AppError(ErrorCode.CONFLICT, "This order cannot be paid right now", 409);
}
if (!(await orders.attach(orderId, accountId, claim.payment_attempt, intent.id)))
  throw new AppError(ErrorCode.CONFLICT, "This order has changed. Please reload", 409);
// Creating an intent moves no money. The verified webhook marks the order paid, only if `amount_received` equals
// its amount: otherwise release nothing and alert a person. A server that also confirms the intent
// (`confirm: true`) charges, and needs the record and age limit above.
```

```ts
// Before repricing an order in payment_pending. If Stripe refuses the cancel, the payment stands: let it throw.
const current = await stripe.paymentIntents.retrieve(intentId);
if (current.status !== "canceled") await stripe.paymentIntents.cancel(intentId);
await orders.reopen(orderId, accountId, intentId); // then reprice, and the next claim creates a new intent
```

- **Notice failures that do not throw.** `supabase-js` and Resend return `{ data, error }`. A call whose
  `error` is never read reports success to the user when nothing happened. Search for `await supabase.` and
  `emails.send(` with no check of `error`. `fetch` does not throw on 4xx or 5xx either.
- **Do not swallow the ones that do.** A `catch` that logs and continues turns a failed payment into a
  completed order.
- **Tell the provider too.** Cancelling a subscription has to cancel it at the payment provider. A local
  flag alone keeps charging the customer. So does deleting an account while its subscription stays live:
  the deletion handler cancels it at the provider (`outside-failure-ignored` when it does not, 🔴 for a
  subscription that renews).
- **Store the provider's id** (charge, message, subscription). Without it nobody can refund or trace.
- **Set a timeout** on every call (values: `craft-infra` → `scale-resilience.md`). A missing one is this
  skill's `missing-timeout`; on a call to a model provider it is `craft-ai`'s when that skill is in the run.
- **Decide who finishes the job.** After the pending row is committed, a failed call is retried by a job, by
  the user, or by reconciliation. Name which one in the code.

## Handlers that run twice

Queues and webhooks can deliver the same message twice, so every handler must tolerate it. (Some webhooks are
never sent again after a failure: `auth.md § Incoming webhooks`.) A repeat that only sends an extra message
is 🟡, or 🟢 when it takes a crash between the send and its record.
In order of preference:

1. **Naturally repeatable:** set a value, or upsert by a stable key.
2. **Claim in one statement.** Reading the status and then acting lets two workers both see "paid".

   A crashed claim is only retried if something delivers the job again after the claim expires: schedule a
   sweep that re-enqueues stale `fulfilling` rows. With no outside call, drop the claim and do the status
   change and the effect in one transaction.
3. **A unique constraint:** `INSERT … ON CONFLICT (order_id) DO NOTHING RETURNING id`, in the same
   transaction as the effect. Name the deduplication columns: without a target, a collision on any other
   unique key also returns no row, and real work is dropped as "already done". Catching the violation instead
   breaks inside a Postgres transaction: every later statement fails and the commit rolls back, unless the
   insert has its own savepoint.
4. **A stable key on the outside call.** Use the job's own id or the entity id, not a value generated inside
   the attempt. Resend and Stripe both accept one.

When retries run out, the failure must be visible: a dead-letter queue or a failure hook that alerts.

BullMQ workers renew a job's lock while they run and return stalled jobs to the queue by default. A
CPU-heavy handler can block the renewal, and then the job runs twice: yield to the event loop or use a
sandboxed processor.

## Claiming a job

```ts
// Node, Postgres through any client with query(sql, params) and a transaction helper
const { rows } = await db.query( // check and claim together; an expired claim can be taken over
  `UPDATE orders SET status = 'fulfilling', claimed_at = now()
   WHERE id = $1 AND (status = 'paid'
     OR (status = 'fulfilling' AND claimed_at < now() - interval '5 minutes'))
   RETURNING id`,
  [orderId],
);
if (rows.length === 0) return; // done, or another worker holds the claim
const label = await carrier.buyLabel(orderId, { idempotencyKey: `label:${orderId}` });
await db.transaction(async (tx) => { // the database effect and the completion mark commit together
  const done = await tx.query(
    `UPDATE orders SET status = 'fulfilled' WHERE id = $1 AND status = 'fulfilling' RETURNING id`,
    [orderId],
  );
  if (done.rows.length === 0) return; // another worker finished first
  await tx.query(`INSERT INTO shipments (order_id, label_id) VALUES ($1, $2)`, [orderId, label.id]);
});
```

## Scheduled work

- **Keep the schedule in code,** where it is reviewed and survives a fresh deploy. A `cron.schedule(…)` call
  in a committed migration counts. A schedule that exists only in a dashboard does not: record it as
  `unverified-from-repo`.
- **One run per window.** With several instances, insert `(job_name, window_start)` under a unique constraint
  with `ON CONFLICT (job_name, window_start) DO NOTHING RETURNING`, and skip when no row comes back. A lock only
  prevents two runs at the same moment: an instance whose clock fires seconds later runs the job again. A
  queue's scheduler with a stable id does the same job.
- **Let a crashed run be taken over.** The insert skips its window too, so store start and finish times and
  have a sweep claim unfinished runs in one statement: `UPDATE job_runs SET started_at = now() WHERE
  job_name = $1 AND window_start = $2 AND finished_at IS NULL AND started_at < now() - interval '1 hour'
  RETURNING window_start`. The interval must be longer than the job can take. No row means finished or running.
- **Protect the trigger.** A cron route called over HTTP needs a secret check, because it is a public URL.
- **Expect skipped or doubled runs** around clock changes. Schedule in UTC and keep the job repeatable.

Current scheduler APIs (verified 2026-12; check the installed version):

| Library | Shape |
| --- | --- |
| BullMQ 5.16+ and 6 | `queue.upsertJobScheduler(id, { pattern, tz }, { name, data })`. Version 6 removed the `repeat` job option |
| Inngest 4 | `createFunction({ id, triggers: [{ cron: "0 6 * * 1" }] }, handler)`. Version 3 takes the trigger as a second argument |
| Temporal | `client.schedule.create({ scheduleId, spec, action })`. Preferred over `cronSchedule`; create it once and update it on later deploys |

## Email and SMS

**Bounces and complaints.** Sending again and again to dead or complaining addresses gets the domain
filtered, and then password resets land in spam too. Resend, and SES accounts created after 2019-11-25,
suppress hard bounces and complaints themselves (verified 2026-12). Gmail reports no complaints to either,
so an own unsubscribe path still matters. With another provider or your own SMTP server, find out who keeps
the list. If nobody does, handle the bounce events and store the address. DNS records (SPF, DKIM, DMARC) are
`craft-infra` → `config.md`.

**Marketing messages** need four mechanisms. When they are missing altogether, and nothing else is broken,
name it under "Seen outside this domain": `craft-compliance` records it. Write a finding here when a
mechanism exists and does not work, for example one send path that skips the list.

- **One send function that checks a suppression list immediately before every send.** Checking when the job is
  queued is too early: the person may unsubscribe before it runs. Search for every direct call to the
  provider's SDK, including scripts and cron jobs. An unsubscribe blocks marketing only. A receipt or a
  password reset still goes out, unless the address hard-bounced.
- **An unsubscribe endpoint that works without login.** The link carries a signed or random token, not a bare
  user id or address. A `GET` shows a confirmation page, because mail scanners open links; a `POST`
  unsubscribes. For the one-click button in mail apps, send `List-Unsubscribe` with an HTTPS URL and
  `List-Unsubscribe-Post: List-Unsubscribe=One-Click` (RFC 8058), and accept that `POST` with no cookie and
  no CSRF token. Repeating an unsubscribe for an address already off the list rightly answers success. A
  token that matches nobody (a cut-off or altered link) answered with "You are unsubscribed" is a 🟢
  `false-success`: that reader keeps getting the mail. This level outranks the general ones for a false
  success, because the link as sent works. If the link as sent fails, use the general levels.
- **Consent stored as events:** subject, channel, purpose, granted or withdrawn, wording version, source and
  timestamp. Add a row for a withdrawal instead of overwriting the grant.
- **SMS replies reach the same list.** If the provider handles STOP itself, check that its opt-outs also stop
  your other channels or numbers where they should.

Keep a keyed hash of a suppressed address after the account is deleted, so a later import does not mail that
person again. **`craft-security`** → `data-rights.md` owns deletion.

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Email, charge or HTTP call inside a transaction | After commit, or through the outbox |
| Enqueue to a separate queue (Redis, SQS, HTTP) inside or before the transaction | After commit, or the outbox |
| Promise without `await` in a serverless handler | `await`, `after`/`waitUntil` if loss is acceptable, else a queue |
| Payment, send or create endpoint with no key or constraint | Idempotency record or unique constraint |
| Idempotency lookup by key alone | Add account and operation. Where it can return another customer's response, the finding is `craft-security`'s when that skill is in the run |
| Timeout recorded as failed | Leave it pending; repeat with the same provider key |
| New key accepted while an earlier charge for the order is unresolved | Look the first charge up; one open payment per order |
| Provider key generated inside the attempt | Derive it from the entity or the stored key |
| `{ error }` never read, `response.ok` never checked, `catch` that continues | Fail the request or retry in a job |
| Local cancel flag with no provider call | Cancel at the provider, record the result |
| Read status, then act | Conditional `UPDATE … RETURNING` |
| Unique violation caught inside a Postgres transaction | `ON CONFLICT (dedup columns) DO NOTHING RETURNING` |
| `ON CONFLICT DO NOTHING` with no target, read as "already done" | Name the deduplication columns |
| Completion status committed apart from the database effect | One transaction (a `craft-db` finding: `non-atomic-write`) |
| Lock used as "once per window" | Run ledger with a unique constraint |
| Job failure with no dead-letter queue or alert | Failure hook and alert |
| A send path that skips the suppression list | Route it through the one send function |
