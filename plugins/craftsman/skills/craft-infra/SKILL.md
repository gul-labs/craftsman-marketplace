---
name: craft-infra
description: >-
  Audits and hardens how a web app is configured, built, shipped and kept running: deploys and
  rollback, CI gates and GitHub Actions security, environment variables, Dockerfiles, infrastructure
  as code, health checks, timeouts and load failures, scheduled jobs, platform or edge rate limits,
  and runtime limits on connection pooling. Use when asked to "deploy this", "set up CI", "configure
  env vars", "schedule a cron job", "rate-limit at the edge or firewall" or "why did it fall over
  under load", or whenever work touches a deploy pipeline, hosting config or production runtime.
  In-app rate-limit middleware → craft-backend; login abuse → craft-security; pool sizing and
  migrations → craft-db; which tests gate merge → craft-testing; monitoring and alerting →
  craft-observability; whole-project readiness → craft-audit.
---

# Infra Craft

How the app is configured, built, released and kept running. Extend what the repo and its host
already do, and close the gaps that can leak credentials, lose data or leave users with a broken
app; a new platform or a rewrite is not the fix. Hosting, CI system, IaC tool and variable schema
are project facts: read them from the repo.

## Map what exists first

So that additions extend the setup and do not duplicate it, look for:

- manifests and lockfiles (runtime, build tooling, platform adapters);
- CI (`.github/workflows/`, `.gitlab-ci.yml`, `.circleci/`, `Jenkinsfile`);
- host and IaC files (`Dockerfile`, `.dockerignore`, `docker-compose.yml`, `fly.toml`,
  `render.yaml`, `railway.toml`/`railway.json`, `vercel.json`, `netlify.toml`,
  `wrangler.jsonc`/`wrangler.toml`, `serverless.yml`, `sst.config.ts`, `terraform/`, `pulumi/`, `cdk/`);
- the variable schema (`env.ts`, `config.ts`, Pydantic settings, `.env.example`);
- health routes, scheduled jobs and queue workers.

The runtime model (long-lived, serverless, Workers, static) decides which checks apply.

## Standing opinions

- A missing setting stops the release; it does not reach a user as a 500.
- Merge gates run on pull requests and really run.
- Every deploy path has a written rollback. For IaC that means reverting the commit and
  re-applying, not restoring an old state file.
- Serverless memory is per instance and temporary.

## Working rules

