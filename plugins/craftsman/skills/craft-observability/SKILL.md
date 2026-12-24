---
name: craft-observability
description: >-
  The Craftsman standard for production observability: error tracking (Sentry), structured logging,
  uptime and cron monitoring, metrics and dashboards (Grafana, Prometheus), tracing (OpenTelemetry),
  SLOs, alerting, and safe setup of session replay and product analytics (Sentry Replay, PostHog,
  Clarity, LogRocket) and Core Web Vitals monitoring. Use whenever the work touches seeing what
  production is doing: "add monitoring", "add Sentry", "why can't we see errors", "my site was down
  and nobody told me", "tell me if my cron stops", "add PostHog session replay", "track Core Web
  Vitals", "set up dashboards", "make this observable", or "we have no visibility into X", even when
  no tool is named. Deploy, hosting and CI go to craft-infra; making a slow page faster goes to
  craft-frontend; whether tracking needs consent by law goes to craft-compliance; whole-project
  readiness goes to craft-audit.
---

# Observability Craft

This skill makes a running product visible to the person who has to fix it. Read the project specifics (logger,
DSN, host) in the target repo.

**Operating principle: discover, then extend.** Repos usually have some of this already, and a second logger or
`Sentry.init` is worse than none. Before adding or judging, look for:

- **Packages:** `@sentry/*`, `sentry-sdk`, `pino`, `winston`, `structlog`, `prom-client` or its successor
  `@prometheus-io/client`, `prometheus-client`, `@opentelemetry/*`, `posthog-js`, `logrocket`, `@fullstory/browser`,
  `web-vitals`, and script tags for Clarity or Hotjar.
- **Wiring:** `Sentry.init`, `instrumentation*.ts`, `/health`, `/metrics`, the validated env module, and `observability`
  in the wrangler config.
- **Runtime:** serverless, edge or long-lived. It decides how metrics and flushing work
  (`references/serverless-vs-server.md`).

Read only the references your applicable checklist items point to. Two or three cover most apps.

## What is enough at each stage

Judge a project against its own stage; it is pre-launch unless the repo shows live payments or real users. A missing
tool from a later stage is not a finding.

| Stage | Minimum | Not expected yet |
| --- | --- | --- |
| **Pre-launch or first users** | Error tracking that captures in every runtime, an outside uptime check, a heartbeat on each scheduled job, alerts that reach a phone, no personal data or secrets in telemetry, a way to see stuck work | Dashboards, SLOs, burn-rate alerts, tracing, Web Vitals, on-call |
| **Paying customers** | The above, plus JSON logs with a request id, the core transaction counted, one proven alert drill, log retention chosen on purpose, Core Web Vitals | Error budgets, a rotation |
| **Steady traffic and a team** | The above, plus RED dashboards as code, SLO burn-rate alerts with runbooks, tracing across services, escalation | |

Build in this order: errors, uptime and heartbeats, logs, metrics and dashboards, SLOs. Before calling a service
production-ready, break something on purpose once (`references/operational-readiness.md`).

## Standing opinions

Apply these unless the user decides otherwise.

- **Sentry is the default error tracker.** Data collection is set on purpose, every event carries release and
  environment, and trace sampling is below 1.0 in production.
- **Logs are one JSON object per event** with a trace or request id. `error` means the operation failed and did not
  recover.
- **Alert on symptoms.** Exceptions are a few early-warning causes: a disk filling, a certificate or domain
  expiring, a hard quota running out.
- **Failures are visible.** A caught error is recovered from with a `warn`, reported and told to the caller, or
  rethrown, and a dependency that is down shows up where a person looks.
- **Telemetry carries ids, not people.** No payloads, prompts or email addresses in logs, spans, events or replays. Scripts
  and CLIs too: their output is also stored.
- **Config comes from the validated env module** (`craft-infra` → `config.md`). Samples here follow it.

## When building rather than auditing

State what exists, propose the smallest set for the current stage, wire it into the repo's logger, env
module and CI, then watch it work: trigger a test error, stop a heartbeat, fire one real alert. Ask before anything that
costs money or creates an account. In an audit, change nothing in the project and skip these steps.

## Scope boundaries

- **Legal exposure** (whether replay, analytics or IP logging needs consent, what the privacy policy must say) →
  `craft-compliance`, which in an audit also owns tracking before consent and replay capture (owner table,
  findings format); alone, ours.
