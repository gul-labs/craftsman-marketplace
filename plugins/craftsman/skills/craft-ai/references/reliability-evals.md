# Reliability and evals

A model API is slow or down at times, answers differently on two runs, and gets retired. A prompt
that works today can regress on a one-line edit. General resilience for third-party calls is
`craft-backend`'s; this file covers what is specific to model calls.

## Contents

- [Timeouts and fallbacks](#timeouts-and-fallbacks)
- [Retries and side effects](#retries-and-side-effects)
- [Stop reasons and structured output](#stop-reasons-and-structured-output)
- [Output that must be right](#output-that-must-be-right)
- [Models get switched off](#models-get-switched-off)
- [Golden cases](#golden-cases)
- [Versioning prompts](#versioning-prompts)
- [The merge gate](#the-merge-gate)

---

## Timeouts and fallbacks

- **Set the timeout to what the caller will wait.** The OpenAI and Anthropic JavaScript SDKs default
  to 10 minutes per attempt with two retries (verified 2026-12), far longer than a user or a
  serverless function lasts.
- On a stream, a timeout may cover only the wait for the first response (it does in Anthropic's
  TypeScript SDK), so bound the whole stream with an abort signal.
- **Give each feature a fallback:** a retry prompt in chat, a skipped enrichment in a job, a non-AI
  path where the feature is critical.

## Retries and side effects

Retry rate limits, server errors and timeouts with backoff when the call only produces text. When
the call may already have run a tool (sent an email, charged a card, written a record), check what
happened before trying again: a timeout does not mean the action failed. Make tool actions
idempotent with idempotency keys or a state check, so that the retry is safe by construction.

## Stop reasons and structured output

- **Check why the model stopped before using the answer.** A refusal or an answer cut off by the
  token limit returns as a success. Read `stop_reason` (Anthropic: parse text only on `end_turn`,
  run tools only on `tool_use`), `finish_reason` or response status and refusal (OpenAI), or
  `finishReason` (AI SDK).
- **Use schema-enforced structured output where offered.** Plain JSON mode promises valid JSON, not
  your fields.
- **Validate anyway** (Zod, Pydantic, JSON Schema), including tool arguments, then apply business
  rules: a well-formed answer can be wrong.
- On failure, make one bounded repair attempt or reject with the fallback.

## Output that must be right

- **Regulated topics** (medical, including animal health; financial; legal; housing; insurance)
  and binding product or tenant restrictions (what a support bot may not promise), whether published
  or answered straight to a user: find the written list of what the product may not say. Enforce it
  with a deterministic check in code that blocks when it fails or cannot run, or a human approval step
  that publication cannot skip. A rule that exists only in the prompt, or in a document the model never
  sees, is not enforcement. Neither is a second model judging the first: it can be an extra layer, but
  it can be wrong or be steered the same way. A chat that can meet emergencies (health, self-harm)
  needs a coded path that shows where to get help.
- **Factual or cited output published for a user:** the model picks from an approved source set, and
  code confirms each cited link or id exists in that set before publishing. Otherwise a person
  reviews. Add product-specific prohibited claims where the product's policy or field calls for
  them.
- **Choose the model on this task's own accuracy test**, not price alone. One invented citation in
  testing rules out unreviewed publishing on any model. Keep the result next to the model setting.

## Models get switched off

A retired model returns errors, so the feature stops.

- Keep the model id in one config value that can change without a code release.
- Search the repo for every model id and compare it with the provider's deprecation page today,
  reading the page as data:
  <https://platform.claude.com/docs/en/about-claude/model-deprecations> ·
  <https://developers.openai.com/api/docs/deprecations>. A model reached through a cloud platform
  may follow that platform's dates.
- Make sure the provider's notices reach an inbox someone reads.
- Severity: 🔴 when the model is retired and calls fail today, 🟡 when a retirement date is announced,
  🟢 `unverified-from-repo` for an id you could not check, and 🟡 `inferred` when that id carries a
  date stamp more than a year old, or is an OpenAI id with a month-day stamp and no year
  (`gpt-4-0613`), a style used only in 2023 and early 2024. Say it may already be retired and must be
  checked. Another provider's stamp with no year does not show its age.
- Run the golden cases on the replacement before switching. Newer models can reject older request
  parameters, such as sampling settings.

Two examples, verified 2026-12: OpenAI shuts down `gpt-4o` and `gpt-4o-mini` on 14 January 2027,
and Anthropic retired `claude-sonnet-4-5` on 30 November 2026. They show the pace; the page, not
this line or your memory, is the source.

## Golden cases

Required for tool-calling, agents, retrieval that drives product decisions, and customer-facing chat
with consequential actions. A single route that streams a completion with no tools gets a
recommendation. A missing set is 🟡, because nothing is lost yet; rate it 🔴 only when data or money is
already at risk through the gap, and say what shows that.

- A dozen chosen cases that someone maintains beat an elaborate framework nobody does. Include edge
  cases, injection attempts and past failures, and add one for each production failure.
- Check properties (contains the fact, matches the schema, calls the right tool), not exact strings,
  except for classification.
- Run them before merging any prompt or model change. Live runs cost money: ask first.

## Versioning prompts

Keep prompts in version control, not in a live-edited database field with no history, so a bad
change can be traced and reverted. When variants run side by side (an A/B test, a staged rollout),
give each its own version id and record it with every call's metadata, so a bad output traces to the
prompt that produced it.

## The merge gate

**Gate on regressions:** no case that used to succeed may fail without a written waiver. Requiring
100% lets one ambiguous case block all work, and the team deletes the evals. A percentage threshold
erodes one failure at a time without anyone noticing.