- Read only the references that your applicable items point to.
- Ask before anything that changes a live system: a deploy or rollback, `terraform apply`, host,
  DNS or secret settings, load against a live system, a migration against a real database. Reading
  the repo needs no approval, nor do its lint, typecheck, test and build scripts once you have read
  what they run; ask first if one resets data, deploys or calls a paid or external service. If the
  user says the code, or a change under review (a contributor's pull request or branch), is not
  theirs, ask before running anything from it, config files included.
- When implementing, work in the existing pipeline, then prove it: CI run, health URL, rollback
  step. Say which of these you could not run.

## Scope boundaries

Emit each gap once, under its owner:

- **Rate limits:** this skill owns platform and edge limits on the public surface. A single route
  with no limit at any layer belongs to `craft-security` (login and other abuse policy),
  `craft-ai` (model routes) or `craft-backend` (other route middleware).
- **Billing alerts and caps:** here, except LLM providers (`craft-ai`).
- **CI:** pipeline mechanism here; which suites must gate and what green means → `craft-testing`.
  A missing suite is a test finding; a suite that exists but is not wired in is an infra finding.
- **Workflow trust and baked secrets:** when `craft-security` is in the run, it emits unpinned
  actions, broad `permissions`, `pull_request_target`, script injection, long-lived tokens and any
  secret exposed in source or a bundle. Emit those here when it is not. Always emit here:
  environment scoping and image hygiene, such as a missing `.dockerignore` or env files baked into an
  image.
- **Pools:** sizing and driver settings → `craft-db`; limits the runtime imposes are here.
- **Errors, metrics, alerts, uptime monitors** → `craft-observability`.
- **Where data is hosted:** record the region of host, database and backups when known; whether it
  is acceptable → `craft-compliance`.
- **Whole-project readiness** → `craft-audit`.

## Reference index

- `references/config.md`: variable schema and fail-closed validation, client boundary, email DNS,
  billing alerts
- `references/build-release.md`: repeatable builds, artifacts, container images, staging, release
  steps
- `references/ci-cd.md`: merge gates, workflow hardening, secrets and OIDC, deploy, migrations,
  rollback, post-deploy checks
- `references/iac.md`: platform config files (Fly.io, Render, Railway, Vercel, Cloudflare), state,
  plan and apply in CI
- `references/runtime-health.md`: probes, shutdown, pools by runtime, scheduled jobs and workers
- `references/scale-resilience.md`: function region, timeouts, retries, breakers, edge limits, load check

## Severity anchors

- 🔴 Outsiders can get deploy or production credentials (PR code runs with secrets; secrets in IaC
  files or a published image); a release or apply path can destroy data with nothing stopping it;
  a public endpoint (anyone can reach it, or sign up and reach it) spends money and the repo shows no
  limit of any kind on it (when the route's owner in the owner table is in the run, that domain writes
  this one); real users cannot use the app.
- 🟡 Broken code can reach users (no gate, or a gate that does not run); no written rollback;
  actions on movable tags; an unpublished image that bakes secrets; no config validation, probes,
  drain, timeouts, edge limit or billing alert where they apply; no spend cap on a paid service
  anyone can trigger.
- 🟢 No load test or status page; no staging after launch (N-A before it, or where the docs defer it to a named later point); release notes; an open runtime
  or tool version where a lockfile pins the packages (🟡 with no lockfile or a `latest` base image).

## Audit checklist (for craft-audit)

`craft-audit` turns this list into `plan.md`. Skip an item whose N-A condition holds, with a
one-line reason (in `plan.md`, or with no plan, in the reply under "Skipped checks"); never drop one
silently. The slug by an item is its `class`. A finding needs a consequence for a user or the owner at
the project's stage, shown in the repo; a departure from the preferred setup alone is not one. The
stage is pre-launch unless the repo shows live payments or real users ("real users": anyone outside
the team can use the product, invite-only included). "Before launch" in an item means this stage,
whatever the README calls it. Emit findings in craft-audit `workspace.md` →
"Canonical findings.md emission format", which is the authority:

`## <scopeLabel>-INFRA-<NNN> · severity <🔴|🟡|🟢> · status <open|fixed|regressed|wontfix (reason)|fixed (merged into <ID>)>`

Then, in order, with these exact labels: `**What breaks (plain language):**` ·
`**Technical:**` · `**Fix:**` · `**Fingerprint:**` · `**Last-checked:**`, then optional
`**Confidence:**` (`verified`, `inferred` or `unverified-from-repo`; absent means `verified`), then
optional `**Deployment-state:**` when the fix only counts once it is live, then optional
`**Fix-attempt:**`, written by whoever implements the fix (craft-fix or a person), never by an audit. Number NNN from 001 per scope and domain. No `###`
headings, and no severity or status as body bullets.

- **Outside the repo** (DNS, billing alerts, branch protection, host and firewall settings): ask the
  user in one batch and do not infer a yes or a no. What stays unanswered follows the dashboard rule
  in craft-audit `workspace.md`: one `unconfirmed-dashboard-settings` finding, or the reply when the
  repo's docs state it as set.
- **Cannot run a tool or command:** use the static signal and mark `inferred`, or record the item
  skipped with the reason.
- **One finding per defect:** list the first five locations, then a count. With no CI, one finding
  (`no-ci-quality-gate`) covers it and dependent items are "covered by" it.
- **No deploy:** with no deploy config and no sign the app is deployed, deploy items are N-A and
  nothing is written. A Dockerfile alone names no host: judge the image, probes and drain, and treat
  the other deploy items as N-A. Write `no-deploy-path` only when the repo or its docs show the app is deployed
  and nothing in the repo can repeat that deploy; dependent items (probes, edge limit and load check
  among them) are then "covered by" it.
- **Another domain's problem:** name it under "Seen outside this domain" in the reply, never in
  `findings.md`, with file, line and consequence; no finding.
- **Browser app on Supabase, Firebase or Convex:** probes, drain and pools are N-A for the browser
  app. Check that functions, rules and migrations (`supabase/functions/`, `supabase/migrations/`,
  `functions/`, `convex/`) deploy from the repo, where server secrets live, and how a release is
  undone. Dashboard-only state follows "Outside the repo". For a single-page app on such a backend,
  edge limit and load check are N-A unless the project deploys a server or function of its own that
  spends money per call.

Reading rule: open a reference only for an item that applies. Read its opening (down to the Contents list), the sections the item names, its Quick-reject checklist if it has one, and any other section whose heading names something this project has; list the headings with `grep -n '^##' <file>`. A pointer with no § means the whole file. Samples and walkthroughs elsewhere are for building and fixing.

**Config and cost**

- [ ] **Map** hosting, runtime model, CI, config schema and IaC before judging →
  `SKILL.md § Map what exists first`
- [ ] **Config validation:** a missing required variable fails the build, the deploy or startup, not
  a request. Look for one schema module, raw environment reads elsewhere and `?? ""` defaults
  (`no-config-validation`). On a static site, a check that throws at load naming the missing variable
  is enough. N-A if the app reads no configuration → `references/config.md § One validated schema, § Serverless and Workers, § Tiers and the client boundary`
- [ ] **Email DNS:** SPF, DKIM and DMARC verified on the provider's hostnames, and custom SMTP or
  a Send Email hook set for Supabase Auth (`missing-email-authentication`; provider status is "Outside
  the repo"). The DNS part is N-A if nothing is sent from the project's own domain; the Supabase part
  applies whenever its Auth sends email → `references/config.md § Email deliverability`
- [ ] **Billing alerts and caps** on every metered provider other than LLM APIs
  (→ `craft-ai`). Find providers in the
  manifest and variable names; the settings are "Outside the repo" (`no-billing-alert` when shown
  unset). N-A with no metered provider → `references/config.md § Billing alerts and spend caps`

**Build and pipeline**

- [ ] **Repeatable, supported builds:** committed lockfile, frozen install, runtime and the
  CLI tools a deploy job installs pinned, runtime not past end of life (`unrepeatable-build`, `unsupported-runtime`). An unpinned Dockerfile base
  image is the next item's alone. Containers and CI-built bundles are
  promoted unchanged across environments; per-environment builds by a hosting platform are normal. A
  missing lockfile is `craft-security`'s finding (`no-lockfile`) when it runs; if the pipeline or image
  build cannot run without it, hand that consequence on and write no second finding → `references/build-release.md § Repeatable builds, § Who builds the artifact`
- [ ] **Container image:** non-root `USER`, multi-stage, base on a version tag (not `latest` or untagged; a digest is optional), `.dockerignore` excluding
  `.git` and env files, no secrets in `ARG`, `ENV` or copied files (`unsafe-container-image`;
  `secret-in-image`: 🔴 when a workflow pushes the image to a registry, 🟡 when nothing publishes
  it). N-A with no Dockerfile → `references/build-release.md § Container images`
- [ ] **Merge gates:** lint, typecheck, tests and production build block merge, and a platform
  Git integration waits for them (Vercel Deployment Checks or the host's equivalent; take care with
  app builders that sync the branch) (`no-ci-quality-gate`). A deploy that does not wait for the tests
  is `deploy-skips-tests`. Branch protection is "Outside the
  repo" → `references/ci-cd.md § Required gates before merge, § Hosts that deploy on their own`
- [ ] **Gates really run:** trace triggers, `if:`, `needs`, matrix, `continue-on-error`, secret
  branches and pipes for trusted and fork pull requests; flag success or skipped with the work
  bypassed (`ci-gate-bypassed`). What JavaScript or TypeScript lint and typecheck scripts contain (`|| true`, a loosened
  `--max-warnings`, `ignoreBuildErrors`) is `craft-lint`'s when it runs; a Python, Go or Rust linter
  that is missing or cannot fail is this item's (`ci-gate-bypassed`, or `no-ci-quality-gate` with none or with no CI). Otherwise N-A with no CI →
  `references/ci-cd.md § A required check must do substantive work`
- [ ] **Workflow hardening:** third-party actions in a workflow lockfile or pinned to a commit SHA,
  least-privilege `permissions:`, no `pull_request_target` or `workflow_run` job that runs PR code,
  no `${{ github.event.* }}` text inside `run:`, deploy secrets scoped to an environment with a
  branch rule (`unscoped-deploy-secret`, for any production secret in CI and always this skill's;
  `unpinned-ci-action`, `broad-ci-permissions`, `untrusted-code-with-secrets`,
  `long-lived-deploy-token`). Emit once (see "Scope boundaries"). N-A without GitHub Actions (apply
  the same ideas to other CI) → `references/ci-cd.md § Harden the workflow itself, § Pipeline secrets and cloud identity`

**Release**

- [ ] **Deploy and rollback:** automated, no manual production edits, written release and rollback
  steps (saying what a rollback freezes or leaves behind), migrations run once before new code, any
  required production approval enforced by the workflow (`no-deploy-path`, `no-rollback`). N-A before
  anything is deployed → `references/ci-cd.md § Deploy automation, § Migrations in the release sequence, § Rollback: one step per deploy path`,
  `references/build-release.md § The release process`
- [ ] **Incident note:** the repo says to roll back before debugging, and users have somewhere to
  check status (`no-incident-note`). N-A before launch or for an internal tool →
  `references/ci-cd.md § Rollback: one step per deploy path`
- [ ] **Post-deploy check** (N-A before launch): one real URL returns the expected content and one
  critical path succeeds, automatically (`no-post-deploy-check`). Ask for an error-rate window only
  where traffic gives a baseline and the platform can hold or shift traffic →
  `references/ci-cd.md § Post-deploy verification`
- [ ] **A place to test that is not production:** a preview or staging with matching platform and
  variables and its own data (`no-preview-environment`). N-A before launch, or where the repo's docs
  defer it to a named later point. Never above 🟢 unless a release already broke production for want
  of one →
  `references/build-release.md § Environments and staging`
- [ ] **Infrastructure and host config:** IaC has remote locked state, a reviewed plan and apply
  only from `main`; otherwise the settings needed to rebuild the app are in the repo
  (`unreproducible-infrastructure`). Do not demand Terraform. N-A before anything is deployed → `references/iac.md § State backends, § Plan and apply in CI`

**Runtime**

- [ ] **Probes and drain** on long-lived processes and containers: liveness touches no dependency;
  where instances share traffic, a separate readiness route is what the platform checks; `SIGTERM` drains (`missing-health-probe`,
  `no-graceful-shutdown`). N-A for serverless, Workers and static sites. The deploy-time check is this
  skill's, the outside uptime check `craft-observability`'s. Method: `references/runtime-health.md § Which runtimes need probes, § Health and readiness, § Graceful shutdown`
- [ ] **Pools fit the runtime:** pooled endpoint and small pools where instances multiply, one pool
  per process, acquire or connect timeout set (`unbounded-connection-pool`). N-A if no server code
  opens a database connection →
  `references/runtime-health.md § Connection pools and the runtime model`
- [ ] **Scheduled jobs and workers:** run by a scheduler that survives the runtime, safe to repeat,
  no overlap (`unsafe-scheduled-job`). A script nothing schedules is not a job here: whether it is safe to run twice is `craft-backend`'s. A job or worker heartbeat is `craft-observability`'s
  (`no-job-heartbeat`); on that point, report only the process's restart and health-check config.
  N-A with none →
  `references/runtime-health.md § Scheduled jobs and queue workers`
- [ ] **Outbound calls:** retries with backoff and jitter only where safe,
  breakers only where one dependency can drag down the rest; nothing global assumed from
  serverless memory. A missing timeout on a call to another service (email, payment, any HTTP
  client) is `craft-backend`'s `missing-timeout` (a model call's: `craft-ai`'s when it runs): name it under "Seen outside this domain" (run
  alone, report it). The platform's own limits
  (request, function and health-check timeouts) stay here and apply with or without outbound calls; the rest is N-A with no server-side calls → `references/scale-resilience.md § Identify the runtime, § Timeouts, § Retries, § Circuit breakers`
- [ ] **Edge limit:** public dynamic endpoints sit behind a platform or proxy request limit where
  the host offers one. A limit kept in a dashboard follows "Outside the repo"; write
  `missing-rate-limit` (🟡) only for a proxy or edge config in the repo that has none. N-A with no
  host known, for a purely static site, or a single-page app on
  a hosted backend as above →
  `references/scale-resilience.md § Platform and edge limits`
- [ ] **Load check** (first paying customers and later; N-A before): evidence of one load test of the
  critical path, such as k6 or autocannon scripts (`no-load-check`). N-A for a static site, or a
  single-page app on a hosted backend as above →
  `references/scale-resilience.md § Load check before launch`
