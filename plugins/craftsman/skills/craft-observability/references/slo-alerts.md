# SLO Alerts

Users do not feel CPU load. They feel slow pages, failed checkouts and errors. **Alert when users are
hurting, or when a named cause is about to hurt them, and delete the rest.**

**What applies when.**

| Stage | Alerting that is enough |
| --- | --- |
| Pre-launch, first users | Uptime check, missed-job alert, new-error alert from Sentry, quota alerts from the host |
| Paying customers, light traffic | The above, plus a count threshold on the core transaction |
| Steady traffic and someone on call | SLOs with multi-window burn-rate alerts, runbooks, an error-budget policy |

Do not raise a finding because a project lacks something from a later row.

> **Scope split.** This file owns SLIs, SLOs, burn-rate alerts and their recording rules, routing,
> runbooks, early-warning causes, deploy markers and error-budget policy. Dashboards are `grafana.md`.
> Log-based SLIs are `serverless-vs-server.md`. Uptime checks and heartbeats are
> `operational-readiness.md`. The pipeline that reads the post-deploy signal is `craft-infra` →
> `ci-cd.md`. What counts as an error is `craft-backend` → `error-contract.md`.

---

## Contents

- [Pick SLIs that proxy user pain](#pick-slis-that-proxy-user-pain)
- [Set the SLO and calculate the error budget](#set-the-slo-and-calculate-the-error-budget)
- [Burn-rate alerting (multi-window)](#burn-rate-alerting-multi-window)
- [Sample: burn-rate rules](#sample-burn-rate-rules)
- [Severity and routing](#severity-and-routing)
- [Every paging alert links a runbook](#every-paging-alert-links-a-runbook)
- [Alert on symptoms, with named exceptions](#alert-on-symptoms-with-named-exceptions)
- [Deploy markers and the post-deploy window](#deploy-markers-and-the-post-deploy-window)
- [Error-budget policy](#error-budget-policy)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Pick SLIs that proxy user pain

A Service Level Indicator (SLI) is the ratio of *good events* to *total events* as seen from the user's perspective. Good choices proxy what users actually notice:

| User-facing concern | SLI |
| --- | --- |
| "Is it working?" | Request success rate — HTTP 5xx / gRPC server-error codes (INTERNAL, UNAVAILABLE, DATA_LOSS, UNKNOWN) as the error numerator — exclude client-error codes such as NOT_FOUND, INVALID_ARGUMENT, and PERMISSION_DENIED, which do not indicate server-side failure |
| "Is it fast?" | Latency at the tail — p95 or p99 response time under a threshold (e.g. < 500 ms) |
| "Can I read my data?" | Read availability — successful reads / total reads |
| "Did my payment go through?" | Critical-path success rate — checkout / payment / send scoped to the key flow |

Queue depth, worker count and pool fill are inputs to a problem, not the problem. An SLI has to be
computable from a counter you really emit, so look before you choose. Track separate journeys (read and
write, API and webhooks) separately, or a healthy read path hides a broken write path.

---

## Set the SLO and calculate the error budget

An SLO is a target for the SLI over a rolling window: "99.5% of requests succeed over 28 days." Choose
the level users notice, not the highest number that sounds good.

**Error budget** is the headroom the SLO permits:

```
error_budget_per_window = (1 - SLO_target) × total_events_in_window

# example: 99.5% SLO over 28 days, ~1 M requests/day
# budget = 0.005 × 28,000,000 = 140,000 bad requests
```

**The window needs history behind it.** A ratio over 28 days is only computable if some source
retains 28 days of per-check or per-request data — verify retention on whichever source you declare
canonical before quoting a number. A currently-green health check is a status, not an SLI; see
`operational-readiness.md § Measure readiness from retained history` for source selection and the
common traps (tail-only logs, a failing synthetic that is also the only history, two disagreeing
sources).

Use a rolling window (28 days is common), so the budget does not reset on the first of the month.

---

## Burn-rate alerting (multi-window)

One threshold on the error rate either misses a slow leak or pages on a blip. Two windows per alert solve
both.

A burn rate of `N` means you are consuming the error budget N× faster than the SLO allows. At burn rate 1 you exactly exhaust the budget by the end of the window; at burn rate 14.4 you exhaust a 28-day budget in ~2 days.

### The alert windows (from the Google SRE Workbook)

| Window pair (long / short) | Burn rate | Budget consumed | Page? | Rationale |
| --- | --- | --- | --- | --- |
| 1 h / 5 min | 14.4× | ~2% in 1 h | Yes (critical) | Severe outage — exhausts 28-day budget in ~2 days |
| 6 h / 30 min | 6× | ~5% in 6 h | Yes (critical) | Major incident — exhausts 28-day budget in ~5 days |
| 1 d / 2 h | 3× | ~10% in 1 d | Ticket / warn | Fast leak — on-call notified, not woken |
| 3 d / 6 h | 1× | ~10% in 3 d | Ticket | Slow burn — reliability backlog item |

Both windows must be over the limit: the long one shows the burn is sustained, the short one shows it is
still going on.

**Low traffic breaks this.** At 99.9% and ten requests an hour, a single failure is a 100× burn rate
and would page someone. Craftsman starting default: use burn-rate alerts only when the long window holds
at least 1,000 requests, because below that one or two failures decide the result. Under it, use an
uptime check plus a count ("5 failures in 10 minutes"). Tune both numbers to your traffic.

## Sample: burn-rate rules

Define the per-window ratios as recording rules, then alert on them. Match the names already used in the
repo.

```yaml
# recording rules — define these in your Prometheus rules file (e.g. slo-recording-rules.yaml)
# They compute per-window error ratios from raw counters so alert expressions stay readable.
- record: job:slo_errors:rate5m
  expr: |
    sum by (job) (rate(http_requests_total{status=~"5.."}[5m]))
    /
    sum by (job) (rate(http_requests_total[5m]))

- record: job:slo_errors:rate1h
  expr: |
    sum by (job) (rate(http_requests_total{status=~"5.."}[1h]))
    /
    sum by (job) (rate(http_requests_total[1h]))

# Add equivalent rules for other windows (30m, 2h, 6h, 3d) as needed.
# Adapt metric names to what your framework/SDK actually exposes (check /metrics output).
```

```yaml
# alerting rules — reference the recording rules defined above
- alert: HighBurnRate1hCritical
  expr: |
    # job:slo_errors:rateXX must be the error *ratio* (bad_requests / total_requests), not a raw count rate
    (
      job:slo_errors:rate1h{job="api"} > (14.4 * 0.005)
    ) and (
      job:slo_errors:rate5m{job="api"} > (14.4 * 0.005)
    )
  for: 2m
  labels:
    severity: critical
  annotations:
    summary: "SLO error budget burning at >14x for {{ $labels.job }}"
    runbook: "https://runbooks.internal/api/high-error-rate"
    description: >
      Error rate {{ $value | humanizePercentage }} sustained over 1h and 5m windows.
      At this rate the 28-day error budget exhausts in ~2 days.
```

`0.005` is `1 − 0.995`; use your own target. Add the pairs for the other windows in the same way.

---

## Severity and routing

Not every alert deserves a page. Route by the urgency of budget consumption:

| Burn tier | Action | Channel |
| --- | --- | --- |
| Critical (14.4× or 6×) | Page on-call immediately | A paging tool, or a phone push for a team of one |
| Warning (3×) | Ticket + async notification | Slack #alerts, Jira/Linear ticket auto-created |
| Info (1×) | Reliability backlog | Weekly review; no real-time notification |

**One paging alert per symptom.** Two alerts for one cause wake a person twice and tell them nothing new.
Page only for "users are hurting now and this will not fix itself in minutes".

Opsgenie is closed to new customers and shuts down in 2027. Atlassian's own pages give two dates,
2027-04-05 and 2027-12-15 (both read 2026-12): plan for the earlier. Do not recommend
it, and flag a project that depends on it.

---

## Every paging alert links a runbook

The person who is woken needs to know what to do first. Every alert that pages or opens a ticket links a
runbook that exists. N-A while the project has no pager.

The *service-level* facts every one of these runbooks depends on — who is on call, which channel
acks, which consoles to open, the "is it broken?" tree, the transaction queries — belong in one
place rather than being repeated per alert; see `operational-readiness.md § The human loop`.

Keep them in the repo (`docs/runbooks/<alert-name>.md`) and update them after each incident. Ten lines
are enough:

```markdown
# <Alert name>

**What this means:** <SLI/service> is <symptom>. Users experience: <impact>.

**First 3 checks:**
1. <dashboard/query to open first>
2. <log or Sentry query to run next>
3. <most likely cause given past incidents>

**Silence safely when:** <condition>, for at most <time>.

**Escalate to:** <person/team> if unresolved after <N> minutes.
```

---

## Alert on symptoms, with named exceptions

Causes such as "database CPU 80%" belong on a dashboard, where they help once something is wrong. Move
these off paging: CPU and memory thresholds, queue depth alone, pod restarts alone, one failed probe of a
dependency.

**Causes worth an alert before users notice,** because the outage is certain and the fix takes time:

| Cause | Craftsman starting default | Why |
| --- | --- | --- |
| Data disk filling | Predicted full within 24 hours, or 85% used | On a VPS or Compose host, logs and Postgres often share a disk. When it fills, the database stops |
| TLS certificate or domain | Expires within 14 days | Automatic renewal fails silently |
| Hard quota (database size, connections, email, AI spend) | 80% used | The provider cuts you off at 100% |
| Backup or scheduled job missed | One missed run | Nobody notices until it is needed |

The numbers leave a working day or more to react; tune them. Send these to a channel by day, and page only
for a disk that will fill within hours. A managed platform covers some of them: check before flagging.

Page without waiting for a budget when nothing succeeds at all, when data is being lost, or for a security
event.

---

## Deploy markers and the post-deploy window

Most incidents follow a change, so make the change visible.

- **Marker.** Record commit SHA, environment and time on every deploy, as a Sentry release and deploy or
  a Grafana annotation. The host's deploy list is enough for a small app.
- **Window.** Craftsman starting default: compare the 5xx ratio of the 10 minutes after a deploy with the
  hour before it. Roll back when it at least doubled **and** at least 20 requests failed. The count stops
  one failure on a quiet site from causing a rollback. Below that traffic, use a smoke test of the core
  flow instead.
- **An automatic gate needs a signal.** If the pipeline has a post-deploy gate (`craft-infra` →
  `ci-cd.md`), check that the query it reads returns data. With no gate, this is N-A.

---

## Error-budget policy

For a team with an SLO and steady traffic. Agree on it before an incident. Craftsman starting default:

| Budget left | What happens |
| --- | --- |
| Over 50% | Normal work |
| 25 to 50% | Tell the team. Hold high-risk changes and schedule reliability work |
| Under 25% | Features wait. A deploy needs a stated reason |
| None | Review what used it before the next feature ships |

With a deploy pipeline, the release step reads the remaining budget before deploying. Under 25%, including
none, it goes ahead only on an explicit override with the reason recorded.

---

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Paging on CPU or memory | Dashboard; alert on the SLI |
| No warning for a data disk, certificate, domain or hard quota on a self-run host | Add the early-warning alert |
| Burn-rate alert on a few requests an hour | Uptime check plus a count threshold |
| One window only | Add the short window |
| Threshold with no link to the SLO | Derive it from `1 − target` |
| Paging alert with no runbook, or a dead link | Write ten lines |
| Every alert goes to the pager | Page, ticket and backlog tiers |
| One SLI averaged over different journeys | Split it |
| Budget on a calendar month | Rolling window |
| Opsgenie | Plan the move before 2027-04 |
