# Grafana Dashboards

**For projects that run their own dashboards.** Before that, Sentry and the host's built-in charts are
enough, and a missing dashboard is not a finding.

A dashboard clicked together by hand drifts, disappears, and is never reviewed. **Keep dashboards as code,
and keep only panels that would change what someone does.**

> **Scope split.** This file owns dashboard structure, datasource variables, RED and USE panels and label
> cardinality. Which metrics source fits the runtime, and metrics from logs, are `serverless-vs-server.md`.
> Alert rules, recording rules and deploy markers are `slo-alerts.md`.

---

## Contents

- [Dashboard-as-code: provisioned, not hand-clicked](#dashboard-as-code-provisioned-not-hand-clicked)
- [Datasource choice per runtime](#datasource-choice-per-runtime)
- [The panels that matter: RED for services](#the-panels-that-matter-red-for-services)
- [The panels that matter: USE for infrastructure](#the-panels-that-matter-use-for-infrastructure)
- [Panel construction discipline](#panel-construction-discipline)
- [Vanity panels: what to cut](#vanity-panels-what-to-cut)
- [Variables and multi-service dashboards](#variables-and-multi-service-dashboards)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Dashboard-as-code: provisioned, not hand-clicked

Use whichever the repo's infrastructure already uses. The default is JSON files:

**JSON provisioning.** A self-hosted Grafana reads dashboard JSON from a folder in the repo, usually
`infra/grafana/dashboards/` or `monitoring/`. Grafana Cloud does not mount your files: send the same JSON
through its API or the Terraform provider.

```jsonc
// infra/grafana/dashboards/api-service.json (abbreviated)
{
  "uid": "api-service-red",
  "title": "API Service — RED",
  "tags": ["service", "red", "api"],
  "templating": { "list": [ /* template variables */ ] },
  "panels": [ /* ... */ ],
  "schemaVersion": 39
}
```

Set `uid` yourself. A generated one changes on re-import and breaks bookmarks and alert links.

**Terraform (Grafana provider, strong if infra is already Terraformed):**

```hcl
resource "grafana_dashboard" "api_service_red" {
  config_json = file("${path.module}/dashboards/api-service.json")
  folder      = grafana_folder.services.id
}
```

**The JSON is the truth, and the UI is read-only in production.** With `allowUiUpdates: false`, Grafana
blocks saving a provisioned dashboard. With `true`, a UI edit lives in Grafana's database until the next
change to the file overwrites it.

---

## Datasource choice per runtime

Choose the source in `serverless-vs-server.md`. Refer to it by a variable, so that one JSON file works in
staging and production, and **define that variable in the dashboard**:

```jsonc
// in "templating.list", as the first entry
{ "name": "DS_PROMETHEUS", "type": "datasource", "query": "prometheus" }
// in every panel and query variable
"datasource": { "type": "prometheus", "uid": "${DS_PROMETHEUS}" }
```

Grafana fills in `${DS_PROMETHEUS}` by itself only when a person imports a shared dashboard. A provisioned
file that uses the name without defining it opens with "datasource not found".

---

## The panels that matter: RED for services

Each user-facing service, queue consumer or job gets a row with three panels:

**Rate**, per route. Metric names differ by library, so look at `/metrics` first. OpenTelemetry's HTTP
metric is `http_server_request_duration_seconds` where Prometheus adds the unit; the Node
`PrometheusExporter` serves it without `_seconds`, with labels `http_request_method` and
`http_response_status_code`.

```promql
# Example — verify metric and label names against your exporter
sum by (route, method) (
  rate(http_requests_total{job="api-service"}[5m])
)
```

**Error rate**, as a percentage, with the raw count beside it: 1% of 10 requests is not 1% of 10,000.

```promql
# Error rate as a percentage
sum(rate(http_requests_total{job="api-service", status=~"5.."}[5m]))
/
sum(rate(http_requests_total{job="api-service"}[5m]))
* 100
```

**Duration**, as P50, P95 and P99 from a histogram. `summary` quantiles cannot be combined across
instances.

```promql
# P99 via histogram — bucket metric name varies by library
histogram_quantile(0.99,
  sum by (le) (
    rate(http_request_duration_seconds_bucket{job="api-service"}[5m])
  )
)
```

---

## The panels that matter: USE for infrastructure

For hosts, databases, caches and queues you run yourself: utilization, saturation, errors.

| Resource | Utilization | Saturation | Errors |
| --- | --- | --- | --- |
| CPU | `rate(node_cpu_seconds_total{mode!="idle"}[5m])` / cores (node_exporter), or `rate(container_cpu_usage_seconds_total[5m])` (cAdvisor/kubelet) | Run-queue length, steal time | Thermal throttle events |
| Memory | `used / total` | OOM kills, swap usage | — |
| Database connections | active / pool max | Queue depth, wait time | Query errors, deadlocks |
| Cache (Redis/Memcached) | memory used / maxmemory | Eviction rate | Connection errors |
| Message queue | consumer lag (bytes or messages behind) | Producer backpressure | DLQ depth, poison messages |

Add only the cells that would make someone act, and disk space on any host that holds a database.

---

## Panel construction discipline

- **One question per panel,** named as such: "P99 latency, API".
- **Set the unit** (`s`, `reqps`, `percent`, `bytes`). Percent panels run from 0 to 100, latency from 0.
- **Draw the SLO as a threshold,** so the panel turns red when it is breached.
- **Link the runbook** from panels that show an error condition.
- **Default range and refresh in the JSON:** last hour and 30 to 60 seconds suit operations.

---

## Vanity panels: what to cut

Ask of each panel: what would someone do differently if it spiked? If the answer is nothing, cut it. The
usual ones are CPU gauges with no threshold, the same metric twice, forty panels from twelve services on
one page, and panels that say "No data" and teach people to ignore the board.

**When a signal genuinely lives in another console** — the hosting provider's analytics, a workflow
UI, a vendor dashboard — add a text panel of deep links pointing there rather than a graph whose
query you already know returns nothing. A link row is honest and useful; a "No data" panel is a
coverage claim the dashboard can't back (`operational-readiness.md § Be honest about coverage`).

---

## Variables and multi-service dashboards

Variables let one dashboard serve several services and environments:

```jsonc
"templating": {
  "list": [
    { "name": "DS_PROMETHEUS", "type": "datasource", "query": "prometheus" },
    {
      "name": "env",
      "type": "custom",
      "options": [
        { "text": "production", "value": "production" },
        { "text": "staging", "value": "staging" }
      ],
      "current": { "text": "production", "value": "production" }
    },
    {
      "name": "service",
      "type": "query",
      "datasource": { "type": "prometheus", "uid": "${DS_PROMETHEUS}" },
      "query": "label_values(http_requests_total{env=\"$env\"}, job)",
      "refresh": 2
    }
  ]
}
```

Use them in every query (`job="$service"`). On a large Prometheus, give `label_values()` a metric selector,
or use a fixed list; without a selector it scans every series. If it is still slow, narrow the matcher or query a
low-cardinality recording rule.

**Label cardinality.** Every label combination is its own series. Keep labels to short fixed lists (`job`,
`environment`, `route`, `status_class`). User ids, trace ids and paths belong in traces and logs, the
path with its query dropped and any token in it masked (`safePath` in `logging.md`); as labels they can
bring Prometheus down or multiply a Grafana Cloud bill.

---

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Production dashboards exist only in the UI | Export the JSON and provision it |
| No `uid`, or a generated one | Set a stable one |
| `${DS_...}` used but never defined in `templating` | Add the datasource variable |
| Datasource named by a hardcoded string | Use the variable |
| No rate, error or duration panel for a user-facing service | Add the RED row |
| `summary` quantiles averaged across instances | Use a histogram |
| User id, request id or raw URL as a label | Move the id to a log or span; label by route template, not URL |
| No unit or threshold on a RED panel | Set both |
| Panel with no data | Emit the metric first, or link to the console that has it |
| Prometheus scrape of a function | `serverless-vs-server.md` |
