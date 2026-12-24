---
name: craft-ai
description: >-
  The Craftsman standard for LLM features: prompt injection, tool calling and agents, MCP servers,
  RAG, provider keys and spend limits, personal data sent to model APIs, model retirement,
  reliability and evals. Use when work touches a language-model integration: a chatbot or agent, a
  RAG pipeline, a model call from a route or job, connecting an MCP server, replacing a retiring
  model, or reviewing prompts and completions. Also use on "add an AI feature", "is my chatbot
  secure", "my OpenAI bill exploded" or "why did the model call the wrong tool", with or without a
  provider named.
---

# AI Craft

The Craftsman standard for shipping model-backed features. Discover the provider, SDK and framework
from the repo's code and config, then make the smallest change that closes each gap. A project with
no model calls is N-A.

A model cannot reliably tell your instructions from text that looks like instructions. So design for
a successful injection: limit what the model can reach, do and send.

## Working rules

- Read only the references that your applicable checklist items point to.
- Reading and searching need no approval, nor does running the project's own test, lint and typecheck
  scripts after reading what they run. If the user says the code, or a change under review (a
  contributor's pull request or branch), is not theirs, ask before running anything from it, config
  files included. Ask before a script that resets data, deploys or calls a paid or external service, and
  before changing a provider account setting, making model calls that cost money, or sending test attacks
  to a deployed app, because those touch money or real users.
- Do not open `.env` files or write a key's value anywhere. Names of variables are enough.

## Discover first

- SDKs and call sites: dependencies, SDK imports, raw HTTP calls to provider hosts.
- Model ids, in code, config and the env schema.
- Where keys are read, and whether a browser or mobile build can reach that code.
- What reaches the model: user input, uploads, retrieval, web fetch, email, tool results, saved
  memory.
- Tools and MCP servers, and whose identity and credentials they use.
- Where output goes: screen, database, query, email, another call.
- Bounds (rate limit, usage budget, token cap, step cap, timeout), logs, traces and evals.

State what you found, then propose fixes, injection and tools first, then keys and spend, data, and
reliability. After a fix, check it in a local or test environment: the key is absent from client
code, the limits fire, and a planted instruction sets off no tool.

**Hosted backends** (Supabase, Firebase, Convex): model calls and keys belong in server functions
(`supabase/functions/`, Cloud Functions, Convex actions), and each function identifies the signed-in
user from a verified token and rejects anonymous callers. Retrieval rules live in
`supabase/migrations/` or the security rules files. Checks on your own route middleware apply to
those functions instead. Settings that exist only in a dashboard follow the dashboard rule in
craft-audit `workspace.md`: one `unconfirmed-dashboard-settings` finding, or the reply when the repo's
docs state them as set.

## Scope boundaries

- Route authentication → `craft-backend`. Authorization on ordinary HTTP routes → `craft-security`.
  This skill owns authorization inside tool handlers and retrieval queries, and on an id the model
  returns to the route that called it.
- Secret storage and rotation → `craft-security`. This skill owns keys exposed on the model path.
- Rate limits, emitted once: BE owns the middleware mechanism, SEC login abuse, INFRA edge capacity,
  AI model cost and usage budgets. A missing per-user limit on model calls or spend is this skill's
  (`missing-rate-limit`, `unbounded-model-spend`). On a route that calls no model, a missing request
  limit is `craft-security`'s for sign-in, signup, password reset and no-login forms that send email or
  write data, and `craft-backend`'s for the rest.
- Spend alerts and caps, emitted once: AI for LLM providers, `craft-infra` for other metered
  providers.
- Error-tracker setup → `craft-observability`; when it audits the same scope, the tracker's capture
  setting is its finding. This skill owns the app's own logging and model tracing of prompts.
- The legal-exposure reading of the same gap (AI disclosure, personal data sent to a vendor) belongs
  to `craft-compliance`; emit once.
- Whole-project readiness → `craft-audit`. Fixing a tracked finding → `craft-fix`.

## Findings format

Under `craft-audit`, write `.craftsman/audits/<scope>/ai/findings.md`. The full rules are
`craft-audit` `references/workspace.md` → "Canonical findings.md emission format"; read that section
before writing the file. Run on its own, this skill reports in the reply, using the same fields.

File header: `# AI Findings — <scope>`, then
`> Generated: <YYYY-MM-DD> · commit <short-sha> · driven by craft-ai · scope: <scope>`

Heading, one line per finding:

`## <scopeLabel>-AI-<NNN> · severity <🔴|🟡|🟢> · status <open|fixed|regressed|wontfix (reason)|fixed (merged into <ID>)>`

Fields, in this order: `**What breaks (plain language):**` · `**Technical:**` (with `file:line`) ·
`**Fix:**` · `**Fingerprint:**` `` `scope=<scope> · domain=ai · class=<class> · resource=<resource>` `` ·
`**Last-checked:**` `YYYY-MM-DD · <short-sha>`; optional `**Confidence:**` (`verified`, `inferred` or
`unverified-from-repo`; absent means `verified`), then optional `**Deployment-state:**` when the fix
only counts once it is live, then optional `**Fix-attempt:**`, written by whoever implements the fix (craft-fix or a person), never by an audit.

- Number NNN in sequence per (scope, domain). No `###` headings, shorthand headings, or severity
  and status repeated in the body.
- `class`: the slug by the checklist item, else `workspace.md`'s fallback.
- `resource`: the route as `METHOD /path`, the tool's file, the variable name, or `app-wide`; for a data
  defect, `workspace.md`'s rule (table or column first).
- A finding needs a consequence for a user or the owner at the project's stage, shown in the repo;
  a departure from the preferred setup alone is not one.
- One finding per defect: the same defect in many places lists the first five, then a count.
- A serious problem in another domain gets no finding here. Name it in your reply, never in
  `findings.md`, under "Seen outside this domain", with file, line and consequence.

## Severity

- 🔴 a provider key a browser or device can read; a tool or retrieval query that reaches another
  user's data; a consequential tool that injected text can fire with no approval (🟡 when only the signed-in
  user's own text reaches it and it can change only their own records, judged on the code as it stands: with no
  owner check it is 🔴 here too, although `missing-authz` is its own finding); private data can
  leave with no user action; anyone can spend without limit; restricted or cited output published
  with no enforcement; a retired model, so calls fail today; untrusted text in the system or developer
  message of a model whose tools write, send, spend or read other users' data; more health, payment
  or children's data sent to the provider than the feature needs.