- **Personal data in logs or Sentry** is emitted here (in replays: owner table). In prompts or AI traces → `craft-ai`. Deletion and
  export → `craft-security` → `data-rights.md`.
- **Health probes, deploy gates, schedulers** → `craft-infra`. **Consent gating of scripts** and page speed →
  `craft-frontend`. **Retries, outbox, what counts as an error** → `craft-backend`.
- **Fixing a tracked finding** ("fix OBS-003") → `craft-fix`.

## Reference index

- `references/sentry.md`: init, collection, scrubbing hooks per major, capture per runtime, sourcemaps, flush
- `references/browser-rum.md`: browser and Next.js init, replay and analytics masking, consent state, Web Vitals
- `references/logging.md`: log shape, ids, redaction, retention, swallowed errors, error and request events
- `references/operational-readiness.md`: uptime, heartbeats, core transaction, stuck work, human loop, drill, history
- `references/serverless-vs-server.md`: metrics and tracing transport per runtime, Workers, flush, log-based metrics
- `references/otel-integration.md`: SDK setup, trace ids in Pino and Winston, propagation, log export
- `references/slo-alerts.md`: SLIs, burn-rate alerts, runbooks, early-warning causes, deploy markers, budget policy
- `references/grafana.md`: dashboards as code, RED and USE panels, datasource variables, label cardinality

## Severity anchors

