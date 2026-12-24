# Serverless vs Long-Lived: Metrics and Tracing Transport

A Prometheus client keeps counters in the memory of one process and waits to be scraped. On serverless
there is no such process, so it reports nothing and raises no error. **Choose the transport that matches
how long the process lives.**

> **Scope split.** This file owns the metrics and tracing transport per runtime, flushing, and metrics
> derived from logs. Dashboards are `grafana.md`. OpenTelemetry setup is `otel-integration.md`. Sentry
> flushing is `sentry.md`. Probes, drain windows and scaling are `craft-infra` → `runtime-health.md` and
> `scale-resilience.md`.

Before steady traffic, most apps need no metrics client at all: the host's charts plus Sentry are enough.
Do not raise a finding for its absence.

## Contents

- [Why pull-based metrics break on serverless](#why-pull-based-metrics-break-on-serverless)
- [The decision table](#the-decision-table)
- [Cloudflare Workers](#cloudflare-workers)
- [Serverless: push over OTLP](#serverless-push-over-otlp)
- [Serverless: vendor SDKs](#serverless-vendor-sdks)
- [Log-based metrics](#log-based-metrics)
- [Flush before exit](#flush-before-exit)
- [Long-lived servers: the Prometheus client](#long-lived-servers-the-prometheus-client)
- [Sample: Prometheus registry](#sample-prometheus-registry)
- [Tracing across the boundary](#tracing-across-the-boundary)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Why pull-based metrics break on serverless

Each instance holds its own partial counts, starts from zero, and disappears. A `/metrics` route on a
function answers for whichever instance took the call. The numbers look plausible and are wrong, and
alerts built on them never fire.

---

## The decision table

Find the target from `vercel.json`, `netlify.toml`, `serverless.yml`, `wrangler.jsonc` or `wrangler.toml`,
SAM or CDK files, `supabase/functions/`, `fly.toml`, a `Dockerfile` or a Compose file.

| Runtime | Examples | Metrics | Tracing |
| --- | --- | --- | --- |
| **Function** | AWS Lambda, Vercel Functions, Netlify Functions | Platform charts, then log-based metrics, then OTLP push | Sentry, or OTLP (HTTP by preference) with a flush |
| **Worker or edge** | Cloudflare Workers, Vercel Edge, Supabase Edge Functions | Platform charts, log-based metrics | Platform tracing, or the Sentry SDK for that runtime (`@sentry/cloudflare`; `@sentry/nextjs` on Vercel Edge; `@sentry/deno` on Supabase) |
| **Long-lived server** | Railway, Render, Fly.io, a VPS, Docker, Kubernetes | Prometheus client scraped by Grafana Alloy or Prometheus | OTLP to a collector or backend |
| **Hybrid** | Next.js on Vercel with a separate worker | Decide per process; do not share a client | One backend, `traceparent` across the boundary |

A container that scales to zero still counts as long-lived for its lifetime, but scraping misses the time
it is off. If the process can be frozen after a response, treat it as a function.

---

## Cloudflare Workers

Verified 2026-12; check Cloudflare's docs.

- Set `observability.enabled` in the wrangler config. New Workers have it on; older ones may not.
  Tracing has its own switch, `observability.traces.enabled`.
- Log with `console.log({ event: 'order.placed', orderId })`. An object is indexed; a sentence is not.
- Logs are kept for at most 7 days. Export them if you need longer.
- Traces and logs can be exported over OTLP with JSON encoding to a destination set in Cloudflare.
  Metrics are not listed as exportable.
- The Node OpenTelemetry SDK is not the tool here. Read config from the handler's bindings.

---

## Serverless: push over OTLP

For Node functions with enough traffic to justify custom metrics:

```ts
// Node function: @opentelemetry/sdk-metrics
import { MeterProvider, PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';

// Endpoint, auth header and temporality come from the standard OTEL_EXPORTER_OTLP_* variables,
// which the exporter reads itself. Declare them in the validated env schema too.
export const meterProvider = new MeterProvider({
  readers: [new PeriodicExportingMetricReader({ exporter: new OTLPMetricExporter({ timeoutMillis: 2000 }) })],
});
// Flush before the handler returns: see "Flush before exit".
```

- Prefer OTLP over HTTP (port 4318). gRPC also works on Node functions such as AWS Lambda when it is flushed,
  so a working gRPC exporter there is not a finding. Cloudflare Workers and the Next.js Edge runtime
  cannot run it.
- **Check which temporality the backend takes.** Functions naturally produce deltas
  (`OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE=delta`), and Datadog-style backends accept them.
  Prometheus and Mimir are built for cumulative data and take deltas only through experimental server
  settings, so convert them in a collector or send cumulative.
  Otherwise counters can be missing or wrong while the app reports no error.

---

## Serverless: vendor SDKs

- **AWS Lambda:** `aws-embedded-metrics` writes metrics to stdout and CloudWatch extracts them, with no
  network call. `metricScope` flushes when the handler ends; a logger from `createMetricsLogger()` needs
  `await metrics.flush()` before the return, or its metrics are lost.
- **Vercel:** duration, errors and cold starts are in the dashboard; `@vercel/otel` forwards spans.
- **Datadog, New Relic:** their Lambda extension outlives the handler, which solves flushing. Not
  confirmed for Dynatrace: read its page.

If one is already wired, extend it. Do not add a second system.

---

## Log-based metrics

The cheapest way to count something without a metrics client, and enough for most small apps:

1. Log an event with typed fields: `{ "msg": "order.placed", "amountCents": 1420, "durationMs": 142 }`.
2. Let the log backend turn it into a series: a CloudWatch metric filter, Datadog log-based metrics, or
   a Loki recording rule.

Alerts evaluate a little later than with a real metric, and latency percentiles are rough. Move to a
metrics client when an SLO depends on the number.

---

## Flush before exit

A function can be frozen as soon as it returns, and whatever is still buffered is lost.

```ts
// Node function with your own OpenTelemetry providers
export async function handler(event: unknown) {
  try {
    return await doWork(event);
  } finally {
    await Promise.allSettled([meterProvider.forceFlush(), tracerProvider.forceFlush()]);
  }
}
```

Await it, or hand it to the platform's `waitUntil`. Keep the exporter timeout well inside the function's
remaining time (about 2 seconds is a workable starting point), so that a slow telemetry backend cannot
fail the request: set `timeoutMillis: 2000` on each exporter, or `OTEL_EXPORTER_OTLP_TIMEOUT=2000`. With
the default, a hung backend held every invocation for 10 seconds in a test. SIGTERM and draining on servers → `craft-infra` → `runtime-health.md`.

---

## Long-lived servers: the Prometheus client

`prom-client` was renamed `@prometheus-io/client` in August 2026, and npm marks the old name as replaced
(verified 2026-12). Accept either in an existing project; use the new name in new code, and read its
changelog before switching, because the rename came with breaking changes.

- **Every custom counter and histogram names the served registry** in `registers`. Otherwise the
  scrape succeeds, the series is missing and its alert never fires.
- **One registry per process, at module scope.** "Already registered" errors in Next.js development come
  from hot reload; keep the registry on `globalThis`.
- **`/metrics` is not public.** Bind it to an internal port, or require a secret from the scraper.
- **Labels are short fixed lists** (`route`, `method`, `status`). `userId` or a raw URL creates a series
  per value and can take Prometheus down.

---

## Sample: Prometheus registry

```ts
// Express on a long-lived server: @prometheus-io/client
import client from '@prometheus-io/client';

const registry = new client.Registry();
client.collectDefaultMetrics({ register: registry });
const ordersPlaced = new client.Counter({
  name: 'orders_placed_total',
  help: 'Orders placed',
  registers: [registry], // without it the counter goes to the default registry, not to /metrics
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', registry.contentType);
  res.end(await registry.metrics());
});
```

---

## Tracing across the boundary

Send `traceparent` on every call between your own services and read it on the other side; the HTTP and
Undici instrumentations do both. Use one trace backend for both ends, or the two halves never join.

---

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| `prom-client` or `@prometheus-io/client` in a function or Worker | Platform charts, log-based metrics or OTLP push |
| `/metrics` route on a function | Remove it; the numbers are per instance |
| Registry or counter created per request | Module scope |
| User id, email or raw URL as a label | A bounded label |
| Telemetry not flushed before return, or flushed without `await` or `waitUntil` | Flush with a limit |
| Delta metrics sent straight to Prometheus or Mimir, with no delta-ingestion setting on the server | Convert in a collector, or send cumulative |
| gRPC exporter on Cloudflare Workers or the Next.js Edge runtime | OTLP over HTTP |
| Worker without `observability` in its config | Enable it |
| `/metrics` reachable from the internet | Internal port or a secret |
| Two metrics vendors side by side | Extend the one that is there |
| Grafana Agent in the stack | End of life since 2025-11; move to Grafana Alloy |
