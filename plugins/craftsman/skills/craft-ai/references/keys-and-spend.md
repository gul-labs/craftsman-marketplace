# Keys and spend

A provider key spends money, and the cost of a call grows with history length, retries and output
length, none of which you control unless you bound them. Secret storage and rotation are in
`craft-security` → `secrets.md`.

## Contents

- [Keys stay on the server](#keys-stay-on-the-server)
- [Bounds on every model-calling route](#bounds-on-every-model-calling-route)
- [Output-token caps](#output-token-caps)
- [Agent loops and retries](#agent-loops-and-retries)
- [Streaming and disconnects](#streaming-and-disconnects)
- [Provider spend limits](#provider-spend-limits)
- [Model tiering](#model-tiering)

---

## Keys stay on the server

A key the browser or device can read is a full account compromise. Look for:

- a key behind a client-exposed env prefix (`NEXT_PUBLIC_`, `VITE_`, `EXPO_PUBLIC_`, `REACT_APP_`) that
  client code reads or the built client files contain;
- `dangerouslyAllowBrowser: true` on an SDK client, or an SDK import in client code;
- a key compiled into a mobile app, which is extractable;
- a key written into a prompt or a log line (the log line is `craft-security`'s `secret-in-logs` when that
  skill is in the run).

Where a build exists, search its output for `sk-` followed by 20 or more key characters, `sk-ant-`
and `AIza`. An `AIza` key may be a public Maps or Firebase key: check which APIs it is allowed to
call before calling it a leak. Without a build, trace the imports and mark the finding `inferred`.
Report the file and variable name, never the value.

**Fix:** the client calls your server, and your server calls the provider. A short-lived client
token that your server mints for one signed-in user (realtime voice APIs offer this) is not a leak;
check that the minting route is authenticated and limited. A key that was ever exposed gets rotated,
even if the exposure was brief.

## Bounds on every model-calling route

| Bound | What to check |
| --- | --- |
| Rate limit | Per user, and per IP for signed-out use, tuned to model prices. The middleware mechanism is `craft-backend`'s; this skill emits the gap on a model route, once. |
| Usage budget | A daily token or cost budget per user or tenant, checked on the server before the call and recorded from the usage the provider returns, much smaller for free and signed-out use. Parallel calls can all see the same remainder, so reserve the call's maximum cost in one atomic update before sending, then correct it from the usage. A small overrun behind a working rate limit and output cap is not a finding. |
| Input size | Caps on message length, history length, files and retrieved chunks, enforced on the server. |
| Request control | The server chooses model, system prompt, tools and output cap. A route that takes these from the client lets anyone pick the dearest option. |
| Timeout | See `references/reliability-evals.md`. |

Without a per-user budget, one account can use up the provider's monthly limit and switch the
feature off for everyone.

A background job or queue worker that calls a model needs the same budget, input and output caps. In
place of the request limit, cap the items per run and the calls in flight, and check what can add to
the queue.

## Output-token caps

Set one on every call, sized to what the feature produces. The parameter depends on the API
(verified 2026-12, check the installed SDK):

| API | Parameter |
| --- | --- |
| Anthropic Messages | `max_tokens` (required, so look for an oversized value) |
| OpenAI Responses | `max_output_tokens` |
| OpenAI Chat Completions | `max_completion_tokens` (`max_tokens` is deprecated and reasoning models reject it) |
| Vercel AI SDK 5 and later | `maxOutputTokens` |

Hidden reasoning counts toward the cap. A cap sized only to the visible answer returns empty or
cut-off text, so leave room (about twice the expected output is a reasonable start) and treat
"stopped at the limit" as a failure.

## Agent loops and retries

- **A hard step cap** on every loop, independent of the model deciding it is done: the SDK's stop
  condition (`stopWhen` in AI SDK 5 and later) or a counter in a hand-written loop.
- **A total budget for the whole chain.** Ten calls at the per-call cap cost ten times one.
- **A retry ceiling of its own for model calls,** not inherited from the app's general retry policy,
  because attempts can each bill. The OpenAI and Anthropic SDKs already retry twice by default
  (verified 2026-12), so a wrapper that tries three times can send nine requests.

## Streaming and disconnects

Generation keeps billing after the user leaves unless the provider call is aborted. Pass the
request's abort signal into the model call (`abortSignal` in the AI SDK) or close the stream on
disconnect.

- On Vercel Functions, cancellation is opt-in: without `supportsCancellation` for the route in
  `vercel.json` (Node.js runtime), `request.signal` does not abort on disconnect (verified 2026-12).
- **Resumable streams are the exception.** They keep generating on purpose, so do not wire the
  request signal; check for an explicit stop endpoint instead.

## Provider spend limits

The account needs a limit that blocks requests and an alert that fires well before it. Check that
the limit really stops requests (verified 2026-12):

- **OpenAI:** a monthly limit only alerts until "Enforce a hard limit" is on. Enforcement returns
  429 and is not instantaneous.
- **Anthropic:** a limit you set in the Console (organization or workspace) returns 400. The tier's
  spend cap returns 429 with no `retry-after`.

The repo cannot show the setting: ask for it; unanswered, it goes in the one
`unconfirmed-dashboard-settings` finding (craft-audit `workspace.md`). In code, treat the
spend-limit error as "AI unavailable" and do not retry it, because it fails until the limit resets.

Craftsman starting default, tune it to your traffic: a hard monthly limit around 3 to 5 times
expected spend with an alert at 50%. An outage at the limit is survivable; an unbounded bill may not
be. Once an outage costs more than a runaway bill would, move to degrading gracefully before the
limit. Wiring alerts to the team is `craft-infra` → `config.md`.

## Model tiering

Classification, routing and extraction rarely need the largest model. Send high-volume simple tasks
to a cheaper tier, confirm with the golden cases, and revisit when the provider ships new models.
