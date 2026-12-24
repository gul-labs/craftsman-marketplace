# Sentry

Sentry comes first because it gives the most signal for the least setup. It also receives whatever the
SDK decides to send, and that default changed. The discipline: **init once per runtime, choose what is
collected, tag release and environment, and flush before a function ends.**

> **Scope split.** This file owns init, collection and scrubbing, capture, release tagging, sampling,
> sourcemaps and flush. Browser-side setup, replay and the Next.js files are in `browser-rum.md`. The
> safe error shape returned to callers is `craft-backend` → `error-contract.md`. The DSN is a public
> ingest address and may ship to browsers; the auth token used by the build is a real secret
> (`craft-security` → `secrets.md`).

Verified 2026-12 against `@sentry/node` 11.29. **Read the installed major in the lockfile before you
use or judge anything here:** v11 changed defaults, hooks and OpenTelemetry support. Check Sentry's
migration guide for a newer major. Python uses `sentry-sdk`, whose options have different names and
defaults, so read its own docs.

## Contents

- [Init](#init)
- [What the SDK collects](#what-the-sdk-collects)
- [Scrubbing hooks per major](#scrubbing-hooks-per-major)
- [Sample: scrubEvent](#sample-scrubevent)
- [Capture in every runtime](#capture-in-every-runtime)
- [Release and environment](#release-and-environment)
- [Sampling](#sampling)
- [Sourcemaps](#sourcemaps)
- [Serverless: flush before exit](#serverless-flush-before-exit)
- [Trace ids in logs](#trace-ids-in-logs)
- [Sentry beside your own OpenTelemetry](#sentry-beside-your-own-opentelemetry)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Init

One init per process, before other application code. A second call replaces the first.

```ts
// instrument.ts: @sentry/node 11, Node 20.19+
import * as Sentry from '@sentry/node';
import { config } from './config'; // the repo's validated env module

Sentry.init({
  dsn: config.SENTRY_DSN,
  environment: config.APP_ENV,     // production | preview | staging | development
  release: config.SENTRY_RELEASE,  // the full git SHA
  tracesSampleRate: 0.1,
  dataCollection: {                // v11: leaving this out collects almost everything
    userInfo: false,
    cookies: false,
    httpHeaders: {                 // forwarding headers carry client IPs; Referer repeats the URL
      request: { deny: ['forwarded', '-ip', 'remote-', 'via', '-user', 'referer', 'url', 'uri'] },
      response: true,
    },
    httpBodies: [],
    urlQueryParams: false,
    databaseQueryData: false,
    queues: false,
    graphQL: { document: true, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    stackFrameVariables: false,
  },
  beforeSend: scrubEvent,          // see "Scrubbing hooks per major"
  beforeSendSpan: scrubSpan,       // spans never reach beforeSend
});
```

Load it with `node --import ./instrument.js app.js`. v11 no longer supports loading it with `--require`.

Pick the SDK for the runtime: `@sentry/node`, `@sentry/nextjs`, `@sentry/react`, `@sentry/cloudflare`.
A worker process inside a Next.js monorepo (Temporal, BullMQ, a plain server) uses `@sentry/node`,
because `@sentry/nextjs` can resolve to a build without the Node exports there.

---

## What the SDK collects

| | v10 and earlier | v11 and later |
| --- | --- | --- |
| Setting | `sendDefaultPii` (late 10.x also accepts `dataCollection`: typed in 10.54, and see below for what it did not stop) | `dataCollection`; `sendDefaultPii` was removed |
| When unset | No AI content, but request bodies, cookies, headers (`Authorization` included) and query strings still go out on a server's error events (tested with `@sentry/node` on Express, 8.55, 9.47 and 10.78; on 10.78 the block's `dataCollection` did not stop the body or `Authorization` either) | Collects user info with IP address, cookies, headers, bodies, database query data, queue arguments, AI prompts and outputs |

So on a server running v10 or earlier the setting is not the control (the browser SDK captures no incoming
request, so this does not apply to a browser-only app). No option removes the client IP either. Remove
the request's copies in code, from the event and from the transaction's trace data, where the headers,
the client address and the URL are repeated:

```ts
// @sentry/node 8 to 10, on a server. On v11 use `dataCollection` and the scrubber below.
import * as Sentry from '@sentry/node';
import { maskUrls, safePath } from './safe-path'; // logging.md

// Span data keys that copy the request, the client's address or its user agent.
const REQUEST_COPY = /^(http\.request\.header\.|http\.query$|url\.query$|url\.full$|http\.url$|http\.target$|client\.address$|http\.client_ip$|net\.peer\.ip$|network\.peer\.address$|user_agent\.|http\.user_agent$)/;

function cleanData<T extends Record<string, unknown>>(data: T): T {
  for (const key of Object.keys(data)) if (REQUEST_COPY.test(key)) delete data[key];
  return maskUrls(data); // url, url.path: path tokens on the routes TOKEN_PATH lists
}

export function scrubRequest<T extends Sentry.Event>(event: T): T {
  if (event.request) {
    delete event.request.data;
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.query_string;
    if (event.request.url) event.request.url = safePath(event.request.url);
  }
  if (event.transaction) event.transaction = maskUrls(event.transaction);
  const trace = event.contexts?.trace;
  if (trace?.data) trace.data = cleanData(trace.data);
  for (const span of event.spans ?? []) {
    if (span.data) span.data = cleanData(span.data);
    if (span.description) span.description = maskUrls(span.description);
  }
  if (event.breadcrumbs) event.breadcrumbs = maskUrls(event.breadcrumbs);
  // The envelope header repeats the transaction name; the SDK builds it from this field after the hook.
  const dsc = event.sdkProcessingMetadata?.dynamicSamplingContext as { transaction?: string } | undefined;
  if (dsc?.transaction) dsc.transaction = maskUrls(dsc.transaction);
  return event;
}

Sentry.init({
  dsn: env.SENTRY_DSN,
  tracesSampleRate: 0.1,
  integrations: [Sentry.httpIntegration({ maxIncomingRequestBodySize: 'none' })], // 9 and 10; 8 has no such option
  beforeSend: scrubRequest,
  beforeSendTransaction: scrubRequest,
});
// The transaction name also leaves in the envelope header and in the `baggage` header to downstream hosts,
// which no event hook sees.
Sentry.getClient()?.on('createDsc', (dsc) => { delete dsc.transaction; });
```

Tested on 8.55, 9.47 and 10.78 with a request carrying a body password, `Authorization`, a session cookie,
an API key, tokens in `Referer`, `x-original-url` and the query string: none of them, nor the client IP,
appeared anywhere in what was sent, and the transactions still arrived with their op, status and spans. A
token in the path is masked only on the routes `TOKEN_PATH` lists (`safe-path.ts`): list every route whose
URL carries one, outgoing calls included. This function handles request copies and URLs only: exception
messages, `extra` and `user` still need the sample scrubber. `beforeSendTransaction` runs only with tracing
on; `traceLifecycle: 'stream'` on 10.x was not tested.

Sentry filters values whose key looks sensitive (`password`, `token`). Do not rely on that alone. A
JSON request body is sent as one string, so a password inside it goes out in clear text. We confirmed
this on 11.29 with an in-memory transport.

Where the installed major cannot be read (a range such as `latest` and no lockfile), check the
settings against every major the manifest allows and report what any of them would send, marked
`inferred` (craft-audit `workspace.md`, the no-lockfile rule).

Two leaks remain even with `userInfo: false`:

- **Forwarding headers.** `x-forwarded-for` is recorded as a span attribute unless `httpHeaders` denies
  it, as above.
- **Your own `setUser`.** `Sentry.setUser({ id, email })` puts the email on every error event and
  every span, and `beforeSend` never sees the spans. Call `Sentry.setUser({ id })` only.

Turning a category on is a fair choice when someone made it. Look for a comment or a decision, not for
one particular value. AI prompts need extra care (`craft-ai` → `data-privacy.md`).

---

## Scrubbing hooks per major

Collection settings are the first line. Hooks catch what your own code attaches.

An ORM or database driver error can carry the query's bound values, or the stored row a failed constraint quotes (emails, tokens), in its message and
fields (`logging.md § Redaction` says how to judge what one can carry), so sending the raw error with such a value still in it is `sensitive-data-to-third-party` (a record id alone is not one): report the name, code and ids. A hook that blanks the message and drops those fields before the event leaves, as the sample scrubber does, clears it. The
samples in this file capture `err` as thrown, and the sample scrubber drops console breadcrumbs from every error event (`beforeSend` never sees a v10 transaction: drop console breadcrumbs in `beforeBreadcrumb` as well where tracing is on), and blanks every exception message and drops `extra` and the errors' own contexts of an event whose thrown error, or a cause under it (past 50 errors in a chain it assumes there is one), is one of
the classes its `DB_ERROR` list names: where a database call can throw inside a captured path, report a new error that carries only
the name, code and ids. If callers need the original thrown on, the SDK's own handlers may capture
it too, linked causes included, so also in `beforeSend`, for any event whose exception chain holds an ORM or driver error, replace each exception
value in the chain with the error's name and code and delete the fields it attached. The event still
arrives with its stack, whether or not a sanitized one was also reported. Contexts the app sets itself
(`order`, `user`) are kept by the sample: put ids in them, never text copied from a caught error. A client
that returns its error as a plain object (`supabase-js`: `{ error }` with `details` that can quote the row)
is not one of those classes: capture `new Error(error.code)`, never the object. An HTTP client error
holds the request's headers and body in its own fields (Axios: `err.config`). They reach Sentry where
`extraErrorDataIntegration` is on or the code attaches the error as `extra` or a context: search for both.

| Hook | Runs on | Note |
| --- | --- | --- |
| `beforeSend` | Errors and messages | All majors |
| `beforeSendTransaction` | Transactions | **v10 and earlier only.** v11 streams spans and never calls it, unless `traceLifecycle: 'static'` is set |
| `beforeSendSpan` | Each span | v11 passes `name` and `attributes` (before: `description` and `data`). `span.is_segment` marks the root span. URL attributes such as `url.full` keep the path whatever is collected, so mask tokens there (`scrubSpan` below). It cannot drop a span; use `ignoreSpans` |
| `beforeBreadcrumb` | Breadcrumbs | URLs, clicked text and console output |
| `beforeSendLog` | Sentry logs | Only if Sentry logs are used |

An upgrade from v10 therefore turns off scrubbing done in `beforeSendTransaction` while the code still
looks right. `ignoreTransactions` stops working the same way.

Keep the stack trace: it is the reason to use Sentry. Return `null` only for known noise. Sentry's
server-side scrubbing is a backstop, because by then the data has already left.

---

## Sample: scrubEvent

```ts
// scrub.ts: @sentry/node 11
import type { ErrorEvent, EventHint } from '@sentry/node';
import { maskUrls, safePath } from './safe-path'; // logging.md, "Sample: pino-http mapping"

const SENSITIVE = /passw(or)?d|token|secret|api[-_]?key|authorization|cookie|ssn|card/i;
// Error classes whose message can carry a query's bound values. List the ones your ORM and driver throw,
// and any wrapper class of yours that copies a database message without keeping the error as `cause`.
const DB_ERROR = /Prisma|Drizzle|DatabaseError|PostgresError|QueryFailed/;

// The `name` and the class name of the thrown error and of every error under it (its `cause`, and the
// `errors` of an AggregateError). Both names are needed: node-postgres sets `name` to "error" on its
// DatabaseError, and Drizzle's query error keeps "Error".
function chainNames(thrown: unknown): string[] {
  const names: string[] = [];
  const queue: unknown[] = [thrown];
  for (let seen = 0; queue.length > 0 && seen < 50; seen += 1) {
    const cur = queue.shift();
    if (typeof cur !== 'object' || cur === null) continue;
    const { name, constructor, cause, errors } = cur as {
      name?: unknown; constructor?: { name?: string }; cause?: unknown; errors?: unknown;
    };
    names.push(String(name), constructor?.name ?? '');
    if (cause) queue.push(cause);
    if (Array.isArray(errors)) queue.push(...errors);
  }
  if (queue.length > 0) names.push('DatabaseError'); // too many to check: treat it as one
  return names;
}

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, SENSITIVE.test(k) ? '[Filtered]' : redact(v)]),
  );
}

export function scrubEvent(event: ErrorEvent, hint: EventHint): ErrorEvent | null {
  if (event.request) {
    delete event.request.cookies;
    delete event.request.query_string;
    delete event.request.data; // often an unparsed string, so key-based redaction misses it
    event.request.url = event.request.url && safePath(event.request.url); // no query, token segments masked
    for (const h of Object.keys(event.request.headers ?? {})) {
      // Referer and proxy headers repeat the URL, token included.
      if (SENSITIVE.test(h) || /referer|ur[il]/i.test(h)) delete event.request.headers?.[h];
    }
  }
  event.transaction = maskUrls(event.transaction); // "GET /reset-password/<token>"
  event.message = maskUrls(event.message);
  for (const ex of event.exception?.values ?? []) {
    ex.value = maskUrls(ex.value); // "Failed to fetch https://..."
    // An inline script's file name is the page URL. debug_meta repeats the names, and the two must match.
    for (const frame of ex.stacktrace?.frames ?? []) frame.filename = maskUrls(frame.filename);
  }
  event.debug_meta = maskUrls(event.debug_meta);
  if (event.user) event.user = { id: event.user.id };
  if (event.extra) event.extra = redact(event.extra) as typeof event.extra;
  // A database error anywhere in the chain blanks every message in it, wrappers included, since a
  // wrapper often copies the database message into its own. Types and stacks are kept.
  const names = chainNames(hint.originalException);
  if (names.some((n) => DB_ERROR.test(n))) {
    for (const ex of event.exception?.values ?? []) ex.value = '[Filtered: database error]';
    // The query and its parameters can also ride in `extra`, or in `contexts` when an integration
    // copies an error's own fields: it files them under that error's name or class name, so drop the
    // context of every error in the chain (a wrapper's context can hold its cause as text).
    delete event.extra;
    for (const key of Object.keys(event.contexts ?? {})) {
      if (names.includes(key) || DB_ERROR.test(key)) delete event.contexts?.[key];
    }
  }
  // Console lines hold whatever the app printed, a raw database error included, and ride along as
  // breadcrumbs on every later event, the sanitized one too. They are not sent.
  event.breadcrumbs = maskUrls(event.breadcrumbs?.filter((crumb) => crumb.category !== 'console'));
  // An outgoing webhook's URL is often itself the credential: keep only the host.
  for (const { data } of event.breadcrumbs ?? []) {
    if (typeof data?.url === 'string') data.url = data.url.replace(/^(https?:\/\/[^/]+).*/, '$1');
  }
  return event;
}

// v11 spans. An outgoing call keeps `server.address` and loses its URL, for the same reason.
export function scrubSpan<T extends { name: string; attributes: Record<string, unknown> }>(span: T): T {
  const clean = maskUrls(span);
  delete clean.attributes['sentry.status.message']; // a failed span's copy of the raw error message: bound values and all
  if (clean.attributes['sentry.op'] === 'http.client') {
    for (const key of ['url.full', 'url.path', 'url.query', 'url.fragment']) delete clean.attributes[key];
    // The SDK's own name is already method and host; one your code gave the span can hold the URL.
    const { 'http.request.method': method = 'HTTP', 'server.address': host = 'external' } = clean.attributes;
    clean.name = `${method} ${host}`;
  }
  return clean;
}
```

---

## Capture in every runtime

Unhandled exceptions and rejections are captured once init runs in that process. The usual gap is a
runtime with no init at all, or a framework that catches the error first.

| Where | What must exist |
| --- | --- |
| Next.js App Router (15.3+; older versions: `browser-rum.md`) | `instrumentation-client.ts`, `sentry.server.config.ts` loaded from `instrumentation.ts`, `export const onRequestError = Sentry.captureRequestError`, `app/global-error.tsx`, and an edge config only if edge routes exist. Code in `browser-rum.md` |
| Express, Fastify, Koa on v11 | Nothing extra: 5xx errors are captured. `setup…ErrorHandler` calls are deprecated |
| Express, Fastify on v8 to v10 | `Sentry.setupExpressErrorHandler(app)` after the routes and before your own handler; `setupFastifyErrorHandler(app)` for Fastify |
| Hono | From 11.2 the runtime's own SDK (`@sentry/node`, `@sentry/cloudflare`) instruments Hono (`honoIntegration`): remove `@sentry/hono`. On 11.0 and 11.1, `@sentry/hono` |
| React SPA | Init before render, plus `Sentry.ErrorBoundary` |
| Workers, queues, cron | Their own init. The web process does not cover them |
| Supabase Edge Functions | An init per function, or a shared wrapper, plus a flush. Before launch, a small single-call function needs neither: platform logs plus the client's capture are enough where the function returns its failures to the caller, also when that capture waits for consent |

- **A manual crash handler.** A `process.on('uncaughtException')` handler that only calls
  `captureException` adds nothing to the built-in one, and it keeps the crashed process running. Remove it.
- **Custom `integrations`.** An array adds to the defaults. A function that returns a shorter list, or
  `defaultIntegrations: false`, can remove the global handlers.
- **Handled but worth knowing.** When code recovers from a failed dependency, report it with context:

```ts
Sentry.withScope((scope) => {
  scope.setTag('dependency', 'payments');
  scope.setContext('order', { orderId }); // ids only
  Sentry.captureException(err);
});
```

---

## Release and environment

- **`environment`** comes from an explicit deployment variable (`APP_ENV`, or `VERCEL_ENV` mapped to
  it). `NODE_ENV` is `production` on preview builds, so preview errors would land in the production
  view and set off its alerts. Without a value the SDK reports `production`.
- **`release`** is the full git SHA, the same string the build uses (`craft-infra` →
  `build-release.md`). `withSentryConfig` and most bundler plugins detect it, so an app without an
  explicit `release` is not automatically untagged. Check before you flag it.
- Keep local development out: leave the DSN empty there, or filter by environment.

---

## Sampling

- `tracesSampleRate` affects traces, not errors. `sampleRate` affects errors and stays at 1.0.
- Errors can still be lost. Check that `beforeSend` and `ignoreErrors` drop only named noise (one test
  event arriving does not show that), and that send failures are seen: Sentry's Stats page counts rate-limited
  and client-discarded events, and `debug: true` outside production logs failed sends.
- **Craftsman starting default: 0.1 in production.** It gives usable latency data while keeping quota
  and overhead low; tune it to your traffic. A very small app can go higher on purpose. `1.0` on a busy
  service exhausts the quota, and after that errors may be dropped too.
- Use `tracesSampler` to keep more of the flows that matter:

```ts
// v11: at sampling time `name` is only the method, so read the attributes. On v10 `name` is "GET /health".
tracesSampler: ({ attributes }) => {
  const method = attributes?.['http.request.method'];
  const path = String(attributes?.['url.path'] ?? '');
  if (method === 'GET' && path === '/health') return 0;
  if (method === 'POST' && path.startsWith('/checkout')) return 0.5;
  return 0.05;
},
```

---

## Sourcemaps

Without them a stack frame reads "line 1, column 47283". Upload during the CI build, then make sure
the maps are not public, because they contain your source.

- **Next.js:** `withSentryConfig` uploads when the auth token is present and removes the client maps
  afterwards. **Vite, esbuild, Rollup, webpack:** use the matching Sentry bundler plugin.
- **Anything else:** Sentry's CLI as a pinned dev dependency. `sourcemap inject` on the build folder
  comes first, then `sourcemap upload`. Take the exact form from Sentry's CLI docs for that version.
- **Matching uses Debug IDs** that the plugin or `inject` step writes into the files, so a different
  release name does not break it by itself. If the project uploads with a `--release` value, that value
  must equal the one in `init`.
- To check from a repo: look for the plugin or CLI step in CI, and for `.map` files in the served output.

---

## Serverless: flush before exit

A function can be frozen as soon as it returns, with events still queued. Wrappers that ship with the
SDK (`@sentry/aws-serverless`, `@sentry/nextjs` route handlers, `withSentry` on Cloudflare) flush for
you. With plain `@sentry/node`, flush yourself with a limit, so that an outage at Sentry cannot hold
the response:

```ts
// Node function using @sentry/node directly
export async function handler(event: unknown) {
  try {
    return await doWork(event);
  } catch (err) {
    Sentry.captureException(err);
    throw err;
  } finally {
    await Sentry.flush(2000);
  }
}
```

On Vercel, `waitUntil(Sentry.flush(2000))` does this without delaying the response. Cloudflare Workers
use `@sentry/cloudflare`, which on v11 needs the `nodejs_compat` flag (on by itself from compatibility
date 2026-08-04, so a missing flag is a defect only before that date):

```ts
// Cloudflare Worker: @sentry/cloudflare 11
import * as Sentry from '@sentry/cloudflare';
import { scrubEvent, scrubSpan } from './scrub'; // the sample above, with its type imports taken from this package

export default Sentry.withSentry(
  (bindings: Bindings) => ({
    dsn: bindings.SENTRY_DSN, tracesSampleRate: 0.1, dataCollection,
    environment: bindings.ENVIRONMENT, release: bindings.RELEASE, // per deploy: unset, a preview reports as production
    beforeSend: scrubEvent, beforeSendSpan: scrubSpan, // the same hooks as on Node
  }),
  { async fetch(request, bindings, ctx) { return handle(request, bindings, ctx); } },
);
```

---

## Trace ids in logs

If Sentry is the only tracer, put its trace id on each log line so one id finds both:

```ts
// @sentry/node 8.23 and later (earlier 8.x has no getTraceData, and the log call itself would throw)
function sentryTraceId() {
  return Sentry.getTraceData()['sentry-trace']?.split('-')[0];
}
logger.error({ traceId: sentryTraceId(), orderId }, 'payment.charge.failed');
```

If the app runs its own OpenTelemetry, use its id instead (`otel-integration.md`).

---

## Sentry beside your own OpenTelemetry

This applies only when the app starts its own `NodeSDK` or tracer provider.

**v11 and later.** The two stay separate. OpenTelemetry owns spans, and Sentry attaches its errors and
logs to the active OpenTelemetry span, so the ids agree:

```ts
// @sentry/node 11, next to your own NodeSDK
Sentry.init({
  dsn: config.SENTRY_DSN,
  integrations: [Sentry.openTelemetryIntegration()],
  dataCollection,
  beforeSend: scrubEvent, // errors still go through Sentry; spans are cleaned in `otel-integration.md`
  // No tracesSampleRate: with Sentry tracing on, every operation is recorded twice.
  // On @sentry/nextjs and @sentry/sveltekit also set enableOpenTelemetrySetup: false.
});
```

To see the spans in Sentry as well, export them over OTLP: `Sentry.getOtlpTracesEndpoint(dsn)` returns
the URL and headers for the exporter.

**v8 to v10 only.** Sentry ran on OpenTelemetry itself. There, set `skipOpenTelemetrySetup: true` and
register `SentryContextManager`, `SentrySampler`, `SentryPropagator` and `SentrySpanProcessor` on your
own SDK. v11 removed this route, so an upgrade has to replace it.

To verify either one, log a line and capture an error inside one request, and compare the ids.

---

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| v11 with no `dataCollection` | Set it on purpose; unset collects IPs, cookies, bodies and prompts |
| v10 or earlier with `sendDefaultPii: true` and no stated reason | Remove it |
| A server SDK on v10 or earlier with no hook that deletes request data, where a route receives credentials or personal data | Unset still sends bodies, cookies and `Authorization`: delete them, and their copies in trace data, in `beforeSend` and `beforeSendTransaction` (the sample under "What the SDK collects") |
| Scrubbing only in `beforeSendTransaction` on v11 | Move it to `beforeSendSpan`; the old hook runs only with `traceLifecycle: 'static'` |
| `setUser` with an email, name or IP | `setUser({ id })` |
| `Sentry.init` in one runtime of several, or twice in one | One per process, in every process |
| Next.js 15+ with no `onRequestError` | Export it from `instrumentation.ts` |
| `environment: NODE_ENV` | Use the deployment variable |
| `tracesSampleRate: 1.0` in production | Start at 0.1 |
| `.map` files in the public output | Upload, then delete them |
| Function returns without a flush, using plain `@sentry/node` | `await Sentry.flush(2000)` or `waitUntil` |
| `skipOpenTelemetrySetup` or `SentrySpanProcessor` on v11 | Use `openTelemetryIntegration()` |