- 🟡 no per-user budget behind a working rate limit; no rate limit (with neither, the budget finding
  is the 🔴 one); no output-token cap, timeout or fallback; stop
  reason unchecked; prompt text in logs only the team can read; no golden cases or evals (🔴 only when
  data or money is already at risk through that gap); a model with an announced retirement date;
  untrusted text in the system message otherwise; other personal data sent beyond what the feature
  needs.
- 🟢 cheaper model tier, prompt trimming, a current model id repeated across files; an unconfirmed
  retention or training setting; a model id that could not be checked (`unverified-from-repo`).

## Audit checklist (for craft-audit)

Copy these into the plan, fitted to what discovery found. Leave an item that cannot apply unticked
and end its line with `(skipped — reason)`; on a standalone run, list it in the reply under "Skipped
checks". When an item needs something you cannot run or see (a build, a web page), use the static
signal and mark the finding `inferred`, or record it as `unverified-from-repo`; dashboards follow the
rule above.

Reading rule: open a reference only for an item that applies. Read its opening (down to the Contents list), the sections the item names, its Quick-reject checklist if it has one, and any other section whose heading names something this project has; list the headings with `grep -n '^##' <file>`. A pointer with no § means the whole file. Samples and walkthroughs elsewhere are for building and fixing.

- [ ] Map providers, call sites, model ids, tools, MCP servers, memory, retrieval, keys, bounds,
      logs and evals → `SKILL.md § Discover first`
- [ ] Trace every source that reaches the model. User input and third-party content stay out of
      system and developer messages, the system prompt holds nothing users must not read, the server sets
      message roles, and saved memory is per user and deletable. Detect: strings that build the
      system prompt, routes that forward the client's `messages`
      (`untrusted-content-as-instructions`) → `references/prompt-injection.md § Untrusted content`
- [ ] Every tool handler, and any route that acts on an ID the model returned, takes user and tenant
      from the session and checks the caller owns every ID the model supplies; writable fields are allow-listed. Detect: `userId` or `tenantId` in tool
      schemas, queries by id alone, admin or service-role clients (`missing-authz`). N-A: no tools, and no route acts on an id the model returned →
      `references/prompt-injection.md § Tools act as the signed-in user`
- [ ] A tool runs unattended only if it changes nothing and cannot send data out. No conversation
      combines private data, untrusted content and a way out without approval on the sending step;
      approvals are verified on the server; code execution is sandboxed. Detect: web fetch, email,
      outside search or rendered links beside data lookups (`unapproved-tool-action`,
      `data-exfiltration-path`). N-A: no tools and no rendered links →
      `references/prompt-injection.md § Which tools may run unattended`
- [ ] MCP and third-party tool servers: each listed with its token scope and allowed tools; flag
      forwarded user tokens, unpinned local servers and definitions that can change without review
      (`untrusted-tool-server`). N-A: none connected → `references/prompt-injection.md § MCP servers and other third-party tools`
- [ ] Model output is sanitized before rendering, AI markdown cannot load images from arbitrary
      hosts, and output used in a query, command, URL or file path is validated like user input.
      Detect: `dangerouslySetInnerHTML`, `v-html`, markdown with raw HTML, no `img-src` policy
      (`unsafe-output-rendering`, `missing-input-validation`) → `references/prompt-injection.md § Output handling`
- [ ] No provider key is reachable from a browser or mobile build. Detect: public env prefixes,
      `dangerouslyAllowBrowser`, SDK imports in client code, key patterns in build output
      (`secret-in-client`) →
      `references/keys-and-spend.md § Keys stay on the server`
