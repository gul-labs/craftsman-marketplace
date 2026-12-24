# Operational Readiness

A service can be green on every chart while each customer's job is stuck in `processing`. **This file
covers the gap between "the service is instrumented" and "a person can run it": something outside
notices when it is down, the core transaction is visible, stuck work is found, a named person gets the
alert, and the whole loop has been proven once.**

**It scales down.** A solo builder with ten users needs an uptime check, a heartbeat per job, a stuck-work
query and one tested alert. They do not need a rotation, an ack rule or game
days. Mark team-shaped items N-A with a one-line reason.

> **Scope split.** This file owns outside checks, the core transaction, the human loop, the drill and
> availability history. Log shape is `logging.md`, error capture is `sentry.md`, burn-rate alerts and
> per-alert runbooks are `slo-alerts.md`. Why a job vanishes (transactions, outbox, idempotency) is
> `craft-backend` → `side-effects.md`. Probes and schedulers are `craft-infra` → `runtime-health.md`.

---

## Contents

- [Outside checks: uptime and heartbeats](#outside-checks-uptime-and-heartbeats)
- [Name the core transaction first](#name-the-core-transaction-first)
- [Instrument the lifecycle](#instrument-the-lifecycle)
- [Detect stuck and half-finished work](#detect-stuck-and-half-finished-work)
- [Stuck-work queries and thresholds](#stuck-work-queries-and-thresholds)
- [The human loop](#the-human-loop)
- [Prove the loop: the acceptance drill](#prove-the-loop-the-acceptance-drill)
- [Auditing the drill](#auditing-the-drill)
- [Measure readiness from retained history](#measure-readiness-from-retained-history)
- [Be honest about coverage](#be-honest-about-coverage)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Outside checks: uptime and heartbeats

These come first, before launch. They are cheap, and they are the only signals that still work when the app
cannot start, the domain has expired, or the scheduler has stopped.

**Uptime check.** A service outside your host requests the real public domain every few minutes.

- It checks for text that only a working page contains. A 200 with an error screen or an empty shell looks
  healthy to a status check.
- One check covers the front page, and a second covers a route that reads the database. That route returns
  only a status (`craft-infra` → `runtime-health.md`).
- It alerts a phone after two failed checks in a row, so that one network blip does not wake anyone. This
  is a Craftsman starting default.
- It also watches certificate and domain expiry, where the tool offers it.

**Heartbeat (dead-man check).** A job that stops running raises no error, so the alert has to come from
silence. The job reports in after each successful run, and the monitor alerts when a report is late.
A missing report is judged from the code: either the job calls in, or an outside check reads its
run history (below). That holds for a worker loop that never exits too. Only the monitor's own
alert settings are dashboard-only.

```ts
// @sentry/node: wraps a scheduled job. Heartbeat URLs from uptime services do the same.
await Sentry.withMonitor('nightly-invoices', () => runNightlyInvoices(), {
  schedule: { type: 'crontab', value: '0 3 * * *' },
  checkinMargin: 15, // minutes late before it counts as missed
  maxRuntime: 60,    // minutes before it counts as hung
  timezone: 'UTC',
});
```

In Sentry, also create an alert for the monitor, or a missed run is recorded and nobody is told. With a
plain heartbeat URL, call it at the end of the job, only on success. For `pg_cron` or Supabase jobs, query `cron.job_run_details` from the
check, or let the job's last step call the heartbeat URL.

**Dependencies.** When a dependency is down, that must show in at least one place a person looks: the error
tracker, a health endpoint that the uptime check reads, a log alert or a metric. One is enough. A fallback
that hides the failure from everyone is the defect.

**In an audit:** list the scheduled jobs from `vercel.json`, `pg_cron` migrations, workflow `schedule:`
blocks, Cloudflare triggers and queue repeat options, then look for a check-in in each. Uptime monitors are
often set up only in a dashboard: with no trace in the repo, ask, and follow the dashboard rule (craft-audit
`workspace.md`, class `unconfirmed-dashboard-settings`) rather than claiming there is none.

---

## Name the core transaction first

Every product has one or two transactions that *are* the product: the audit run, the checkout, the
document conversion, the outbound campaign send, the sync. Infra observability is second-order — it
matters because it predicts damage to that transaction.

Before adding a panel, write the transaction down in one line and map its states:

```
audit run:  queued → running → (completed | failed | cancelled)
            + artifact: a report row must exist for every completed run
```

Three things fall out of that sentence, and each becomes a signal:

| From the map | The signal it demands |
| --- | --- |
| **Terminal states** (`completed`, `failed`, `cancelled`) | Rate of each over time — the transaction success rate, which is your first real SLI |
| **Non-terminal states** (`queued`, `running`) | Age of the oldest one — the stuck-work signal |
| **The artifact/side effect** the terminal state promises | Terminal-without-artifact count — the silent-failure signal |

The third row is the one teams miss. A run that ends `completed` with no report is worse than a
failed run: it is a failure the system believes succeeded, so nothing alerts and the customer finds
it for you.

**Discovery.** Find the transaction from the schema and the job definitions, not from the
dashboard: a status/state enum column, a workflow or queue name, a `*_runs` / `*_jobs` /
`*_orders` table with timestamps. If the app has a background worker, the transaction almost
certainly lives there — the HTTP layer just starts it.

**When a webhook drives it** (Stripe checkout, an inbound email, a signature service), there may be no
status row at all. The provider holds the truth, so the stuck-work query has nothing to read. The signals
are then:

- webhook deliveries that failed, from the provider's dashboard or your own handler's error count;
- a reconcile check: list what the provider says is paid since the last check that finished, with a few days
  of overlap, and compare it with what the database granted. Keep each unmatched order on the list until it is
  granted or refunded, however old. A paid order with no access is the terminal-without-artifact case;
- a stored event id and time, so that "when did the last webhook arrive?" has an answer.

**When there is a choice,** take the transaction whose failure costs a customer money or data. Cover the
second one if the product has two.

**Multi-tenant note:** the same query, sliced by tenant/account, answers "is it broken for
everyone or for one customer?" That slice is worth building once and reusing.

---

## Instrument the lifecycle

Three emissions cover the transaction. Follow the shape rules in `logging.md`; this is only what
must exist.

1. **A start event** — `info`, with the transaction id and the tenant/account id.
2. **A completion event** — with the same ids, `durationMs`, and the terminal state. Level depends
   on which kind of failure it is (below): `info` for success and for expected business outcomes,
   `error` only when the system itself failed, with `err.{type,message,code}`
   (`logging.md § Structured error logging`; for a database error, the type and code without the message).
3. **A counter or histogram** per terminal state, so rate and latency are queryable without a log
   scan. A small app can count with a committed SQL query instead. Beyond that,
   `serverless-vs-server.md` says which kind of counter fits the runtime.

**Two kinds of failure, two destinations.** A run that ends `failed` because the customer uploaded
an unreadable file, the card was declined, or validation rejected the input is an *expected business
outcome*: count it, show it on the dashboard, and let a spike in it alert — but do not open an
incident in the error tracker for each one, or real bugs drown in customer mistakes. A run that ends
`failed` because a dependency timed out, a null blew up a handler, or the model returned something
the code couldn't parse is a *system failure*: that one belongs in Sentry, tagged with the
transaction id, so the "why" (stack, breadcrumbs) sits one click from the "how many" (dashboard).
Draw the line from an **explicit list of expected outcome codes** the code already knows — a
declined-payment class, a validation result, an unsupported-file-type check — and treat everything
else as a system failure. Do not infer it from a status class: a provider's `401`, `429`, or
malformed-request `400` is your outage or your bug wearing a client-error code
(`logging.md § Structured error logging` has the same warning). This is the typed-outcome
discipline `craft-backend` → `error-contract.md` applies at the API boundary, applied here to
background work. If the schema can't currently tell the two apart, that's a finding in itself —
a `failure_reason` or `failure_class` column is the fix. On a hosted backend, access rules are
not server-side business logic, nor is a trigger or small single-call function that moves no money and
grants no paid access: with nothing else on the server, this check is N-A.

**Stage-level detail only where a stage can fail independently.** If the report step can fail while
the analysis step succeeded, the report step needs its own success/failure signal. Otherwise a
single lifecycle pair is enough — do not emit an event per row processed.

**IDs only, never payload.** Telemetry carries `runId`, `tenantId`, `documentId` — never document
text, prompts, model output, customer names, or file contents. This is the same rule as
`sentry.md` PII scrubbing, applied to logs and metric labels, and it is what lets you screenshot a
dashboard during an incident. High-cardinality ids belong in log fields, not metric labels
(`grafana.md` on label cardinality).

**Count transitions, don't only read the current row.** A `status` column is overwritten on every
change, so a table scan tells you where work sits *now*, not how much failed and retried on the way.
The counter in emission 3 is what makes a success-rate SLI honest; the SQL below is triage and a
stopgap, not the rate. If the transaction retries, or you need the history later, record terminal
events in an append-only table (or keep the metric) rather than inferring the past from present
state.

---

## Detect stuck and half-finished work

Two failure classes are easily missed by an error rate, because nothing threw:

- **Stuck:** a row sitting in a non-terminal state past any plausible duration. The process died
  mid-run, the queue lost the message, an external call hung with no timeout
  (**`craft-infra`** → `scale-resilience.md`), or a lock was never released.
- **Terminal without its artifact:** the run says `completed`, the report/invoice/email does not
  exist. Usually a transaction-boundary or enqueue-after-commit bug
  (**`craft-backend`** → `side-effects.md`).

Both are cheap to detect from the database you already have. **Commit the queries as a file** —
`docs/ops/sql/<transaction>-ops.sql` or equivalent — not as prose in a runbook. A query pasted into
a doc gets stale; a committed file gets reviewed, reused by the runbook, and can be pointed at by a
dashboard or a cron check.

**Then give the query somewhere to run.** In rough order of cost:

| Where | When it fits |
| --- | --- |
| Runbook query a human runs during triage | Minimum bar — always do at least this |
| Scheduled job that emits a gauge (`stuck_runs`, `terminal_without_artifact`) | Once the metrics layer exists; alerts ride the gauge like any other |
| Dashboard panel via a SQL-capable datasource | When the datasource is already provisioned (`grafana.md`) |

The gauge is the goal, but a committed query plus a runbook step beats a gauge that nobody built.

**Run the check at least as often as the threshold it enforces.** A two-hour limit checked once a day leaves
a day of blindness. On serverless, keep it quick and safe to run twice, and give it a heartbeat of its own:
a check that stopped looks exactly like a healthy system.

**Cancellation is not failure.** Keep user-cancelled runs out of the failure numerator or the
success rate lies — the same distinction `slo-alerts.md` draws between client and server errors.

---

## Stuck-work queries and thresholds

```sql
-- docs/ops/sql/audit-run-ops.sql  (Postgres; adapt table/column names to the schema you discovered)

-- 1a. Backlog: everything not yet finished, regardless of when it started.
--     No time filter — a run created three days ago and still 'running' is exactly what you want
--     to see here, and a `created_at` window would hide it.
SELECT status, count(*) AS runs, min(created_at) AS oldest
FROM audit_runs
WHERE status IS NULL OR status NOT IN ('completed', 'failed', 'cancelled')
GROUP BY status;

-- 1b. Throughput: what finished in the window, keyed on the terminal timestamp, not creation.
--     Still triage, not the success-rate SLI — `status` is overwritten, so runs that failed and
--     were retried into success are invisible here. The counter from emission 3 owns the rate.
--     If the schema has one timestamp per terminal state instead of a single finished_at, take
--     whichever applies to the row rather than inventing a column: coalesce them.
SELECT status, count(*) AS runs
FROM audit_runs
WHERE status IN ('completed', 'failed', 'cancelled') -- a retried run keeps its failed_at while it runs again
  AND coalesce(completed_at, failed_at, cancelled_at) > now() - interval '24 hours'
GROUP BY status;

-- 2. Stuck: non-terminal past the threshold for the state it is in.
--    Clocks differ — waiting in the queue is not the same as executing — so compare against the
--    timestamp for the current state, not blanket `created_at`. The NULL branch matters:
--    `status NOT IN (...)` drops rows where status is NULL, which are exactly the rows a
--    half-written insert leaves behind. The displayed age uses the same clock as the predicate,
--    so "why did this match" and "how old is it" never disagree.
SELECT id, tenant_id, status,
       now() - CASE WHEN status = 'running' THEN coalesce(started_at, created_at)
                    ELSE coalesce(queued_at, created_at) END AS age_in_state
FROM audit_runs
WHERE (status IS NULL OR status NOT IN ('completed', 'failed', 'cancelled'))
  AND CASE
        WHEN status = 'running'                                          -- execution budget
          THEN coalesce(started_at, created_at) < now() - interval '90 minutes'
        ELSE coalesce(queued_at, created_at) < now() - interval '15 minutes'  -- queue budget
      END
ORDER BY age_in_state DESC;

-- 3. Terminal without artifact — the silent failure.
--    No trailing window: an unresolved violation from last week is still unresolved. The grace
--    period only avoids flagging a run whose artifact is legitimately still being written, and
--    `coalesce` keeps a completed row with a NULL completed_at visible rather than silently
--    dropping it — that NULL is itself a bug worth seeing.
SELECT r.id, r.tenant_id, r.completed_at
FROM audit_runs r
LEFT JOIN reports rep
       ON rep.audit_run_id = r.id AND rep.status = 'succeeded'
WHERE r.status = 'completed'
  AND coalesce(r.completed_at, r.created_at) < now() - interval '10 minutes'
  AND rep.id IS NULL
ORDER BY r.completed_at DESC NULLS FIRST;
```

**Set the threshold per state.** A single number across the whole transaction hides the difference
between "waiting to be picked up" (seconds to minutes) and "executing" (however long the work
honestly takes). For each state, the threshold is the **larger** of two floors — going below either
one produces alerts on work that is still legitimately running:

- **the observed tail** — p95/p99 duration times a safety factor, once there is enough history for a
  real p95 (a handful of runs is not a distribution);
- **the budget the code already commits to** — for a step with a timeout and retries, that is
  `timeout × (1 + retries)` plus the total backoff between attempts. Count the first attempt: three
  retries means four runs of the timeout, and exponential backoff can add more wall-clock than the
  attempts themselves.

**The customer deadline is a separate signal, not a cap.** If the stuck floor comes out above what
you promised the customer, lowering the stuck threshold doesn't make the job faster — it just makes
the alert lie. Keep the stuck threshold honest and add a second, independent check on
*promise breached*: terminal (or still running) past the promised duration. One tells you the
machinery is wedged; the other tells you the product is late. They fire at different times and mean
different things.

**With no history at all** — pre-launch, or a transaction no run has completed yet — the code still
tells you something: use the `timeout × (1 + retries) + backoff` floor, and if even that is unknown,
time one manual end-to-end run and take ten times it. Record the number as provisional, in a
comment, and revisit once real durations exist. A generous stuck check catches a dead worker; no
stuck check catches nothing.

---

## The human loop

An alert nobody receives is a log line with extra infrastructure. Before launch, the following must
be written down — in the repo, next to the code, not in someone's head:

| Required | Why it's on the list |
| --- | --- |
| **A named operator** — an actual name, not "the team" — plus a **backup once a second person could respond** | "Someone will see it" means nobody sees it at 2 am. Solo, the name is yours and there is no backup; write that down rather than leaving the row blank |
| **Alert destination** — where alerts land, and (once more than one person could respond) where a human confirms they're on it | With a team, an unacked alert is indistinguishable from an unseen one. Solo, "acking yourself" is theatre — what matters is that the alert *arrives* somewhere you'll see it off-hours |
| **Escalation path** with times — who is contacted if no ack in N minutes (team only) | Removes the judgment call from the worst moment to make one |
| **Console links** — error tracker, dashboard, logs, queue/workflow UI, hosting provider, DB | Hunting for a URL during an incident is pure lost minutes |
| **An "is it broken?" decision tree** answerable in under 5 minutes | The first question every incident starts with |
| **The transaction queries** (above) and where their history lives | Turns "customers are complaining" into a number |

The decision tree is the highest-value paragraph in any runbook. It is short by design:

```
1. Is the app up?            → uptime check, then the hosting status page
2. Are errors spiking?       → Sentry, last 1h, filtered to production
3. Are transactions moving?  → runs-by-state query, last 1h vs the same hour yesterday
4. Is work stuck?            → stuck query
5. Is the worker/queue alive? → worker metrics or workflow UI
   None of the above red → likely a single-customer issue: slice by tenant id
```

**Maturity ladder.** Solo pre-launch: you are the operator, the destination is a channel you'll
actually notice away from the laptop (phone push, SMS — not an email folder), and there is no ack
protocol and no escalation path. Write those two lines down and move on; do not invent an
acknowledgement ritual with yourself. Once a second person could respond — a cofounder, a
contractor, paying customers with expectations — add the named backup, the ack convention, and the
escalation times, because now "someone saw it" is a real question.

In an audit, a missing note in the repo is `verified`, 🟢 before launch and 🟡 with paying
customers; where alerts route is set in a dashboard, so with nothing written that
half follows the dashboard rule. A repo that says alerts go by email has answered the question: report
email-only alerting at the same levels, in the same finding as a missing "is it broken?" list. Do not file
it under "Stated, not checked".

---

## Prove the loop: the acceptance drill

Observability you haven't watched work isn't done. Configuration looks identical whether or not the
notification path is wired — the only way to know is to break something on purpose while you're
watching.

Run these before launch and after any change to the alerting path. Each has a success criterion, not a
vibe:

| Drill | How | Success criterion |
| --- | --- | --- |
| **Success path** | Run one real transaction end to end | Start and completion visible in logs + dashboard; the artifact exists |
| **System failure** | Break the machinery, not the input — stub a dependency to throw, kill a step mid-run, point a client at a dead host | Failure lands in the error tracker *and* increments the terminal-state counter, with the transaction id attached and no payload leaked |
| **Expected business failure** | Feed it input a customer could plausibly send (unreadable file, declined card, invalid row) | Counted and visible on the dashboard, and *not* opening an error-tracker incident — if it does, the two failure classes aren't separated yet |
| **Stuck detection** | Kill the worker mid-run, or insert a synthetic non-terminal row past the threshold | The stuck query / gauge surfaces it within one polling interval, keyed by id only |
| **Notification** | Fire one alert down the real path | It arrives on the real destination. With a team: someone other than you receives it and acks |

Two rules that decide whether the drill is worth anything:

- **Use the production notification path.** A test alert routed to a test channel proves the test
  channel works. Fire at least one down the path an incident would actually take.
- **Record the date and the result** where the SLO/alert docs live, and re-run after touching alert
  routing, the DSN, or the worker's deploy shape. A drill from six months and three integrations
  ago is a claim, not evidence.

**Prefer a staging or off-peak run** for the destructive cases, and use a synthetic row rather than
a real customer's job whenever the class of failure allows it.

---

## Auditing the drill

**In an audit, do not run these.** From paying customers on, look for a recorded date and result. With
none, write one 🟢 finding (`no-alert-drill`) that names the drill to run.

---

## Measure readiness from retained history

"The health check is green right now" is not an availability number. An SLO is a ratio over a
window, and a ratio needs history — which means one chosen source of truth with **verified
retention across the SLO window** (`slo-alerts.md` defines the window and the budget math; this is
the plumbing that makes it computable).

Pick exactly one source of truth and check what it keeps:

| Candidate source | The question to actually verify |
| --- | --- |
| Metrics backend (Prometheus/Grafana Cloud/vendor) | What is the retention on this tier — does it cover the 28/30-day window? |
| Uptime/probe service | Does it retain per-check *history*, or only the current status and a short tail? |
| CI-based synthetic check | Is the job green *and* are its artifacts/logs retained past their default expiry? |
| Application log store | Retention window, and is the probe endpoint even logged? |

Three traps, all common:

- **Tail-only logs.** A rotated log file or a provider console showing "recent events" gives you
  today, not the window. If that's the only source, add an append-only probe record or fix the
  alternative — do not compute an SLO from it and pretend.
- **A red synthetic check that is also the only history source.** Then the number is unmeasured, not
  100%. Fix the check first; state the gap until it's fixed.
- **Two sources that disagree.** Pick one as canonical and say so in writing, or every incident
  review reopens the question.

**Document the calculation, even if it starts manual.** "Weekly: successful checks ÷ total checks
from <source>, recorded in <file>" is a legitimate v1. An automated multi-window burn-rate rule is
better and is `slo-alerts.md`'s territory — but only once the underlying history exists, and it is
not required of an early-stage MVP.

---

## Be honest about coverage

State what is not covered: "transaction success, stuck work and errors are monitored; the error budget is
worked out by hand each week; browser monitoring is not set up." That is a usable status, and
"observability: done" is not. If a signal lives in another console, link to it instead of building a panel
that will be empty.

---

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Customers are the monitoring: no outside check of the real domain | Uptime check on page content |
| A scheduled job that would stop silently | A heartbeat with an alert |
| Only infrastructure is watched | Signals for the core transaction |
| No stuck check, or one guessed limit for waiting and running | Per-state thresholds from durations or timeouts |
| `status NOT IN (...)` alone as the filter | Handle NULL status too |
| Finished rows never compared with their promised result | Terminal-without-artifact query, with no time window |
| Paid at the provider, not granted in the app, and nobody would know | Reconcile check |
| Success rate read from a `status` column that retries overwrite | Count the transitions |
| Queries only as text in a document | Commit them as a file |
| Declined cards in the error tracker, or system failures missing from it | Split by a named list of codes |
| Alerts with no named person, or never fired for real | Name one, and run the drill |
| Availability claimed from a check that is green right now | One history that covers the window |
