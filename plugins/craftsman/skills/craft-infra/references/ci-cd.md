# CI/CD

Merge gates run on the pull request, deploys are automated, and every deploy path has a way back.
The goal is that broken code cannot reach production unnoticed, and that recovery is a known step
when something gets through anyway.

Which suites must gate merge belongs to `craft-testing`; how the jobs run, what secrets they see and
how they deploy belongs here. Scanner triage belongs to `craft-security` → `supply-chain.md`.

## Contents

- [Required gates before merge](#required-gates-before-merge)
- [Sample: starter workflow](#sample-starter-workflow)
- [A required check must do substantive work](#a-required-check-must-do-substantive-work)
- [Hosts that deploy on their own](#hosts-that-deploy-on-their-own)
- [Harden the workflow itself](#harden-the-workflow-itself)
- [Pipeline secrets and cloud identity](#pipeline-secrets-and-cloud-identity)
- [Sample: OIDC deploy job](#sample-oidc-deploy-job)
- [Deploy automation](#deploy-automation)
- [Sample: deploy job](#sample-deploy-job)
- [Migrations in the release sequence](#migrations-in-the-release-sequence)
- [Rollback: one step per deploy path](#rollback-one-step-per-deploy-path)
- [Post-deploy verification](#post-deploy-verification)
- [Quick-reject checklist](#quick-reject-checklist)

## Required gates before merge

Run these on every push to a pull request and mark them required in branch protection or a ruleset,
so a failed run blocks the merge button:

1. **Lint**, with the repo's existing linter, failing on errors.
2. **Typecheck** as its own full-project run (`tsc --noEmit`, `pyright`, `mypy`, the compiler).
   Build tools often skip or cache type errors. Where `tsconfig.json` only lists `references`, as the
   Vite templates do, `tsc --noEmit` checks no file and passes: use `tsc -b` there.
3. **Tests**, unit and integration. Split slow suites into parallel jobs rather than skipping them.
4. **Production build**, which catches dead imports that typecheck misses. It catches a missing
   variable only where the build reads and validates it (`config.md`): `vite build` and `next build`
   succeed with a public variable unset and ship the text `undefined`.

A dependency scan belongs in the same required set (`craft-security` owns that finding). Order for
fast failure: lint and typecheck first, then tests, build and scan in parallel. Cache installs by
lockfile hash. When a suite is sharded across a matrix, require one final job that runs
`if: always()`, `needs` the shards and fails unless all of them succeeded.

## Sample: starter workflow

A project with no CI needs one small workflow before anything more elaborate:

```yaml
# GitHub Actions, Node app with npm scripts. Action SHAs verified 2026-12.
name: ci
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
      - run: npm run build
```

## A required check must do substantive work

A job name is not evidence that its check ran. Read the trigger filters, job and step `if:`,
`needs`, matrix exclusions, `continue-on-error` and every branch that depends on a secret. A gate is
**vacuously green** when it reports success or skipped while the real command did not run or its
failure was swallowed.

- **Pipes swallow exit codes.** With no `shell:` key, a Linux step runs `bash -e`, so
  `terraform plan | tee plan.txt` reports the result of `tee`. `shell: bash` adds `pipefail`.
- **Skipped jobs count as success** for required checks. Do not guard a whole required job on the
  presence of a secret; move secret-dependent work into a separate non-gating job, or fail with a
  message that names the missing prerequisite.

Trace one trusted pull request and one restricted one (a fork without secrets). Record which command
ran in each.

## Hosts that deploy on their own

A platform Git integration can release `main` whatever CI says, so check what holds the release:

| Host | What makes it wait for CI |
| --- | --- |
| Vercel | Deployment Checks that require the GitHub jobs. By default the latest successful production build is promoted. |
| Render | `autoDeployTrigger: checksPass` in `render.yaml`, or the matching service setting. |
| Railway | The "Wait for CI" service setting; the workflow needs a push trigger on the deploy branch. |
| Others (Netlify, Cloudflare, app builders) | Find the host's own setting. If there is none, deploy from CI, or protect the branch so red code cannot be merged. |

Dashboard settings are not visible in the repo: they go in the one `unconfirmed-dashboard-settings`
finding (craft-audit `workspace.md`), and what the repo's docs state as set goes to the reply.

**Lovable and similar builders that sync a branch.** Add a build-and-typecheck workflow first. Warn
before requiring pull requests on the synced branch: Lovable's rejected pushes go to a
`lovable-sync` branch, and the synced branch stops updating until someone merges it.

## Harden the workflow itself

A workflow holds deploy credentials, so a hijacked action or a hostile pull request is a breach.

- **Lock what runs.** Commit GitHub's workflow lockfile (`.github/workflows/actions.lock`, generated
  with `gh actions-lock`, covers actions used by actions), or pin each third-party `uses:` to a full
  commit SHA. A tag such as `@v4` can be moved to new code. Reusable workflow calls are outside the
  lockfile: pin those by SHA.
- **Least privilege.** Put `permissions: contents: read` at the top and raise it per job.
- **No untrusted code next to secrets.** A `pull_request_target` or `workflow_run` job must not check
  out, fetch or execute pull-request code. Current `actions/checkout` refuses many fork checkouts
  under these events, but not a `run:` step that fetches the code with `git` or `gh`.
- **No untrusted text inside `run:`.** A pull-request title or branch name in `${{ }}` becomes part
  of the script. Assign it to a step variable and quote the variable.
- **Self-hosted runners** must not run pull requests from a public repository.
- A workflow linter such as zizmor catches most of these.

(Verified 2026-12 against GitHub's secure-use reference; recheck when these features change.)

## Pipeline secrets and cloud identity

Keep credentials in the CI secret store, referenced by name, each with the narrowest scope that does
the job. A masked value can still leak through files, artifacts and commands that transform it.

**Environments** separate production from the rest, with limits that decide whether they protect
anything:

- `environment: production` **adds** that environment's secrets. Repository and organization secrets
  stay readable, so keep production credentials only in the environment.
- Add a deployment branch rule limiting the environment to `main`. Without one, a workflow on any
  branch can name the environment.
- Private repositories need GitHub Pro, Team or Enterprise for environment secrets. Required
  reviewers work only on public repositories for Free, Pro and Team. Where these are unavailable,
  keep deploy secrets out of any workflow a pull request can trigger, and treat everyone with write
  access as able to read them.

**Prefer OIDC to stored cloud keys.** The job exchanges a short-lived token for cloud credentials.

GCP (`google-github-actions/auth`, v3) and Azure (`azure/login` with a federated credential) follow
the same shape. The cloud trust policy's `sub` condition must name the repository **and** the
environment or branch, or any branch can assume the role. Repositories created, renamed or
transferred after 2026-07-15 use a form that includes numeric ids
(`repo:ORG@ORG-ID/REPO@REPO-ID:environment:production`); copy the form the repository actually uses.

## Sample: OIDC deploy job

```yaml
# GitHub Actions + AWS. Action SHA verified 2026-12.
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    permissions:
      id-token: write      # on this job only
      contents: read
    steps:
      - uses: aws-actions/configure-aws-credentials@789683517d297d8e6dae7a179e3ab5483a61a739 # v6.3.3
        with:
          role-to-assume: arn:aws:iam::123456789012:role/deploy
          aws-region: us-east-1
```

## Deploy automation

Code and configuration reach production through the pipeline, not SSH sessions or dashboard edits,
which leave nothing to review or roll back. Extend the mechanism the repo already has.

- When CI produces the artifact, deploy that artifact; a rebuild in the deploy step ships something
  that did not run the gates. A platform that builds from Git itself is normal (see
  `build-release.md`); hold its release on CI as above.
- A production approval the team requires is enforced and recorded by the deploy workflow (a
  protected environment with required reviewers; plan limits above). One that exists only in chat or
  a runbook does not count.
- Serialize production deploys with a `concurrency` group so two runs cannot interleave.

## Sample: deploy job

```yaml
# GitHub Actions + Fly.io. The build job ran after the gates and pushed this tag
# (flyctl deploy --build-only --push --image-label sha-<commit>). SHAs verified 2026-12.
# The setup action installs `flyctl` only: the `fly` alias comes from Homebrew and the install script.
jobs:
  deploy:
    needs: [build]
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production
    concurrency: production
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: superfly/flyctl-actions/setup-flyctl@bbcd1a56a152a17ba6a0f72011ea586b7364cbaa # master
        with:
          version: 0.5.42 # your pinned release (current 2026-12); unset installs the latest
      - run: flyctl deploy --image registry.fly.io/my-app:sha-${{ github.sha }}
        env:
          FLY_API_TOKEN: ${{ secrets.FLY_API_TOKEN }}
```

## Migrations in the release sequence

Schema changes reach production through the reviewed migration runner, not ad hoc SQL. Whatever
triggers it, a migration:

- runs once per release (not on every instance at boot);
- runs only after that release's artifact has built and cleared the gates, even when the migration
  is dispatched separately;
- finishes before new code receives traffic;
- works with the code still running, so additions ship before removals and rollback stays safe
  (expand/contract: `craft-db` → `migrations.md`);
- stops the release when it fails.

An automatic step in the deploy job or the platform's pre-deploy hook is fine when all five hold. A
failed migration can leave a partial schema (MySQL has no transactional DDL;
`CREATE INDEX CONCURRENTLY` can leave an invalid index), so check the state before retrying.

**For a project that adopted `craft-db`'s `postgres-standard.md`:** a human or a manually dispatched
job runs `db:migrate` on `DATABASE_URL_DIRECT` with the migration role, staging first. It does not
run from a platform build, app boot or ordinary quality CI. When migrations are applied separately
like this, the deploy checks for the schema version it needs and stops if it is missing.

## Rollback: one step per deploy path

Write the rollback step next to the deploy step and try it once. Roll back first and diagnose
afterwards: a fix pushed onto a broken release leaves users broken while you debug. Keep a place to
tell users what is happening (a hosted status page is enough).

| Deploy path | Rollback, and what bites afterwards (verified 2026-12) |
| --- | --- |
| Vercel | `vercel rollback` or Instant Rollback. New pushes then stay off production until a deployment is promoted (`vercel promote`). Hobby can go back one only. |
| Render | Deploys page → **Rollback**. This turns autodeploy off; turn it back on after the fix. |
| Railway | Deployments → the earlier deploy → Rollback. Limited by the plan's retention. |
| Fly.io | `fly releases --image`, then `fly deploy --image <ref>`. Config and secrets are not reverted. |
| Cloudflare Workers | `wrangler rollback`. Restores code and config, not KV, D1 or R2 data. |
| Netlify | Publish an earlier deploy, then lock auto publishing, or the next push replaces it. |
| App builders and other hosts | Find the host's own restore action, write it down, try it once. |
| Containers (ECS, Cloud Run, Kubernetes) | Point at the previous image digest or revision. |
| Terraform, Pulumi | Revert the IaC commit and re-apply. Do not restore an old state file: the cloud does not change, and the tool forgets or misreads live resources. |
| CDK | Revert the commit and `cdk deploy`. |

Code rollback is only safe if the migration that shipped with the release still works with the old
code.

## Post-deploy verification

The pipeline or platform checks the release before calling it done:

1. One real URL returns the expected content and one critical path succeeds. A long-lived service
   also waits for its health and readiness probes (`runtime-health.md`). A failure halts the
   rollout before traffic ramps and rolls back.
2. The deploy step emits a marker (commit SHA, environment, time), so a spike lines up with a
   release.
3. Add an automatic error-rate gate only when traffic is high enough for a baseline and the platform
   can hold or shift traffic. The marker tooling and the window's thresholds are in
   `craft-observability` → `slo-alerts.md`, "Deploy markers and the post-deploy window".

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Checks run only on deploy, or are advisory | Run on pull requests and mark required |
| Green or skipped gate whose command did not run | Fix the trigger, `if:` or pipe; fail closed |
| Third-party action on a tag, no lockfile | Lockfile or full commit SHA |
| No `permissions:` block | Read-only at the top, raise per job |
| `pull_request_target` or `workflow_run` running PR code | Use `pull_request`, without secrets |
| Stored long-lived cloud key | OIDC with a scoped trust policy |
| Deploy step rebuilds what CI already built | Deploy the gated artifact |
| Manual production edits | Route through the pipeline |
| No written rollback | Add it beside the deploy step |
| No check of the released app | One URL and one critical path, automated |
