# Infrastructure as Code

Settings that exist only in a dashboard cannot be reviewed, diffed or rebuilt. Keep them in the
repo, in the simplest form that fits: a platform config file for most apps, Terraform (or OpenTofu)
or Pulumi when there are resources the platform file cannot express (networks, buckets, IAM, DNS,
shared services). An app that is fine on platform config does not need Terraform. Where a host has
no config file, write down the settings needed to rebuild it.

## Contents

- [Platform quickstarts](#platform-quickstarts)
- [State backends](#state-backends)
- [Sample: S3 state backend](#sample-s3-state-backend)
- [Plan and apply in CI](#plan-and-apply-in-ci)
- [Sample: Terraform workflow](#sample-terraform-workflow)
- [Quick-reject checklist](#quick-reject-checklist)

## Platform quickstarts

Extend the file the repo already has. Secret values go in the platform's secret store, never in
these files, because they end up in git history. Shapes verified 2026-12; check the vendor's
reference before adding a field. Health paths are probes from `runtime-health.md`.

```toml
# fly.toml — Fly.io
app            = "my-app"
primary_region = "lax"

[http_service]
  internal_port        = 8080
  force_https          = true
  auto_stop_machines   = "stop"     # "off" | "stop" | "suspend"
  auto_start_machines  = true
  min_machines_running = 0          # 1 or more for always-on

  [[http_service.checks]]           # a failing check here stops traffic to the machine
    grace_period = "5s"
    interval     = "15s"
    method       = "GET"
    path         = "/health/live"
    timeout      = "2s"
```

Set secrets with `fly secrets set`. Top-level `[checks]` report health but do not change routing.

```yaml
# render.yaml — Render Blueprint
services:
  - type: web
    name: my-app
    runtime: node
    region: oregon
    buildCommand: npm ci && npm run build
    startCommand: node dist/server.js
    healthCheckPath: /health/live
    autoDeployTrigger: checksPass     # hold deploys until CI succeeds
    envVars:
      - key: DATABASE_URL
        sync: false                   # entered in the dashboard; prompted only at first creation
```

```toml
# railway.toml — Railway
[build]
  builder      = "RAILPACK"           # default; a Dockerfile is used automatically when present
  buildCommand = "npm ci && npm run build"

[deploy]
  startCommand      = "node dist/server.js"
  healthcheckPath   = "/health/live"
  restartPolicyType = "ON_FAILURE"
```

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "nextjs",
  "installCommand": "npm ci",
  "buildCommand": "npm run build"
}
```

That is `vercel.json`; variables are set per environment in project settings. Set a route's time
limit in the route file (`export const maxDuration = 60`), not with a `functions` glob that may
match nothing. The default is 300 s; lower it only for routes that should fail fast.

```jsonc
// wrangler.jsonc — Cloudflare Workers
{
  "name": "my-app",
  "main": "src/index.ts",
  "compatibility_date": "2026-12-01",
  "compatibility_flags": ["nodejs_compat"],
  "observability": { "enabled": true }
}
```

Secrets go in with `wrangler secret put` (which deploys a new version at once), never in `vars`.

## State backends

Terraform and Pulumi record what they manage in a state file. It can hold secrets, and losing it
means losing track of live resources. Keep it remote, encrypted, versioned and locked; never commit
it.

A `dynamodb_table` lock still works in existing setups. Terraform has deprecated it; OpenTofu
supports both. Migrate by enabling both for a while, then removing the table. HCP Terraform is the
managed alternative.

Pulumi Cloud is the default for Pulumi. Self-managed backends (`pulumi login s3://bucket`) lock with
a file in the same bucket; no DynamoDB table is involved. Clear a stale lock with `pulumi cancel`
only after confirming no update is running.

## Sample: S3 state backend

```hcl
# Terraform >= 1.11 (or OpenTofu >= 1.10), S3 backend with native locking
terraform {
  backend "s3" {
    bucket       = "my-app-tf-state"
    key          = "infra/terraform.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }
}
```

## Plan and apply in CI

A plan shows what will be created, changed or destroyed before it happens. Apply only from `main`,
and apply the saved plan file so that what runs is what was shown.

`terraform plan` changes no resources, but it **runs provider and data-source code with the job's
credentials**, so a pull request can use it to steal them, and the state it reads can hold production
secrets. Give plans a read-only cloud role (it still needs to write the state lock), give fork pull
requests no credentials, and treat the plan file and its output as sensitive: the file stores secrets
in cleartext. A plan on a branch pull request exposes all of that to anyone who can push a branch, so
the sample below only validates there, with no credentials.

The plan that gets applied is made on `main`, and a person reads it before it runs. An environment
approval can enforce this, but required reviewers are not available on private repositories on GitHub
Free, Pro or Team (`ci-cd.md`). In the sample the push to `main` only plans, and a person starts the
apply by hand with the id of the run whose plan they read and the checksum shown under that plan (a
re-run keeps the id but makes a new plan). The cloud trust policies matter as much as
the workflow, because a branch can edit its own copy of the file: let `tf-plan` be assumed only from
`ref:refs/heads/main`, and `tf-apply` only from `environment:production`, an environment limited to
`main` (`ci-cd.md`).

Everyone with read access to the repo can download a workflow artifact, private repo or not, and the
plan file holds the values in state. The sample therefore suits only a private repo whose every reader
may see production secrets. Otherwise, and always on a public repo, do not upload the plan: keep it in
a bucket only the reviewers and the apply job can read, or run plans in HCP Terraform. A plan that
destroys a production resource needs a person's explicit yes. For Pulumi, `pulumi preview` and
`pulumi up` take the same places.

## Sample: Terraform workflow

```yaml
# GitHub Actions + Terraform >= 1.11, AWS. Action SHAs verified 2026-12.
# File: .github/workflows/terraform.yml (the apply job checks this path)
# Only for a private repository whose every reader may see the secrets in Terraform state: all of them
# can download the plan file and read the job summary.
name: terraform
on:
  pull_request:
    paths: ["terraform/**"]
  push:
    branches: [main]
    paths: ["terraform/**"]
  workflow_dispatch:        # the only way to apply
    inputs:
      plan_run_id:
        description: Id of the push run on main whose plan you have read
        required: true
        type: string
      plan_sha256:
        description: The tfplan checksum shown in that run's summary
        required: true
        type: string
permissions:
  contents: read
jobs:
  validate:                 # runs pull-request code, so it gets no cloud credentials
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: terraform
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: hashicorp/setup-terraform@dfe3c3f87815947d99a8997f908cb6525fc44e9e # v4.0.1
        with:
          terraform_version: 1.17.3
      - run: terraform init -backend=false
      - run: terraform validate

  plan:
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write
    defaults:
      run:
        working-directory: terraform
        shell: bash         # adds pipefail, so a failed plan fails the step
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: aws-actions/configure-aws-credentials@789683517d297d8e6dae7a179e3ab5483a61a739 # v6.3.3
        with:
          role-to-assume: arn:aws:iam::123456789012:role/tf-plan
          aws-region: us-east-1
      - uses: hashicorp/setup-terraform@dfe3c3f87815947d99a8997f908cb6525fc44e9e # v4.0.1
        with:
          terraform_version: 1.17.3 # your exact release, the same in plan and apply; unset installs the latest
          terraform_wrapper: false
      - run: terraform init
      # The summary is Markdown: unindented, `+ create` and `- destroy` both render as plain bullets.
      # Four spaces make it one code block. A failed plan still fails the step.
      - run: terraform plan -out=tfplan -no-color | sed 's/^/    /' | tee -a "$GITHUB_STEP_SUMMARY"
      - run: sha256sum tfplan | tee -a "$GITHUB_STEP_SUMMARY"
      - if: github.event.repository.private
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: tfplan
          path: terraform/tfplan
          retention-days: 1

  apply:
    if: github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production
    concurrency: terraform-production
    permissions:
      actions: read         # to fetch the plan from the push run
      contents: read
      id-token: write
    defaults:
      run:
        working-directory: terraform
        shell: bash
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
      - name: Accept only a successful push run of this workflow on main
        env:
          GH_TOKEN: ${{ github.token }}
          RUN_ID: ${{ inputs.plan_run_id }}
        run: |
          [[ "$RUN_ID" =~ ^[0-9]+$ ]] || exit 1
          run=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$RUN_ID" \
            --jq '"\(.path) \(.event) \(.head_branch) \(.conclusion) \(.head_sha)"')
          echo "$run"
          sha=${run##* }
          [[ "$run" == ".github/workflows/terraform.yml push main success $sha" ]] || exit 1
          git merge-base --is-ancestor "$sha" HEAD || exit 1   # a tag can also be called main
          git checkout --quiet "$sha"   # the files that plan was made from
      - uses: aws-actions/configure-aws-credentials@789683517d297d8e6dae7a179e3ab5483a61a739 # v6.3.3
        with:
          role-to-assume: arn:aws:iam::123456789012:role/tf-apply
          aws-region: us-east-1
      - uses: hashicorp/setup-terraform@dfe3c3f87815947d99a8997f908cb6525fc44e9e # v4.0.1
        with:
          terraform_version: 1.17.3 # the plan job's release: another one can refuse the saved plan
      - run: terraform init
      - uses: actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2
        with:
          name: tfplan
          path: terraform/
          run-id: ${{ inputs.plan_run_id }}
          github-token: ${{ github.token }}
      - name: Refuse any plan but the one that was read
        env:
          PLAN_SHA256: ${{ inputs.plan_sha256 }}
        run: |
          [[ "$(sha256sum tfplan)" == "$PLAN_SHA256  tfplan" ]] || exit 1
      - run: terraform apply tfplan   # refused as stale if the state changed after the plan
```

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Settings only in a dashboard | Add the platform config file, or a written list of the settings |
| State local or committed | Remote backend with versioning and locking |
| Shared state with no lock | `use_lockfile = true`, or the backend's own lock |
| Apply from a branch or a laptop against production | Apply from CI on `main` |
| Apply without a reviewed plan | A person reads the plan made on `main`, then applies that file |
| Plan job with write credentials, or credentials on fork pull requests | Read-only role; no credentials for forks |
| Secret values in `fly.toml`, `render.yaml`, `wrangler.jsonc`, `.tf` | Remove, rotate, use the secret store |
