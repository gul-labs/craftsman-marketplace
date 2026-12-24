# Structured Logging

A log line is only useful if it can be found and filtered during an incident. The discipline: **one JSON
object per event, a stable trace or request id on every line, honest levels, and ids in place of
personal data.**

> **Scope split.** This file owns the shape of log lines, ids, redaction, retention, error and request
> events, and sampling. Error capture is `sentry.md`. OpenTelemetry ids are `otel-integration.md`.
> Metrics derived from logs are `serverless-vs-server.md`. Secrets in general are `craft-security` →
> `secrets.md`. The error shape returned to callers is `craft-backend` → `error-contract.md`.

Samples are for Pino on Node. Equivalents: Winston on Node, `structlog` on Python, `log/slog` on Go.

**If there is no logger,** that is one finding. The other log items are covered by it, except personal
data in any printed line, which stays `pii-in-logs` (a raw database error included). A secret in a
printed line is `craft-security`'s `secret-in-logs`, or this skill's when that one is not in the run.

## Contents

- [One logger](#one-logger)
- [The shape of a line](#the-shape-of-a-line)
- [Trace and request ids](#trace-and-request-ids)
- [Levels](#levels)
- [Redaction](#redaction)
- [Retention and personal data](#retention-and-personal-data)
- [Swallowed errors](#swallowed-errors)
- [Structured error logging](#structured-error-logging)
- [Request events](#request-events)
- [Sample: pino-http mapping](#sample-pino-http-mapping)
- [Log vs metric vs trace](#log-vs-metric-vs-trace)
- [Sampling](#sampling)
- [Quick-reject checklist](#quick-reject-checklist)

---

## One logger

Search for `pino`, `winston`, `bunyan`, `structlog`, a cloud logger, or a wrapper that serializes JSON,
and extend what is there. One instance, configured from the validated env module, imported everywhere.
The level comes from config (`LOG_LEVEL`, default `info`).

**Where `console.log` is right and wrong:**

| Place | Rule |
| --- | --- |
| Node server or Node function | Flag it: no level, no id, free text. Use the logger, which writes to stdout |
| Cloudflare Workers and edge runtimes | `console.log` of an object is the correct transport. Flag only unstructured text |
| Browser code | Not a server log. Errors go to the error tracker |
| Scripts and CLIs | Fine for progress messages. The redaction rules below still apply, because CI and hosts keep the output |

---

## The shape of a line

```jsonc
{
  "level": "info",
  "time": "2026-12-23T14:32:01.123Z",
  "service": "billing-api",
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736", // or trace_id: pick one spelling
  "msg": "invoice.created",                      // an event name, not a sentence
  "invoiceId": "inv_xyz",
  "durationMs": 42                               // a number, not "42ms"
}
```

- **The message is an event name**, so it can be counted. The details go in fields.
- **List the fields you log.** `{ userId: user.id }`, not `{ user }`. Spreading an object is the
  quickest way to log a secret someone adds to it next month.

---

## Trace and request ids

A line without an id cannot be put back into the story of its request. Use the first that applies:

1. **OpenTelemetry is present:** its Pino or Winston instrumentation adds `trace_id` and `span_id`
   (`otel-integration.md`). Do not add a second id under the same name.
2. **Sentry is the tracer:** attach its trace id (`sentry.md § Trace ids in logs`).
3. **Neither:** generate a `requestId` at the edge of the app, keep it in `AsyncLocalStorage` or the
   framework's request logger, return it as `X-Request-Id`, and send it on outgoing calls. Accept an
   incoming id only from your own proxy, and check its length and characters.

---

## Levels

| Level | Meaning |
| --- | --- |
| `debug` | Detail for development. Off in production |
| `info` | A normal event: request finished, job done |
| `warn` | Unexpected but handled: a fallback worked, a retry is coming, a card was declined |
| `error` | The operation failed and did not recover. Worth alerting on when frequent |
| `fatal` | The process is about to exit |

The level follows the outcome, not the fact that something was thrown.

---

## Redaction

Everyone with log access, and the log vendor, can read every field (in an audit, a credential, session
cookie or token in a log line is `craft-security`'s `secret-in-logs`: owner table). Keep these out: credentials and
tokens (hashed passwords too), session cookies, card and identity numbers, whole request or response
bodies, AI prompts and outputs, and email addresses where an id would do.

An error object from an ORM or database driver can carry the query's bound values (emails, tokens) in its
message and fields. Logging or reporting the raw error is `pii-in-logs` or `sensitive-data-to-third-party`,
like any other field: keep the name, code and ids. An HTTP client's error can carry the request's headers and
body in the same way (Axios: `err.config`). Search for these errors in log and capture calls, and
for a `to:` key where it holds a recipient's address or number. Judge by what the error text can carry. Where the
driver and statement make that plain (a parameterised insert whose unique violation prints only the
duplicated key), use it. A failed constraint can quote the whole row in its detail, unchanged columns
included, so judge an update by the row it touches, not by the values it sends. Otherwise assume it can carry every value the statement handles: dynamic SQL and
`COPY` put row values in the error context, and an ORM error that prints the statement's parameters carries
them all. A raw database error in a log or
capture call is 🟡 where the values it can carry are contact details (a name, an email, a phone number) or
a token that opens no account (a newsletter confirm or unsubscribe link; a sign-up confirmation that
signs the user in is a credential). Where they include payment, health, message or children's data, it is
🔴 like the same value in any other log line. Where they include a password, a session or reset token or
an API key, that is a credential: in a log line 🔴 `secret-in-logs`, written by `craft-security` in an audit that
includes it (name it under "Seen outside this domain") and here otherwise; in a capture call it stays this
skill's 🔴 `sensitive-data-to-third-party`. One log line that can carry both a credential and personal data is one
finding, the credential's owner's, with the personal data named in it: not a second `pii-in-logs` here.

Choosing fields is the first defense. The logger's redaction is the backstop:

```ts
// logger.ts: pino 10
export const logger = pino({
  level: config.LOG_LEVEL,
  base: { service: config.SERVICE_NAME },
  serializers: { err: safeErr }, // named fields only: see "Structured error logging"
  redact: {
    paths: [
      'req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]',
      'password', '*.password', 'token', '*.token', 'secret', '*.secret',
    ],
    censor: '[Redacted]',
  },
});
```

Two traps:

- **A child logger's `redact` replaces the parent's list; it does not add to it.** `pino-http` makes a
  child, so a `redact` option there switches off the whole base list. Tested on `pino-http` 11: session
  cookies and passwords then appear in clear text. Keep one list, on the base logger.
- **Paths match an exact depth.** `*.password` covers `user.password`, but not a top-level `password` or
  `a.b.password`.
- **The base logger has no `req` or `res` serializer.** `logger.info({ req })` outside `pino-http` writes
  the raw objects, and their `rawHeaders` and `_header` hold the authorization and cookie headers where no
  path above reaches (tested on pino 10.4). Log the fields you need, never the request or response object.

**Log injection.** A JSON logger escapes newlines, so untrusted text in a field cannot forge a line.
Text joined by hand into a line can. Give untrusted values as fields.

---

## Retention and personal data

- **Set a retention period on purpose.** Craftsman starting default: 30 days for request logs, long
  enough to investigate a complaint and short enough to limit what a leak exposes. Tune it to your
  support cycle and to what the log plan offers. Some hosts keep far less: Cloudflare Workers Logs keeps
  at most 7 days (verified 2026-12).
- **IP addresses and user ids are a choice, not a default.** Drop or shorten client IPs unless abuse
  control uses them. Log an internal user id, not an email address.
- **Know who receives telemetry.** List each vendor (logs, errors, replay, analytics) and its region, so
  that account deletion can reach them (`craft-security` → `data-rights.md`).
- Retention usually lives in a dashboard. With nothing in the repo, it goes in the one
  `unconfirmed-dashboard-settings` finding (craft-audit `workspace.md`); name the screen.

What the law requires here is for `craft-compliance`.

---

## Swallowed errors

The most common blind spot in quickly built apps is a failure that no code looks at. The user sees a
success message, and neither the log nor the tracker has a trace of it. Look for:

- `catch {}`, a `catch` that only calls `console.log`, and `.catch(() => {})`
- **Clients that return the error.** Supabase and Resend resolve with `{ data, error }`; an unread
  `error` is a swallowed failure. `fetch` resolves on 4xx and 5xx, so code must check `res.ok`.
- Promises started without `await`, and webhook handlers that answer 200 before or despite a failure
- A `catch` or an `if (error)` that only returns an error response: the caller is told and nothing
  records it

```ts
// Supabase client: before, a failed insert looked like success
const { error } = await supabase.from('orders').insert(order);
if (error) {
  logger.error({ code: error.code, orderId: order.id }, 'order.insert.failed'); // raw error can hold values
  Sentry.captureException(new Error('order.insert.failed'), { extra: { code: error.code, orderId: order.id } });
  throw new OrderNotSavedError();
}
```

Correct code does one of three things: recovers and records a `warn`, reports and tells the caller, or
rethrows. An empty `catch` with a comment that explains why the failure does not matter is fine. Rate a
swallowed error by what is lost: a payment, a saved record or a deletion the user was told had happened
is 🔴, a cosmetic feature is 🟢; write one finding per severity level. When that makes two findings,
each takes a `resource` the other does not use (its file or route; its function where both sit in
one file), so their fingerprints differ; where no narrower `resource` tells them apart, write one finding at
the higher level that lists both. This finding is the missing error
report; a false success message belongs to the domain whose code shows it. In an audit, an unchecked
database write or outside call is `craft-backend`'s finding in server code and `craft-frontend`'s in the
browser (owner table, findings format): write `swallowed-error` for it only where the caller is told the
truth and the failure just never reaches error tracking. The user already knows, so rate that one by what
the team cannot see: 🔴 where a flow that moves money or customer data fails and neither a log line nor the
tracker records it, 🟡 where only a log line records it or for any other action users rely on, 🟢 for a
cosmetic one. A request refused on purpose (a bad signature, invalid input, a declined card) is not a
swallowed error.

---

## Structured error logging

```ts
// Node with pino: log once, where the context is
try {
  await chargeCard(invoice);
} catch (err) {
  const fields = { err, invoiceId, userId, attempt, durationMs: Date.now() - startedAt };
  if (isExpectedOutcome(err)) logger.warn(fields, 'payment.declined');
  else if (willRetry) logger.warn(fields, 'payment.charge.retrying');
  else logger.error(fields, 'payment.charge.failed');
  throw err;
}

// The logger's `err` serializer. mayQuoteInput is yours: test the class name of the error and of every `cause`
// under it, as `chainNames` and `DB_ERROR` do in sentry.md, "Sample: scrubEvent". Add to that list each provider
// whose messages repeat what was sent (an SMTP rejection names the recipient).
export function safeErr(err: unknown) {
  if (!(err instanceof Error)) return { type: typeof err };
  const fields = { type: err.constructor.name, code: (err as { code?: unknown }).code };
  // maskUrls: "Sample: pino-http mapping". "Failed to fetch https://..." repeats the URL, token included.
  return mayQuoteInput(err) ? fields : { ...fields, message: maskUrls(err.message), stack: maskUrls(err.stack) };
}
```

Pino's own `err` serializer also copies every other field of the error. An HTTP client's error can hold the
request there: Axios keeps the headers and body in `err.config`, too deep for the `redact` paths above. So
give the logger the error object and an event name, `logger.error({ err }, 'order.failed')`, and let the
serializer write named fields only. `logger.error(err.message)` loses type, code and stack, and with no
event name Pino copies the raw `err.message` into `msg` (tested on pino 10.4). For an ORM or driver error, or an error that wraps one (copying its
message or holding it as `cause`), the message can hold bound values too: log its name, code and ids.

- **`isExpectedOutcome` matches a named list of codes** (`card_declined`, your validation error class).
  "Any 4xx from the provider" is wrong: a `401` is your expired key, a `429` is your rate limit, and a
  `400` is often your bug. Those must reach the error tracker. If nothing in the code can tell the two
  apart, that is the finding.
- **Log an error once.** Either the catch site or the global handler owns it.
- **Stacks and messages.** Where Sentry holds the stack, the log line does not need it in production.
  Some provider and database messages include the submitted values: list those classes in `mayQuoteInput`.
- Never send `err.stack` to the client (`craft-backend` → `error-contract.md`).

---

## Request events

One line per finished request: method, path without the query string or any token in it, status, duration,
id, and user id if signed in. **The host may already do this.** Vercel, Cloudflare, Fly and most load
balancers log each request; accept that and do not ask for a duplicate. An app-level line is worth adding
when you need the user or tenant on it.

`pino-http` writes one line, but by default with every header and the raw URL, so reset tokens in a query
string are stored. A path can carry one too (`/reset-password/<token>`): log the route template, or mask
that segment as here. Map it:

## Sample: pino-http mapping

```ts
// safe-path.ts. Removed from every URL and path, relative ones (`invite/<token>`) included: the token after
// a route in TOKEN_PATH, the whole query and fragment, `user:password@` with its host, and long random segments.
// What cannot be read safely (an encoded slash, letter, digit or `@`) is dropped to the end of the path, not parsed.
// Not removed: a short token on a route that is not listed, a password with a raw `/` in it, an email address
// written raw in a path (`/users/ana@example.com`), a secret in text that is not a URL. In text, a word counts as a URL when it has one of these: a slash; `?`, `#` or `;` and later an `=`;
// `?` directly before a letter, digit, `_`, `-` or `%`; `#` directly before 8 or more of those, a digit among them
// (`button#save` and `#12` are kept); an encoded `/`, `?` or `#`.
// The dependable control is not to log or record a route that carries a secret.
// TOKEN_PATH is your app's own list: name every route, webhook paths included, whose path carries a secret.
const TOKEN_PATH = /((?:^|[^\w-])(?:reset-password|verify-email|invite)\/)[^/]+/gi;
// Backstop only. A JWT, or 40 letters and digits in a row (hex in either case): at the start of a segment or
// after `_`, `-` or `.` in it (`key_<token>`, `file-<hash>.png`). 40 characters that mix cases, digits, `-` and
// `_`: at the start of a segment or after a `.`; after anything else in the segment (`Report%20<token>`) it is kept.
// Shorter tokens and UUIDs are kept, because they look like ordinary ids.
// So is a long value right after `=` (`url=<token>/edit` in text): it is more often a click id.
// Two branches, so that the look-aheads run once per segment: run at every `-` they are slow on a long hostile path.
const LONG_RANDOM = /(^|[/('<[.])(?=[\w-]*[a-z])(?=[\w-]*[A-Z])(?=[\w-]*\d)[\w-]{40,}[^/]*|(^|[/('<[_.-])(?:[\da-zA-Z]{40,}|eyJ[\w-]{17,})[^/]*/g;
// `//user:password@`, also when a proxy has merged the two slashes.
const CREDENTIALS = /\/(?:\/|[^/:]*:)[^/]+(?:@|%(?:25)*40)[^]*/i; // [^]* and not .* with the s flag: Next's generated ES2017 target refuses that flag
// Percent-encoded once or more. `%5Bslug%5D` and `%40modal` in a Next.js file name are kept.
const ENCODED = /(^|\/)(?:[^/]*%(?:25)*(?:2F|5C|3\d|[46][1-9A-F]|[57][\dA])|[^/]+%(?:25)*40)[^]*/i;
// Sentry describes a clicked element as `button[aria-label="Remove Ana"]`: keep the name, drop the text.
const LABEL = /\[(aria-label|title|alt)="[\s\S]*?"\](?=\[|\]| > |$)/g;
// "Failed to fetch https://...". A word ends at a space or double quote: `'`, `)` and `]` are legal inside a URL.
const WORD = /[^\s"]+/g;
const IS_URL = /\/|%(?:25)*(?:2F|3F|23)|[?#;][^?#;=]*=|\?[\w%-]|#(?=[\w%-]*\d)[\w%-]{8}/i;
// Credentials first, while the URL is whole: a password can hold any of the characters split on.
export const safePath = (url = '') => url.replace(CREDENTIALS, '/[Redacted]').split(/[?#;]|%(?:25)*(?:3F|23)/i)[0]
  .replace(ENCODED, '$1[Redacted]').replace(TOKEN_PATH, '$1[Redacted]').replace(LONG_RANDOM, '$1$2[Redacted]');
// The same for every URL or path inside an event or a span ("GET /invite/<token>" included).
export function maskUrls<T>(value: T): T {
  if (typeof value === 'string') {
    if (/^([A-Z]+ )?(https?:\/)?\//.test(value)) return safePath(value) as T;
    return value.replace(LABEL, '[$1]').replace(WORD, (word) => (IS_URL.test(word) ? safePath(word) : word)) as T;
  }
  if (Array.isArray(value)) return value.map((v) => maskUrls(v)) as T;
  if (Object.prototype.toString.call(value) !== '[object Object]') return value;
  return Object.fromEntries(Object.entries(value as object).map(([k, v]) => [maskUrls(k), maskUrls(v)])) as T;
}

// pino-http 11, using the base logger from "Redaction"
app.use(pinoHttp({
  logger, // no redact option here: it would replace the base list
  wrapSerializers: false, // otherwise pino-http puts Pino's own `err` serializer back over safeErr
  genReqId: (_req, res) => { // the default is a counter that restarts with each process
    const id = randomUUID(); // from node:crypto
    res.setHeader('X-Request-Id', id);
    return id;
  },
  customSuccessMessage: () => 'http.request.completed',
  customErrorMessage: () => 'http.request.failed',
  customAttributeKeys: { responseTime: 'durationMs' },
  serializers: {
    req: (req) => ({ id: req.id, method: req.method, path: safePath(req.originalUrl ?? req.url) }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
  customProps: (req) => ({ userId: (req as AuthedRequest).user?.id }), // AuthedRequest: your request type with `user`
  // Drop only successful health checks. autoLogging.ignore runs before the status is known.
  customLogLevel: (req, res, err) => {
    if (err || res.err || res.statusCode >= 500) return 'error';
    const path = ((req as { originalUrl?: string }).originalUrl ?? req.url)?.split('?')[0]; // req.url loses a router's mount path
    return req.method === 'GET' && path === '/health' && res.statusCode >= 200 && res.statusCode < 300 ? 'silent' : 'info';
  },
}));

// The last handler (Express), after the ones that answer expected errors: validation, a refused upload, a
// declined card (`craft-backend` → `error-contract.md`). Without it Express prints err.stack to stderr, past
// the logger and its redaction, and the request line says only "failed with status code 500".
app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
  // A body parser's own refusals (malformed JSON 400, too large 413, an unsupported charset 415) stay what they
  // are: body-parser names them in `type`. A corrupt compressed body has a 400 and no `type`: wrap the parser
  // as `craft-backend` → `error-contract.md` shows, and that one keeps its 400 too. Any other error with a
  // status, a provider's 401 or 429 included, is your failure: it gets the 500 and the report.
  const parserRefusal = /^(entity|parameters|charset|encoding|request|querystring)\./.test(err.type ?? '');
  const clientError = !res.headersSent && parserRefusal && !!err.status && err.status >= 400 && err.status < 500;
  const status = clientError ? err.status! : 500;
  if (status === 500) res.err = err; // pino-http puts it through safeErr on the request line: its one log line
  if (res.headersSent) return void res.destroy(); // a response already begun cannot change its status
  res.status(status).json({ error: status === 500 ? 'internal_error' : 'bad_request' });
});
```

Nested `req` and `res` objects are fine. What matters is that status, duration, path and an id can be
queried. For jobs, log a start and an end with the job id and duration, not a line per row.

---

## Log vs metric vs trace

| Signal | Answers |
| --- | --- |
| Log | What happened in this request or job? |
| Metric | How many, how often, how slow, over time? |
| Trace | Where did the time go, across services? |

User ids, request ids and paths (through `safePath`, never the raw URL) belong in logs and spans. As metric
labels they create a series per value and take the metrics store down. Counting by log query is fine for a
small app; add a real counter when the query gets slow, costly or feeds an alert.

---

## Sampling

Most small apps should not sample. When log cost becomes a real line on the bill, drop successful health
checks and polling first, then sample `info` on the busiest routes. Keep every non-2xx response from those
routes and every `warn`, `error` and `fatal`, and write the rate in the logger config so the next reader knows
lines are missing.

---

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Empty `catch`, or a returned `error` nobody reads | Handle, report or rethrow |
| `redact` on `pino-http` or any child logger | Move it to the base logger |
| Whole `user`, `req.body` or headers in a log call | Name the fields |
| Raw URL with its query, or a path that carries a token, in a log line | Path only, with the token masked |
| Email address or prompt text in a log line or script output | An id |
| `console.log` text in server code | The logger |
| No id on log lines | One of the three ways above |
| `error` for a declined card or a retry that will run again | `warn` |
| `logger.error(err.message)` | Give it the error object and an event name (for an ORM or driver error, or an error that wraps one: name, code and ids only) |
| HTTP client error logged with all its fields (`err.config` holds headers and body) | A serializer that writes named fields |
| Raw ORM or driver error in a log or capture call, or a `to:` key holding a recipient's address or number | Name, code and ids |
| Same error logged at the catch site and globally | One owner |
| Log line built by joining strings | Fields |
