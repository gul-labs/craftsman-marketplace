# Validation

Everything a client sends is untrusted until a schema has parsed it. Parse once at the edge, reject with
field-level detail, and let only typed values go further. Anything checked later is how malformed data
reaches the database and how a typo becomes a 500.

> **Scope split.** This file owns where the parse happens, coercion, unknown fields and body limits
> (what an upload may be, its size cap included, is `craft-security`'s finding in an audit). The response body is in `error-contract.md`. Injection, output encoding and mass assignment as
> attacks are **`craft-security`** → `input-output.md`. Client-side form feedback is
> **`craft-frontend`** → `forms.md`; it is a convenience, not a control.

## Contents

- [Parse at the edge](#parse-at-the-edge)
- [The parse helpers](#the-parse-helpers)
- [What to parse](#what-to-parse)
- [Coercion and unknown fields](#coercion-and-unknown-fields)
- [Schemas and types](#schemas-and-types)
- [Body size](#body-size)
- [File uploads](#file-uploads)
- [Quick-reject checklist](#quick-reject-checklist)

## Parse at the edge

A cast (`body as CreateOrder`) proves nothing. A hand-written check that refuses bad values with a 4xx
counts as parsing: report only a value it lets through that causes a wrong write or a 500.
Use the schema library the project has. Without one, use
Zod in TypeScript; FastAPI has Pydantic, which does this when the handler declares a model.

Return every failing field in one response, and write messages a user can act on ("Name is required").
A Zod `.refine` on the whole object (passwords match) is skipped while a field is missing or has the wrong
type, so its message can arrive in a second response; Zod 4's `when` option controls when it runs.

## The parse helpers

```ts
// Zod 4: the two functions every handler and Server Action uses
import { z } from "zod";
import { AppError, ErrorCode } from "./errors"; // error-contract.md

export function parseInput<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const details = result.error.issues.map((issue) => ({
    field: issue.path.reduce<string>(
      (path, key) => (typeof key === "number" ? `${path}[${key}]` : path ? `${path}.${String(key)}` : String(key)), ""),
    message: issue.message,
  }));
  throw new AppError(ErrorCode.VALIDATION_FAILED, "Request validation failed", 400, details);
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError(ErrorCode.VALIDATION_FAILED, "Body is not valid JSON", 400);
  }
}
// const input = parseInput(CreateOrder, await readJson(request));
```

## What to parse

| Input | Check |
| --- | --- |
| JSON or form body | Shape, required fields, lengths, enums, number ranges |
| Path and query parameters | Format, allowed values, page-size maximum |
| Server Action arguments | The same as a body: anyone can call the action with any value |
| Headers the code relies on | Format. `Authorization` belongs to `auth.md` |
| Webhook payloads | Signature first (`auth.md`), then shape |
| Edge function, `rpc()`, Convex and callable-function arguments | The same as a body |

Give every string a maximum length, every array a maximum count, and every number a range. Look up
prices, plans, discounts and roles on the server from an id. A schema can confirm that `amount: 1` is a
valid number, not that it is the right price (**`craft-security`** → `authz.md`).

## Coercion and unknown fields

- **Coerce per field, on purpose.** `z.coerce.number()` turns `""` and `null` into `0`. For a query
  parameter that must be present, use `z.string().regex(/^\d+$/).pipe(z.coerce.number())`.
- **Guard hand-written coercion.** `Number("abc")` is `NaN`, and `typeof NaN` is `"number"`.
- **Do not let unknown fields through.** Stripping and rejecting are both safe. Handing the raw body to
  an ORM is not: a client adds `role: "admin"` and it is saved. Zod and Valibot objects strip by default,
  Joi rejects by default, Yup needs `noUnknown()` or `stripUnknown`, Pydantic ignores extras by default.

```ts
// Zod 4: z.strictObject and z.uuid replace the older .strict() and z.string().uuid(), which still work
const ListQuery = z.strictObject({ // rejects unknown keys
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
const CreateOrder = z.object({ // strips unknown keys
  productId: z.uuid(),
  quantity: z.number().int().min(1).max(99),
  notes: z.string().trim().max(1000).optional(),
});
type CreateOrderInput = z.infer<typeof CreateOrder>;
```

`z.uuid()` checks the version and variant bits. Use `z.guid()` if stored ids are not RFC-conformant.

## Schemas and types

Derive the type from the schema (`z.infer`), because a hand-written twin drifts. Keep schemas out of the
handler body so tests and API docs can import them, and share one definition for a shape used twice.
Follow the project's existing file convention.

## Body size

An unlimited body lets one request exhaust the server's memory. A limit enforced by the platform counts:
name it in the plan and move on. Flag a self-hosted server with no limit, or a limit raised far above
what the route needs: 🟡, `missing-upload-limit`, for JSON bodies too. Values verified 2026-12; check the vendor's page.

| Stack | Limit |
| --- | --- |
| Express | `express.json()` defaults to 100 kB. Flag a large override |
| Fastify | 1 MiB by default (`bodyLimit`) |
| Hono | None by default: `bodyLimit({ maxSize })` |
| FastAPI | Unlimited by default. Current versions take `FastAPI(max_body_size=…)`; otherwise set it at the proxy |
| Next.js Server Actions | 1 MB by default (`experimental.serverActions.bodySizeLimit`) |
| Next.js route handlers | No Next.js setting refuses a large body. Where `proxy.ts` matches the path, the body is cut at 10 MB (`experimental.proxyClientMaxBodySize`) and the handler answers 200 on the cut body (tested on Next 16.5): do not send a larger upload or import through a matched route. A route outside the matcher receives the whole body, but loses every check the proxy made, so sign-in and CSRF checks must then be in the handler (`auth.md`). On Vercel the platform refuses more than 4.5 MB (up to 20 MiB is an opt-in beta). Self-hosted: set the limit at the reverse proxy |
| Next.js Pages Router API routes | `export const config = { api: { bodyParser: { sizeLimit: "1mb" } } }`. This export does nothing in the App Router |

## File uploads

Decide first which path the bytes take.

**Direct from browser to storage** (Supabase Storage, S3 presigned URLs, Vercel Blob) is a good default,
and the server never sees the bytes. Check:

- the bucket has a size limit and a type list (Supabase: `fileSizeLimit`, `allowedMimeTypes`). If the
  bucket was made in a dashboard, record this as `unverified-from-repo`;
- the server, or a storage policy, fixes the object path to the signed-in user's folder;
- signed upload links are short-lived;
- private files are not in a public bucket, and user files are served from another origin or as downloads;
- a file that is processed or shown to other users has its real type checked in a job after upload,
  because the declared type comes from the client.

**Through the server:**

1. Set the size limit in the multipart parser, so an oversized file is refused before it is buffered.
2. Detect the type from the content, not from `Content-Type`. `file-type` reads binary signatures and
   returns `undefined` for CSV and bare SVG, and `application/xml` for an SVG that starts with an XML
   declaration: accept only the types you list.
3. Store under a key the server generates. Keep the client's filename only as a display label, with a
   length limit.

```ts
// Express 5 + multer 2 + file-type 22
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { // fields and parts are unlimited by default, and memory storage buffers them all
    fileSize: 5 * 1024 * 1024, files: 1, fields: 10, fieldSize: 10 * 1024,
    parts: 12, // one above files + fields: multer before 2.4 refuses on reaching this number, later ones above it
  },
});
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function checkedType(buffer: Uint8Array): Promise<string> {
  const detected = await fileTypeFromBuffer(buffer);
  if (!detected || !ALLOWED.has(detected.mime))
    throw new AppError(ErrorCode.VALIDATION_FAILED, "Unsupported file type", 400);
  return detected.mime;
}
```

Attacks carried inside files (scripts in SVG, server-side fetches from XML) are in **`craft-security`**
→ `input-output.md`.

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| `body as SomeType`, or `req.body` used directly | `parseInput(Schema, …)` |
| Raw body spread into an ORM call | Use the parsed value |
| Path, query or Server Action arguments used unparsed | Parse them like a body |
| Price, plan or role taken from the request | Look it up on the server |
| Strings, arrays or page size with no maximum | Add one |
| `bodyParser` config exported from an `app/` route | Remove it; use the limits above |
| Uploaded file's type taken from the client | Check the content before the file is processed or shown to others. Bucket type rules are enough only when neither happens |
| Client filename used as the storage key | Server-generated key |
| A second schema library added beside the first | Use the existing one |
