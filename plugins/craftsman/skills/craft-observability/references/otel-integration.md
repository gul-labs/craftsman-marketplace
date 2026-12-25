# OpenTelemetry

Use OpenTelemetry when a request crosses several services, or when the team already sends traces to a
backend such as Tempo, Honeycomb or Datadog. One web app with Sentry does not need it: Sentry already
traces, and a second tracer doubles the work. **When it is present, three things decide whether it
works: it loads first, the spans arrive, and logs carry the active span's id.**

> **Scope split.** This file owns SDK setup, trace ids in logs, propagation and log export.
> `serverless-vs-server.md` owns metrics transport and flushing on functions. `sentry.md` owns Sentry
> beside your own OpenTelemetry. `grafana.md` owns dashboards.

Verified 2026-12 by running the samples on `@opentelemetry/sdk-node` 0.303, `instrumentation-pino` 0.73
and Pino 10. SDK 3.x needs Node 22.15 or later; stay on 2.x below that. Check the installed versions
first. Python: `opentelemetry-instrument` does the same job, and its logging integration uses its own
field names.

## Contents

- [Node setup](#node-setup)
- [The endpoint trap](#the-endpoint-trap)
- [Load it first](#load-it-first)
- [Trace ids in logs](#trace-ids-in-logs)
- [Spans of your own](#spans-of-your-own)
- [Propagation across services and queues](#propagation-across-services-and-queues)
- [Log export](#log-export)
- [Degraded dependencies as a signal](#degraded-dependencies-as-a-signal)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Node setup

```ts
// instrumentation.ts: @opentelemetry/sdk-node on a long-lived Node server
import { NodeSDK } from '@opentelemetry/sdk-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici';
import { PinoInstrumentation } from '@opentelemetry/instrumentation-pino';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from '@opentelemetry/semantic-conventions';
import { config } from './config'; // validated env module, with no logger import inside
import { safePath } from './safe-path'; // logging.md, "Sample: pino-http mapping"

const sdk = new NodeSDK({
  resource: resourceFromAttributes({
    [ATTR_SERVICE_NAME]: config.SERVICE_NAME,
    [ATTR_SERVICE_VERSION]: config.RELEASE,
  }),
  // No url: the exporter reads OTEL_EXPORTER_OTLP_ENDPOINT itself and adds /v1/traces.
  traceExporter: new OTLPTraceExporter(),
  instrumentations: [
    // Incoming requests; without it no span is active and logs have no id. By default the span keeps the raw
    // path and query, reset tokens included. Versions with the older names use `http.url` and `http.target`.
    new HttpInstrumentation({
      startIncomingSpanHook: (req) => ({ 'url.path': safePath(req.url), 'url.query': '' }),
      // Outgoing: `server.address` is enough, because a webhook URL is often itself the credential.
      startOutgoingSpanHook: () => ({ 'url.full': '' }),
    }),
    new UndiciInstrumentation({ // outgoing fetch, including the traceparent header
      startSpanHook: () => ({ 'url.full': '', 'url.path': '', 'url.query': '' }),
    }),
    // Without this every log line is also sent over OTLP (the SDK's default logs exporter), beside stdout.
    new PinoInstrumentation({ disableLogSending: true }),
  ],
});
sdk.start();
// Sends the last batch. Await it at the end of the server's own SIGTERM drain, not in a listener here: a
// listener turns off Node's default exit, so the process would keep running without telemetry.
export const shutdownTelemetry = () => sdk.shutdown();
```

## The endpoint trap

**The endpoint trap.** `OTEL_EXPORTER_OTLP_ENDPOINT` is a base URL. Given as `url:` to an
OTLP/HTTP exporter, it is used as the full path, so spans are posted to `/` instead of `/v1/traces` and
vanish without an error in the app. (A gRPC exporter does take the base URL.) It
often works on a laptop, where the hardcoded fallback has the full path. Either leave `url` out, or give it
the complete traces URL.

---

## Load it first

Instrumentation patches libraries as they load, so it has to run before them.

```bash
# CommonJS build
node --require ./dist/instrumentation.js dist/server.js
# ES modules: the loader hook is needed as well
node --experimental-loader=@opentelemetry/instrumentation/hook.mjs --import ./dist/instrumentation.js dist/server.js
```

Without the hook, an ES module app still exports HTTP spans, so tracing looks fine while the Pino lines
have no ids. Node prints a warning about the loader flag; it is still the documented form.

**Next.js:** start the SDK from `register()` in `instrumentation.ts`, inside
`if (process.env.NEXT_RUNTIME === 'nodejs')`. The Node SDK cannot run on the Edge runtime, which means
`middleware.ts` on edge or a route with `runtime = 'edge'`. Next 16's `proxy.ts` runs on Node.

---

## Trace ids in logs

| Logger | Package | Fields it adds |
| --- | --- | --- |
| Pino | `@opentelemetry/instrumentation-pino` | `trace_id`, `span_id`, `trace_flags`; rename with `logKeys` |
| Winston 3 | `@opentelemetry/instrumentation-winston` | The same names, with no rename option |

Both add the ids whenever a span is active, with no child logger. **Both spellings are correct**: do not
report `trace_id` as missing correlation because you searched for `traceId`. What matters is one spelling
across services, dashboards and queries. To keep camelCase in Pino:

```ts
new PinoInstrumentation({
  logKeys: { traceId: 'traceId', spanId: 'spanId', traceFlags: 'traceFlags' },
});
```

Do not also attach a generated id under the same name. A separate `requestId` is fine.

Both packages can also send log records to the OpenTelemetry Logs SDK when a log exporter is configured.
With stdout collection or `pino-opentelemetry-transport` in place as well, each line arrives twice: set
`disableLogSending: true`.

---

## Spans of your own

Automatic instrumentation covers HTTP and most databases. Add a span where the business does something
worth timing:

```ts
// @opentelemetry/api
const tracer = trace.getTracer('billing');

export function chargeInvoice(invoiceId: string) {
  return tracer.startActiveSpan('payment.charge', async (span) => {
    try {
      span.setAttribute('invoice.id', invoiceId);
      return await gateway.charge(invoiceId);
    } catch (err) {
      // Name and code only: an error's message can carry a query's bound values (ORM and driver
      // errors do), and the span is exported to the tracing backend.
      const e = err as Error & { code?: string };
      span.recordException({ name: e.name }); // with `code` set too, the SDK exports the code as the type
      if (e.code) span.setAttribute('error.code', String(e.code));
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw err;
    } finally {
      span.end(); // startActiveSpan does not end it for you
    }
  });
}
```

- Ids are fine on spans and belong there, unlike on metric labels. Personal data belongs in neither.
- Use the stable names `db.system.name` and `db.query.text`. `db.system` and `db.statement` are the older
  ones. Record parameterized SQL, not the values.
- **One instrumentation path per signal for `pg`.** `@opentelemetry/instrumentation-pg` already creates a span
  for each `client.query`; a wrapper that creates spans as well records every query twice. Use the package for
  spans, and wrap by hand only for a signal nothing else records, such as a slow-query log.
- **Wrapping `pg` by hand:** wrap `client.query` once per client, in `pool.on('connect')`. That covers
  transactions, which run on a checked-out client, and `pool.query`, which calls `client.query` itself;
  wrapping both counts those queries twice. Keep every form the project uses working: call the original with
  the same `this` and arguments, a timed callback being the only substitution, and return exactly what it
  returns.
  - The first argument is a string, a `QueryConfig` (what Drizzle passes) or a submittable object such as
    `pg-cursor`. Read the text from the first two.
  - With no callback, `query` returns a promise: observe it without replacing it, and handle the rejection on
    your own branch. With a callback, as `pool.query` calls it, it returns nothing: substitute
    a callback that records the time, then calls the original with the receiver and arguments it was given.
    Where the callback sits on the `QueryConfig`, put the substitute on a shallow copy, `{ ...config, callback }`.
    Never change the caller's object: a reused config would be wrapped again on every call.
  - A submittable is returned itself, not a promise. Pass it through untouched, and time it from its own
    events or callback only if you need to.

---

## Propagation across services and queues

Over HTTP the two instrumentations above read and write `traceparent` for you. Do it by hand only where
they cannot reach, and use the API, not a regular expression:

```ts
// @opentelemetry/api: a queue. Producer:
const carrier: Record<string, string> = {};
propagation.inject(context.active(), carrier);
await queue.add('send-report', { reportId, trace: carrier });

// Consumer:
const parent = propagation.extract(context.active(), job.data.trace ?? {});
await tracer.startActiveSpan('job.send-report', {}, parent, async (span) => {
  try { await sendReport(job.data.reportId); } finally { span.end(); }
});
```

Context follows `await`, timers and promises by itself. It does not cross worker threads, child
processes or queues, so send the carrier along with the message.

---

## Log export

Use one path. Two paths double the bill and the noise.

| Setup | Path |
| --- | --- |
| Most hosts, Datadog, ELK | JSON to stdout, collected by the platform or an agent. **Default** |
| A backend that accepts OTLP | The log sending built into the Pino instrumentation, or `pino-opentelemetry-transport` |
| Loki without a collector | `pino-loki` |
| Datadog tracer (`dd-trace`) | It adds its own ids; `DD_LOGS_INJECTION` controls it. Do not run it beside this SDK |

- The app does not write to Elasticsearch directly: an outage there would become the app's outage.
- Loki labels stay low-cardinality (service, environment, region). `trace_id` and `userId` go into the
  line or structured metadata.
- A Pino transport runs in a worker thread, so it suits long-lived servers. On functions, use stdout.

---

## Degraded dependencies as a signal

Probe design is `craft-infra` → `runtime-health.md`. When a check fails, record it where a person will
see it, and return no details in public:

```ts
// Express readiness route
app.get('/ready', async (_req, res) => {
  const { ok, details } = await checkDependencies();
  if (!ok) {
    logger.error({ ...details }, 'health.dependency.degraded'); // e.g. { db: false, cache: true }
    dependencyDegraded.add(1);
  }
  res.status(ok ? 200 : 503).json({ status: ok ? 'ready' : 'degraded' });
});
```

Log on the change of state, or rate-limit the line, because a probe runs every few seconds.

**A "healthy" state proves nothing until something feeds it.** Before you trust or show the state of a
circuit breaker, timeout wrapper or leak tracker, search for its real callers. With none, it stays "closed,
0 failures" through an outage and misleads whoever is debugging. Put it on the real call path, or delete it
and stop reporting it.

---

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| `url: ...OTEL_EXPORTER_OTLP_ENDPOINT` on an OTLP/HTTP traces exporter | Remove `url`, or give the full `/v1/traces` URL |
| Only the logger instrumentation is registered | Add HTTP and Undici, or no span is ever active |
| ES module app started with `--import` only | Add the loader hook |
| SDK started after the logger or framework import | Preload it |
| A generated UUID stored as `traceId` beside OpenTelemetry | Let the instrumentation own that field |
| Same log line arrives twice | One export path; `disableLogSending: true` |
| Hand-written Winston trace format | `@opentelemetry/instrumentation-winston` |
| Node SDK started on the Edge runtime | Gate on `NEXT_RUNTIME === 'nodejs'` |
| Queue consumer starts a new, unrelated trace | Carry the context in the message |
| `/ready` returns dependency names or errors to anyone | Return the status only |
| `trace_id` or `userId` as a Loki or metric label | Move it into the log line or the span |
