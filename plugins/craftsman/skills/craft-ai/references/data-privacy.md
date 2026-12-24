# Data sent to models

A prompt leaves your infrastructure. Know what is in it, what the provider keeps, and where copies
land in your own systems. What counts as personal data, deletion and export are in
`craft-security` → `data-rights.md`. Whether a law applies is `craft-compliance`'s question.

## Contents

- [What goes into the prompt](#what-goes-into-the-prompt)
- [Retrieval over user data](#retrieval-over-user-data)
- [Provider retention and training](#provider-retention-and-training)
- [Prompts and responses in logs](#prompts-and-responses-in-logs)
- [Telling users it is AI](#telling-users-it-is-ai)

---

## What goes into the prompt

Trace each call site: names, emails, free text, uploads, order history, health or money details,
including what arrives through history, retrieval and tool results. Watch for whole rows or
`select('*')` pasted in because they were easy to fetch. Send what the feature needs; a ticket
summary rarely needs the account history.

## Retrieval over user data

- **Filter by tenant inside the retrieval query**, using the session's tenant, before results are
  ranked. Filtering afterwards, or telling the model to ignore other customers' documents, is not a
  control. Where some documents are private to one user or team inside the tenant, the same query
  applies that rule too: the search returns only what this user could open in the app.
- **Check what runs the search.** A `security definer` Postgres function runs as its owner, and usually
  skips row-level security: it does when that owner is a superuser, has `bypassrls`, or owns the
  tables without `force row level security`. An admin client skips it too. A search that skips it
  must filter itself. In a vector store, check the namespace or metadata filter on every
  query.
- **Deleting a document deletes its chunks and embeddings.**
- **Test:** upload a unique phrase as tenant A, ask for it as tenant B. Where documents can be private
  inside a tenant, repeat it with two users of the same tenant.

## Provider retention and training

Do the free things first: send less, and turn off optional storage in code. Then read the
provider's current data page for the account and model in use (summary verified 2026-12; terms
change):

- OpenAI and Anthropic say API data is not used for training without permission. Consumer accounts
  and resellers have their own terms; on a cloud platform, check whose terms apply.
- OpenAI's Responses API stores responses for 30 days by default; set `store: false`. Chat
  Completions follows the project's logging setting.
- Zero retention needs the provider's approval and may not cover every model or feature. Some
  models require retention. Do not promise it to users until it is confirmed in writing.

For customer personal data, use zero-retention and no-training modes where the account can get them.
Verify each is switched on, not merely offered, and recheck on a schedule (quarterly is a Craftsman
starting default) and when the provider or plan changes. What a law requires is `craft-compliance`'s
question.

Account settings and agreements are outside the repo and follow the dashboard-settings rule (craft-audit
`workspace.md`): one the repo's docs state is set goes in the reply under "Stated, not checked"; the rest
share the one 🟢 `unconfirmed-dashboard-settings` finding. If the
product handles health or other regulated data, or promises a data region, record which endpoint and
region the code uses and name the question for `craft-compliance`.

## Prompts and responses in logs

**Do not store prompt or response text by default.** Log metadata: model, token counts, latency,
status, stop reason, an internal id. Full capture sits behind a flag that is off by default,
limited to named people, and switched off again when the investigation ends.

"Log everything and scrub it" is not an acceptable default: scrubbers miss names and free text, and
nobody can verify their coverage. A flag that is off can be verified.

Look for capture in all of these:

- the app's own logger and `console` calls;
- model tracing tools (Langfuse, LangSmith, Helicone and similar);
- AI SDK telemetry, which records inputs and outputs once enabled unless `recordInputs` and
  `recordOutputs` are false (verified 2026-12);
- SDK debug logging, which can include request bodies (Anthropic's SDK and OpenAI's before v7 do);
- error trackers that capture AI calls or request bodies (`craft-observability`).

Chat history the product shows to users is a feature, not a log. Check it has access control,
retention and deletion like any other user data.

## Telling users it is AI

- The first screen of a chat or assistant says it is AI in plain words ("AI assistant"), at the
  point of use, not only in a privacy policy. It is not given a human name and photo with no label.
- Realistic generated images, audio or video shown to the public carry a visible label.
- Where the difference matters to the user, say whether a person reviews the result or the decision
  is automated.
- Companion or emotional-support chat, or an AI feature minors are likely to use, goes under "Seen
  outside this domain" for `craft-compliance`.

A missing label, and presenting the AI as a person or a licensed professional, are
`craft-compliance`'s to emit. Only when compliance is not in the run is the second a 🟡 finding
here.