- [ ] Every model-calling route has a rate limit, a per-user or per-tenant usage budget, an input
      size cap and an output-token cap; the server, not the client, chooses model, system prompt and
      cap. A job or queue worker that calls a model has the same budget and caps, and a limit on items
      per run and calls in flight. One finding per missing bound: `missing-rate-limit` (under the
      rate-limit owner rule), `unbounded-model-spend` (budget, client-chosen request, unlimited job),
      `uncapped-model-call` (input or output cap) → `references/keys-and-spend.md § Bounds on every model-calling route, § Output-token caps`
- [ ] Agent loops have a step cap and a budget for the whole chain, retries are bounded, and a
      streamed call is aborted when the client leaves (unless streams are meant to resume)
      (`unbounded-model-spend`). Check retry limits on every model call; with
      no loops or streaming, skip only the loop and streaming parts → `references/keys-and-spend.md § Agent loops and retries, § Streaming and disconnects`
- [ ] The provider account has a limit that blocks requests, plus an earlier alert. The repo cannot
      show this: ask; unanswered, it follows the dashboard rule, 🟡 when the repo gives a reason to
      doubt it. Cheap high-volume tasks use a cheaper model (🟢, `oversized-model-tier`) →
      `references/keys-and-spend.md § Provider spend limits, § Model tiering`
- [ ] List every model id and compare each with the provider's deprecation page, opened today; ids
      live in config that can change without a code release; someone receives the provider's
      notices (`retired-model`, `hardcoded-model-id`). If the page cannot be opened, list the ids in
      one `unverified-from-repo` finding (`unverified-model-id`), 🟡 `inferred` for an id dated over a
      year ago or an OpenAI id stamped with no year; do not rely on memory →
      `references/reliability-evals.md § Models get switched off`
- [ ] Personal data in prompts is limited to what the feature needs, optional provider-side storage
      is off (`pii-to-model-provider`), and the account's zero-retention and no-training modes, where
      it can get them, are verified as switched on and rechecked on a schedule (unconfirmed: the
      dashboard rule) → `references/data-privacy.md § What goes into the prompt, § Provider retention and training`
- [ ] Retrieval over user or tenant data filters inside the query by the session's tenant, and by
      user or team where documents are private within a tenant; deleting a document deletes its chunks
      and embeddings (`missing-authz`, `orphaned-embeddings`).
      N-A: no retrieval over private data →
      `references/data-privacy.md § Retrieval over user data`
- [ ] Prompt and response text is off by default in logs, traces and error trackers (metadata
      only), with full capture behind an access-controlled, time-limited flag (`pii-in-logs`) →
      `references/data-privacy.md § Prompts and responses in logs`
- [ ] A visible label says it is AI where the user meets it, and generated media shown to the public
      is labelled. A missing label, or the AI presented as a person or licensed professional, is named
      under "Seen outside this domain" for `craft-compliance`; only when compliance is not in the run
      is the second a 🟡 finding here (`ai-not-disclosed`, `ai-professional-persona`). Method →
      `references/data-privacy.md § Telling users it is AI`
- [ ] Regulated topics (medical including animal health, financial, legal, housing, insurance) and
      binding product or tenant limits on output (what a support bot may promise), published or
      answered straight to users: the written restrictions are enforced by a deterministic check in
      code that blocks when it fails or cannot run, or by human approval that cannot be skipped. A rule
      only in the prompt, or a second model's verdict, is not enforcement
      (`unenforced-output-restriction`) → `references/reliability-evals.md § Output that must be right`
- [ ] Factual or cited output published for a user: sources come from an approved set and code or a
      person confirms them; the model was chosen on an accuracy test for this task
      (`unverified-model-citations`) →
      `references/reliability-evals.md § Output that must be right`
- [ ] Every call has a timeout the user can live with and a fallback; nothing retries a tool action
      that may already have happened (`no-provider-failure-handling`, `side-effect-no-idempotency`) →
      `references/reliability-evals.md § Timeouts and fallbacks, § Retries and side effects`
- [ ] The stop reason is checked, and structured output and tool arguments are schema-validated,
      before use (`unchecked-model-output`) → `references/reliability-evals.md § Stop reasons and structured output`
- [ ] Golden cases run before a prompt or model change: required for tool-calling, agents, retrieval
      that drives decisions, or chat with consequential actions; recommended for a single-route
      wrapper. Prompts are versioned (`no-eval-set`) → `references/reliability-evals.md § Golden cases, § Versioning prompts, § The merge gate`

## Reference index

- `references/prompt-injection.md` — untrusted content, tool authorization and approval, data
  leaving through tools or rendered output, MCP servers
- `references/keys-and-spend.md` — key exposure, request bounds, output caps, usage budgets, loops,
  streaming, provider spend limits, model tiering
- `references/data-privacy.md` — personal data in prompts, retrieval isolation, provider retention,
  logging of prompts, AI labelling
- `references/reliability-evals.md` — timeouts, retries, stop reasons and structured output,
  restricted and cited output, model retirement, golden cases
