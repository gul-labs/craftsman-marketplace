# Error Contract

Every error that reaches a client has one stable shape: a machine-readable `code`, a human `message`,
and nothing internal. Without it the frontend branches on guesswork, a mistyped form looks like a
server crash, and an unhandled exception shows strangers your file paths and table names.

> **Scope split.** This file owns the shape of the error body, the code registry, status codes and the
> mapping from exceptions to responses. Capturing the internal detail belongs to
> **`craft-observability`** → `sentry.md` and `logging.md`. Whether a hidden record answers 403 or 404
> is decided in **`craft-security`** → `authz.md`. The client side is **`craft-frontend`** →
> `data-fetching.md`.

## Contents

- [The envelope](#the-envelope)
- [The default envelope](#the-default-envelope)
- [The code registry](#the-code-registry)
- [Status codes](#status-codes)
- [Mapping exceptions to responses](#mapping-exceptions-to-responses)
- [Where the handler is registered](#where-the-handler-is-registered)
- [The framework's own refusals](#the-frameworks-own-refusals)
- [What must not reach the client](#what-must-not-reach-the-client)
- [Quick-reject checklist](#quick-reject-checklist)

## The envelope

First find the shape the project already returns, and extend it. A second shape is worse than an
imperfect first one. These are contracts already, so check that they are consistent and safe instead of
asking for a rewrite:

- RFC 9457 `application/problem+json` (`type`, `title`, `status`, `detail`).
- FastAPI's `{"detail": …}`, with 422 for invalid input.
- tRPC and GraphQL error objects.

If the project publishes an OpenAPI document, check that its error responses are described there too.

## The default envelope

For a project with no shape, use this one. The body is always `{ error: ApiError }` on failure.

```ts
// TypeScript, any framework: define once, import everywhere
export interface ValidationIssue {
  field: string;   // "address.postalCode", "items[0].quantity"
  message: string; // "Must be a positive integer"
}
export interface ApiError {
  code: string;    // stable, from the registry below
  message: string; // written by you, safe to display
  status: number;  // mirrors the HTTP status
  details?: ValidationIssue[]; // only with VALIDATION_FAILED
}
```

## The code registry

Keep every code in one file. Codes are added, not renamed, because a rename breaks clients that handle
the old one. Add a separate code only where the client should react differently.

```ts
// TypeScript: the registry
export const ErrorCode = {
  AUTH_MISSING: "AUTH_MISSING",
  AUTH_FORBIDDEN: "AUTH_FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  VALIDATION_FAILED: "VALIDATION_FAILED",
  RATE_LIMITED: "RATE_LIMITED",
  IDEMPOTENCY_KEY_REUSED: "IDEMPOTENCY_KEY_REUSED",
  REQUEST_IN_PROGRESS: "REQUEST_IN_PROGRESS",
  PAYMENT_DECLINED: "PAYMENT_DECLINED",
  UPSTREAM_UNAVAILABLE: "UPSTREAM_UNAVAILABLE",
  INTERNAL_ERROR: "INTERNAL_ERROR", // the only catch-all; always paired with an internal log
} as const;
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];
```

## Status codes

The status class (2xx, 4xx, 5xx) drives retries, caching and alerts, so a wrong class has effects beyond
the client. These are the choices that go wrong most often:

| Situation | Status |
| --- | --- |
| Created a resource | `201`, ideally with `Location` |
| Accepted, still processing | `202` |
| Not signed in | `401` |
| Signed in, not allowed | `403`, or `404` where the API hides existence (`craft-security` → `authz.md`) |
| Invalid input, malformed JSON | `400`. Accept `422` where the framework uses it, if it is the same everywhere |
| Duplicate, already paid, version mismatch | `409` |
| Idempotency key reused with a different request | `422` |
| Rate limited | `429` with `Retry-After` |
| Unexpected failure | `500`, with the safe envelope only |
| A provider or the database is unavailable | `503`, with `Retry-After` if you can estimate it. `502` is for gateways and proxies |

`200` with `{ success: false }` or `{ error }` hides failures from monitoring and retry logic.

## Mapping exceptions to responses

Throw typed errors, and let one function turn them into responses.

```ts
// TypeScript, any framework: typed errors and the one mapper
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number; // required: a default would silently give the wrong status
  readonly details?: ValidationIssue[];
  constructor(code: ErrorCode, message: string, status: number, details?: ValidationIssue[]) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class AuthError extends AppError {
  constructor(status: 401 | 403) {
    super(
      status === 401 ? ErrorCode.AUTH_MISSING : ErrorCode.AUTH_FORBIDDEN,
      status === 401 ? "Sign in required" : "Not allowed",
      status,
    );
  }
}

export function handleError(err: unknown): { status: number; body: { error: ApiError } } {
  if (err instanceof AppError) {
    logger.warn({ code: err.code, status: err.status }, "request rejected");
    const { code, message, status, details } = err;
    return { status, body: { error: { code, message, status, ...(details && { details }) } } };
  }
  // Needs the safeErr serializer on the logger (craft-observability logging.md), or query values get logged
  logger.error({ err }, "unhandled error");
  return {
    status: 500,
    body: { error: { code: ErrorCode.INTERNAL_ERROR, message: "Something went wrong", status: 500 } },
  };
}
```

Three kinds of library error have a correct client answer. Convert each one where it happens, so the
mapper stays small:

- **Invalid input.** `parseInput` and `readJson` in `validation.md` turn a schema failure or malformed
  JSON into `400 VALIDATION_FAILED`. Without that step, every mistyped form is a 500 and an alert. A
  project that calls `Schema.parse()` directly in handlers can map the library's error class in
  `handleError` instead, but only if nothing deeper uses `.parse()` on provider responses or stored
  data: that failure is the server's fault and must stay a 500. The same reasoning rules out mapping a
  bare `SyntaxError` to 400.
- **Expected constraint failures.** The query layer catches a unique violation on a constraint it knows
  by name and throws `AppError(ErrorCode.CONFLICT, …, 409)`, so "this workspace name is taken" is not a 500.
  Unknown constraint failures go to the catch-all. Public signup is different: an existing email gets the
  same answer as a new one (`craft-security` → `authz.md`).
- **Provider failures the user can act on.** A declined card is `402 PAYMENT_DECLINED`. A timeout is
  `503 UPSTREAM_UNAVAILABLE`, because the outcome is unknown (`side-effects.md`).

**Finding the driver error.** Drizzle wraps it: `err.code` is undefined on the outer error, so walk the
`cause` chain and test `code === "23505"` and the constraint name (checked on drizzle-orm 0.45, 2026-12).
Prisma up to version 7 throws code `P2002` (its newer documentation describes another error model: read
the installed version's error reference); the shape of `meta.target` is not documented per adapter, so trigger one
violation with made-up data in development and read it before relying on it. Do not log the raw error in
production: it can hold emails or tokens. `INSERT … ON CONFLICT (columns) DO NOTHING RETURNING` avoids the
exception altogether.

## Where the handler is registered

Register the mapper once. A `try/catch` in a handler is for acting on an error before rethrowing it, not
for formatting a response.

| Framework | Where |
| --- | --- |
| Express 5 | `(err, req, res, next)` middleware after all routes. `express.json()` and multer fail before the handler runs: wrap them so that their refusals arrive as an `AppError` ([sample](#the-frameworks-own-refusals)) |
| Express 4 | The same, but it does not forward errors from `async` handlers: the request hangs or the process exits. Wrap each handler with `.catch(next)` or upgrade. A handler that catches and calls `next(err)`, or an installed patch such as `express-async-errors`, is fine |
| Fastify · Hono · NestJS | `setErrorHandler` · `app.onError` · a global `ExceptionFilter`. Fastify's and Hono's own 400 and 413 become 500 unless the handler recognises them ([sample](#the-frameworks-own-refusals)) |
| FastAPI | `@app.exception_handler(AppError)` |
| Next.js route handlers | No global hook exists. Wrap each export: `export const POST = withErrors(async (req) => …)`. `error.tsx` covers rendering only. `redirect()` and `notFound()` work by throwing, so the wrapper must let those errors through |
| Next.js Server Actions | Return expected failures as values, `{ ok: false, error }`, as the Next.js docs advise, so the form can show them (`auth.md` has the shape) |

## The framework's own refusals

Malformed JSON, a body over the limit and a bad upload are refused before your handler runs, with the
framework's own error. A mapper that knows only `AppError` answers them with 500. Keep their 4xx, but
not by passing through every error that carries a 4xx status: a provider SDK's 401 or 429 is your
failure, and stays a 500. Recognise the framework's errors where they are raised (all tested: Express
5.3, multer 2.5, Fastify 5.12 and 4.29, Hono 5 and 4).

```ts
// Express 5: wrap the parser. Everything it passes on with a 4xx is a refused body, a corrupt gzip one included.
const json = express.json();
app.use((req, res, next) => json(req, res, (err?: any) =>
  next(err?.status >= 400 && err.status < 500
    ? new AppError(ErrorCode.VALIDATION_FAILED, "Request body refused", err.status) : err)));

// multer 2: a cut-off or malformed form arrives as a plain Error, so it is recognised by busboy's message.
// A fileFilter's AppError and a storage failure go through unchanged.
const BAD_MULTIPART = /^(Multipart: Boundary not found|Malformed (content type|part header|urlencoded form)|Unexpected end of (form|file)|Unsupported content type|Missing Content-Type|Request (aborted|closed))/;
const single = upload.single("file");
app.post("/upload", (req, res, next) => single(req, res, (err?: any) => {
  if (err instanceof multer.MulterError)
    return next(new AppError(ErrorCode.VALIDATION_FAILED, "Upload refused", err.code === "LIMIT_FILE_SIZE" ? 413 : 400));
  next(err && !(err instanceof AppError) && BAD_MULTIPART.test(err.message)
    ? new AppError(ErrorCode.VALIDATION_FAILED, "Malformed upload", 400) : err);
}), handler);
```

```ts
// Fastify and Hono: a framework's refusal keeps its status and takes the registry's code for that status.
const REFUSAL: Record<number, [ErrorCode, string]> = {
  401: [ErrorCode.AUTH_MISSING, "Sign in to continue"],
  403: [ErrorCode.AUTH_FORBIDDEN, "Not allowed"],
  404: [ErrorCode.NOT_FOUND, "Not found"],
  429: [ErrorCode.RATE_LIMITED, "Too many requests"],
};
function refusal(status: number): AppError {
  const [code, message] = REFUSAL[status] ?? [ErrorCode.VALIDATION_FAILED, "Request refused"];
  return new AppError(code, message, status);
}

// Fastify 5 (the recogniser also holds on 4.29). A route schema reports its first failing field only, so
// `details` has one entry. Ajv's `allErrors` reports them all, but it also keeps validating a hostile body
// past the first failure: leave it off on routes the public can reach, and validate in the handler
// (validation.md) where the form needs every field at once.
app.setErrorHandler((err, _req, reply) => {
  let e: unknown = err;
  const { code, statusCode = 0, validation } = err as {
    code?: unknown; statusCode?: number;
    validation?: { instancePath: string; message?: string; params?: { missingProperty?: string } }[];
  };
  const framework = (typeof code === "string" && code.startsWith("FST_")) || // FST_ERR_…, and plugin codes such as FST_REQ_… and FST_JWT_…
    (err instanceof SyntaxError && statusCode === 400); // Fastify 4's JSON parser sets no code
  if (code === "FST_ERR_VALIDATION" && validation) // a route schema refused the input
    e = new AppError(ErrorCode.VALIDATION_FAILED, "Request validation failed", 400, validation.map((v) => ({
      field: [v.instancePath.slice(1).replace(/\/(\d+)(?=\/|$)/g, "[$1]").replace(/\//g, "."), v.params?.missingProperty].filter(Boolean).join("."),
      message: v.message ?? "Invalid value",
    })));
  else if (framework && statusCode >= 400 && statusCode < 500) e = refusal(statusCode);
  const r = handleError(e);
  return reply.status(r.status).send(r.body);
});
// @fastify/rate-limit's 429 carries no code: give it one of yours, or the mapper answers 500.
// errorResponseBuilder: (_req, ctx) => new AppError(ErrorCode.RATE_LIMITED, "Too many requests", ctx.statusCode)

// Hono. Read JSON with readJson(c.req.raw) (validation.md) or validator("json"): a bare c.req.json() throws a
// SyntaxError with no status on malformed JSON, which nothing here can tell from a bug.
app.onError((err, c) => {
  let e: unknown = err;
  if (err instanceof HTTPException && err.status < 500) {
    e = refusal(err.status);
    for (const name of ["www-authenticate", "retry-after"]) { // keep the challenge and the wait the middleware set
      const value = err.res?.headers.get(name);
      if (value) c.header(name, value);
    }
  }
  const r = handleError(e);
  return c.json(r.body, r.status as ContentfulStatusCode);
});
```

## What must not reach the client

- Stack traces, SQL, ORM or driver messages. A constraint message names your tables.
- A provider's error body or `error.message` handed on unchanged.
- Internal ids of records the caller cannot see. A request id that maps to a log line is fine and helps
  support.

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| `res.json({ error: err.message })` or a raw exception in a response | Map through the one handler; log it with the `safeErr` serializer |
| Invalid form or malformed JSON answers 500 | `parseInput` / `readJson` (`validation.md`) |
| Async handler on Express 4 whose rejection nothing catches or forwards | `.catch(next)`, or Express 5 |
| `{ success: false }` or `{ error }` with a 200 | The matching 4xx or 5xx |
| Two error shapes in one API | One mapper; migrate the smaller group |
| `400` for a duplicate or state conflict | `409` with a specific code |
| Known unique violation answers 500 | Catch it in the query layer, throw `CONFLICT`. Not on public signup: answer an existing email exactly like a new one |
| Inline code strings such as `"error"` or `"failed"` | A constant from the registry |
| Schema failure answered without `details` | Include every failing field the validator reports (malformed JSON or a refused file has none) |