- 🔴 Passwords, tokens, payment or health data, message contents or children's data reach a log, event or replay that
  others can read (🟡: only an email or a token that opens no account, in a failed query's error); or failures in a flow that moves money or customer data
  vanish with no trace.
- 🟡 No error tracking, no outside uptime check, or no alert that reaches a person on an app with real users; capture
  missing in one runtime; an SDK that runs before the consent state is read; work that can get stuck unseen; email,
  phone, postal address or precise location sent to a monitoring tool.
- 🟢 Log shape, missing release tags, dashboard hygiene, sampling cost.

Before launch, most 🟡 items are still worth fixing first, but say nobody is affected yet.

## Audit checklist (for craft-audit)

`craft-audit` turns this list into `plan.md`. Skip an item that does not apply with a one-line reason, or with no plan,
list it in the reply under "Skipped checks". The slug by an item is its `class`. A finding needs a consequence for a user
or the owner at the current stage, shown in the repo; a departure from the preferred setup alone is not one.
Canonical findings.md emission format (craft-audit `workspace.md` is the authority):

`## <scopeLabel>-OBS-<NNN> · severity <🔴|🟡|🟢> · status <open|fixed|regressed|wontfix (reason)|fixed (merged into <ID>)>`

Then, in order, with these exact labels: `**What breaks (plain language):**` · `**Technical:**` · `**Fix:**` ·
`**Fingerprint:**` · `**Last-checked:**`, then optional `**Confidence:**` (`verified`, `inferred` or
`unverified-from-repo`; absent means `verified`), then optional `**Deployment-state:**` when the fix only counts once it
is live, then optional `**Fix-attempt:**`, written by whoever implements the fix (craft-fix or a person), never by an audit. Number NNN from 001 per scope and domain. No `###`
headings, and no severity or status as body bullets.

- **One finding per defect:** list the first five locations, then a count.
- **A missing base covers what depends on it.** No logger is one finding, and the log items below are "covered by" it, except personal data or secrets in any printed line, which stay their own findings.
  The same holds for no error tracker and no metrics.
- **Outside the repo:** alert rules, uptime monitors, retention and masking set in a vendor dashboard follow the
  dashboard rule in `workspace.md`: one `unconfirmed-dashboard-settings` finding, or the reply when the repo's docs state
  them as set. Do not assert them as missing.
- **Another domain's problem:** name it under "Seen outside this domain" in the reply with file, line and
  consequence, not in `findings.md` (`workspace.md` has the exception for a domain not in the run).
- **Browser app on Supabase, Firebase or Convex:** error tracking, swallowed errors, uptime, replay and stuck work all
  apply. Look in `supabase/functions/` and `supabase/migrations/` (including `cron.schedule`), or `functions/` and
  `convex/`. Request events, `/health` and `/metrics` are N-A, because the platform logs requests. Its log retention and
  alerts are dashboard settings.

Reading rule: open a reference only for an item that applies. Read its opening (down to the Contents list), the sections the item names, its Quick-reject checklist if it has one, and any other section whose heading names something this project has; list the headings with `grep -n '^##' <file>`. A pointer with no § means the whole file. Samples and walkthroughs elsewhere are for building and fixing.

**Errors**
- [ ] Errors are captured in every runtime (browser, server, edge, worker). For each process entry point (web server, worker, scheduled
  script) note the `file:line` that starts error tracking. An entry with none is a finding even if it calls a capture helper: the web entry's init does not cover a worker started on its own, so it sends nothing. Next.js: look for
  `instrumentation-client.ts` (or, before 15.3, `sentry.client.config.ts`), a server config loaded by `instrumentation.ts`, its `onRequestError` export (15+), and
  `app/global-error.tsx`; a present `Sentry.init` alone is not enough. Flag a missing runtime or a second init
  (`no-error-tracking`). Hand-run scripts need none, nor does a small enhancement script on server-rendered pages; before launch, a small single-call function covered by platform logs
  plus the client's own error capture is enough →
  `references/sentry.md § Capture in every runtime, § Serverless: flush before exit` (Next.js: also `references/browser-rum.md § Next.js files`)
- [ ] Failures are not swallowed: search for empty or log-only `catch`, `.catch(() => {})`, and results whose `error` is
  never read (Supabase and Resend return `{ error }`, `fetch` resolves on a 500). Write it only if a caller hears the
  truth but no report is sent (`swallowed-error`) → `references/logging.md § Swallowed errors`
- [ ] Sentry collects only what was chosen: `dataCollection` set (v11+; unset collects IPs, cookies, bodies and
  AI prompts), or `sendDefaultPii` not `true` (v10 or older), and scrubbing sits in hooks the installed major calls
  (`sensitive-data-to-third-party`; so is `setUser` with an email, name or IP, or an ORM or driver error sent with personal data or secrets). Read the installed version (no lockfile: the range, `inferred`). Another tracker: same class for bodies, cookies or addresses its settings send. N-A with no tracker → `references/sentry.md § What the SDK collects, § Scrubbing hooks per major`
- [ ] Events carry release and a real environment (not `NODE_ENV`, which is `production` on previews),
  `tracesSampleRate` is below 1.0 in production, and sourcemaps are uploaded, not public. Accept values the framework
  plugin sets (`unlabelled-events`, `full-trace-sampling`, `missing-sourcemaps`) →
  `references/sentry.md § Release and environment, § Sampling, § Sourcemaps`
- [ ] Expected business failures (declined card, rejected upload) are counted but stay out of the error tracker, and
  system failures reach it with the transaction id. Flag either mix-up (`misclassified-failures`). N-A with no
  server-side business logic (not access rules, or triggers that move no money or paid access) →
  `references/operational-readiness.md § Instrument the lifecycle`

**Would anyone notice**
- [ ] Something outside the app checks the real domain and page content, and each scheduled job (`vercel.json` crons,
  `pg_cron`, workflow `schedule:`, queue repeats) and each worker reports a heartbeat that alerts when it is missed. That half is N-A
  with no jobs or workers (`no-uptime-check`, `no-job-heartbeat`). Monitors are often dashboard-only, under the rule above →
  `references/operational-readiness.md § Outside checks: uptime and heartbeats`
- [ ] Alerts reach a named person somewhere they look off-hours, and there is a short "is it broken?" list. Solo: "me,
  on my phone" is enough. Backup and escalation apply only once a second person could respond (`no-alert-route`).
  Email-only alerting is 🟢 before launch, 🟡 with paying customers →
  `references/operational-readiness.md § The human loop`
- [ ] (Paying customers and later.) The path has been proven: one system failure, one stuck item and one alert delivered
  to a person, with the date recorded. With no record, one 🟢 finding (`no-alert-drill`) →
  `references/operational-readiness.md § Auditing the drill, § Prove the loop: the acceptance drill`
- [ ] A dependency that is down shows somewhere a person sees (error tracker, health endpoint, alert); flag a silent
  fallback (`silent-dependency-failure`). On a host the team runs itself, disk, certificate and quota warnings exist →
  `references/operational-readiness.md § Outside checks: uptime and heartbeats`, `references/slo-alerts.md § Alert on symptoms, with named exceptions`

**The core transaction**
- [ ] (Paying customers and later.) The one or two transactions the product exists for (checkout, run, send, sync) have
  a visible start and end, countable by metric or SQL query, with ids only (`no-transaction-count`). If a webhook drives it, the provider holds the truth and a reconcile
  check is the signal → `references/operational-readiness.md § Name the core transaction first`
- [ ] Stuck and half-finished work is detectable by a committed query or gauge: rows past a per-state threshold, and
  finished rows without their promised result (`undetected-stuck-work`). N-A: no saved in-between state and no result promised after a save →
  `references/operational-readiness.md § Detect stuck and half-finished work`

**Logs**
- [ ] (Paying customers and later.) Server logs are JSON from one logger with a request or trace id
  (`unstructured-logs`). On Workers and edge, `console.log` of an object
  is correct; flag unstructured text. N-A for a static site and for scripts, except that the next item still applies →
  `references/logging.md § One logger, § Trace and request ids`
- [ ] No secrets or personal data in logs (`secret-in-logs`, `pii-in-logs`); from paying customers on, retention and IP
  logging are deliberate (`no-log-retention`). Search logger calls for whole
  objects, `req.body`, headers, raw URLs (query or path can hold a token), a `to:` key, raw ORM, driver and HTTP client errors (they can carry
  bound values, headers and tokens), and for a second `redact` on a child logger, which replaces the
  parent's list → `references/logging.md § Redaction, § Retention and personal data`
- [ ] (Paying customers and later.) Errors are logged once, with type, code, entity ids and duration, and each request
  leaves one completion event without the query string (`incomplete-error-logs`). Platform request logs (Vercel, Cloudflare) count →
  `references/logging.md § Structured error logging, § Request events, § Sampling`

**Browser**
- [ ] Session replay, product analytics and RUM do not start before the consent state is read, where the project has a
  consent banner: find the init call and check that it waits (`tracking-before-consent`). With no banner, name the gap for `craft-compliance` under
  "Seen outside this domain" → `references/browser-rum.md § Start after the consent state is read`
- [ ] Replay masks inputs and page text by default, and password, payment and other sensitive screens are blocked or not
  recorded, with network bodies off. Flag `maskAllInputs: false`, `maskAllText: false` or unmasking on those screens
  (`replay-captures-input`).
  Defaults differ by vendor → `references/browser-rum.md § What each tool records`
- [ ] (Paying customers and later.) Core Web Vitals come from real visits: look for `web-vitals`,
  `browserTracingIntegration` or the host's speed insights (`no-web-vitals`). N-A for an internal tool → `references/browser-rum.md § Core Web Vitals`

**Metrics, tracing, SLOs** (N-A before steady traffic, unless the project already runs them)
- [ ] The metrics client fits the runtime. Flag `prom-client` or `@prometheus-io/client` on serverless, and telemetry
  not flushed before a function ends (`metrics-lost-on-runtime`) → `references/serverless-vs-server.md § Why pull-based metrics break on serverless, § The decision table, § Cloudflare Workers, § Flush before exit, § Long-lived servers: the Prometheus client, § Serverless: push over OTLP`
- [ ] If OpenTelemetry is present: spans reach the backend (the endpoint variable is a base URL), instrumentation loads
  first, logs carry the active span's id (`trace_id` by default, `traceId` if renamed), and calls propagate
  `traceparent` (`broken-trace-pipeline`) → `references/otel-integration.md § The endpoint trap, § Load it first, § Trace ids in logs, § Propagation across services and queues`
- [ ] If the project runs its own dashboards: they are code, with RED panels that would change a decision. Sentry and
  the host's charts are enough before that (`dashboards-not-in-code`) → `references/grafana.md § Dashboard-as-code: provisioned, not hand-clicked, § The panels that matter: RED for services, § Vanity panels: what to cut, § Datasource choice per runtime`
- [ ] Alerts map to user pain or a named early-warning cause, burn-rate alerts have enough traffic to be meaningful, and
  each paging alert links a runbook (`noisy-alerting`). N-A with no pager → `references/slo-alerts.md § Alert on symptoms, with named exceptions, § Burn-rate alerting (multi-window), § Severity and routing, § Every paging alert links a runbook, § Pick SLIs that proxy user pain`
- [ ] Where an availability number is claimed, one declared history covers its window. With a team and an SLO, an
  error-budget policy exists, a deploy pipeline checks the budget first, and any automatic post-deploy gate has a
  signal to read (`unmeasured-availability`, `no-error-budget-policy`) → `references/operational-readiness.md § Measure readiness from retained history`,
  `references/slo-alerts.md § Deploy markers and the post-deploy window, § Error-budget policy, § Set the SLO and calculate the error budget`
