# Supply Chain

Every package you install and every CI action you use runs with your app's privileges: your secrets,
your network, your users' data. **Lock what you install, scan it, wait before taking new releases, and
guard the pipeline.**

> **Scope split.** This file owns dependency and pipeline *security*. Bundle weight is
> `craft-frontend` → `performance.md`. Pipeline structure and deploy steps are `craft-infra` →
> `ci-cd.md`.

Offline with no lockfile, the advisory check is a skipped check,
not an `inferred` finding.

---

## Contents

- [Lock and install](#lock-and-install)
- [Framework security advisories](#framework-security-advisories)
- [Scan in CI](#scan-in-ci)
- [Triage](#triage)
- [New releases and install scripts](#new-releases-and-install-scripts)
- [A package you use was compromised](#a-package-you-use-was-compromised)
- [The CI pipeline](#the-ci-pipeline)
- [Adding a dependency](#adding-a-dependency)
- [License risk](#license-risk)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Lock and install

- **An application commits its lockfile.** A `^` or `~` range with a committed lockfile is not a
  finding: the lockfile pins the real install. Flag a missing or ignored lockfile (🟡; a single-file
  function without one is 🟢), and `latest`, `*` or `next` as a version. With no lockfile
  and the advisory page open, judge an advisory by the range: if any version it allows is affected,
  report it `inferred` and say the installed
  version is unknown.
- **CI installs from the lockfile and fails if it cannot satisfy the manifest:** `npm ci`, `pnpm install
  --frozen-lockfile`, `yarn install --immutable` (Yarn 1: `--frozen-lockfile`), `uv sync --locked`.
- **Published libraries are different:** they keep ranges, because their lockfile doesn't bind
  consumers.
- **Two lockfiles from different managers** means nobody knows which tree ships. Keep one.
- **Python:** a `requirements.txt` without exact versions is a missing lockfile.
- Installs come from the expected registry (check `.npmrc` for overrides), and internal packages sit in
  a scope you own, so nobody can publish the same name publicly.

---

## Framework security advisories

A web framework on an old patch is often the most serious exposure in a small app, because attackers
scan for it. React Server Components and Next.js have had repeated advisories since December 2025,
including critical remote code execution that needs no login (verified 2026-12).

1. **Read the installed version from the lockfile,** not the range in the manifest: the framework
   (`next`, `react-router`, `astro`, `nuxt`, `@sveltejs/kit`, `fastapi`, `django`), `react`, and any
   `react-server-dom-*` package. An app can be affected without defining a Server Action, if its
   framework supports Server Components. A React app with no server is not.
2. **Compare it with the vendor's own list, opened today.** Every new month can add one, so don't rely
   on memory or on a version named in any document, this one included:
   - Next.js: `https://github.com/vercel/next.js/security/advisories`
   - React: `https://github.com/facebook/react/security/advisories`
   - Others: the "Security" tab of the framework's GitHub repository.
3. **Check that the release line still gets fixes** (Next.js: `https://nextjs.org/support-policy`). An
   unsupported major gets no patch for the next advisory: 🟡 by itself.
4. **Rate by the advisory and by use.** 🔴 when it allows code execution, login bypass or data
   disclosure and the app has the affected feature. Otherwise 🟡. A host's firewall rule is a stopgap,
   not the fix.
5. **Fix** with the smallest upgrade that reaches a patched release in the same line, then redeploy: the
   running build stays vulnerable until then. Set `**Deployment-state:**` accordingly.

If the page can't be opened, that is a skipped check, not a finding: record the exact version and the
link in `plan.md`, or in the reply under "Skipped checks" when there is none.

---

## Scan in CI

- **One scanner on every pull request, against the lockfile, that can fail the build.** Use what is
  there. Otherwise default to the package manager's own audit (`npm audit --audit-level=high`) with
  Dependabot alerts on; osv-scanner or `pip-audit` for Python lockfiles. A scan that only prints does
  not count.
- **Keep the advisory data current;** a cached database stays green while new advisories appear. If the
  main scan skips development dependencies, scan them separately: build tools run beside CI's secrets.
- Scan container base images too, if the project ships images.
- **In an audit,** run the project's own scanner if dependencies resolve. If the user says the code, or
  a change under review (a contributor's pull request or branch), is not theirs, ask before running anything
  from it, config files included. `pip-audit -r` has pip resolve the packages, which can run their build
  code: add `--disable-pip` with `--no-deps` (every version pinned) or a hashed file, or read
  a `pylock.toml` with `--locked`. A scanner sends the dependency list to the registry, which is normal for
  a public one. If it can't run (offline), record the command as a skipped check the same way, and don't
  list vulnerabilities from memory.

---

## Triage

- **Critical and high block the merge** unless a written note shows the vulnerable code can't be
  reached. **Moderate and low** get a ticket with an owner and a date.
- **Reachability beats the score.** A critical in a build-only tool can wait only when that note shows
  the flaw can't be reached in CI either: build tools run beside CI's secrets and write what you ship. A
  moderate on the path that handles strangers' input may not wait.
- **No fix available:** force a fixed transitive version, replace the package, or accept the risk in
  writing. Where the override goes: `overrides` in `package.json` (npm), `resolutions` (Yarn),
  `overrides` in `pnpm-workspace.yaml` (pnpm 11+, which ignores the old `pnpm` block in `package.json`;
  verified 2026-12). Confirm in the lockfile that the override took effect, and run the tests.
- **Every suppression names one advisory, a reason, an owner and a review date.** Don't silence the
  scanner globally.

---

## New releases and install scripts

- **Wait before installing new releases.** Hijacked versions of popular packages are usually caught
  within hours, so a delay of a day or more avoids most of them. Check the installed manager's version,
  then its setting (verified 2026-12):
  - pnpm 11+: `minimumReleaseAge`, one day by default, in minutes.
  - npm: `min-release-age`, in days, off by default.
  - Dependabot: `cooldown`, three days by default for version updates since 2026-07 (security updates
    still open at once). Renovate: `minimumReleaseAge`.
- **Don't auto-merge a version younger than the delay.** Auto-merge only patch bumps, behind green CI.
  Make exceptions for an urgent security fix by package name.
- **Install scripts run code on every laptop and CI runner.** Current managers block dependency scripts
  by default and keep an allow-list: npm 12+ (`npm approve-scripts`, saved in `package.json`) and pnpm
  11+ (`allowBuilds` in `pnpm-workspace.yaml`; older pnpm used `onlyBuiltDependencies`, which 11
  ignores). Review what is on the list. On older managers, install with scripts off and allow the few
  that need them.
- **Read the lockfile diff in update pull requests.** That is the real change.

---

## A package you use was compromised

1. **Find the exact version in the lockfile** and in its git history, and compare it with the advisory.
   A range that could have matched is not proof; an install during the bad window may be.
2. **If it was installed, treat that machine or runner as exposed.** From here on, get the owner's yes before
   each change to CI, keys, the repository or the live site. Pause CI and deploys. If the live build
   contains it, roll back to a build from before. From a clean machine, rotate every secret it could read,
   CI and cloud tokens first → `secrets.md`: revoke the old values now, expect an outage, and hold the new
   ones back until step 3 is done.
3. **Look for what it left:** unknown workflow files, new repository secrets or tokens, and packages
   published from your account. Remove it, or it can steal the new secrets too.
4. **Pin a known good version,** delete caches and `node_modules`, reinstall from the lockfile on a clean
   machine or a fresh runner, then add the new secrets, rebuild and redeploy.

---

## The CI pipeline

The pipeline holds deploy keys, so whoever can run code in it owns production. Read
`.github/workflows/*.yml` (or the equivalent):

- **`pull_request_target` that runs the pull request's code is 🔴** on a public repo: any stranger's pull
  request can take the secrets. Installing its dependencies, building, testing, or a tool that loads its
  config from the checkout all count as running. The same applies to `workflow_run` jobs that run artifacts or
  restore caches from untrusted pull requests. A checkout whose files are only read exposes no secret by
  itself: 🟡, because one added build step would.
- **Untrusted text in a script** (`${{ github.event.pull_request.title }}` inside `run:`) lets a title
  or branch name run commands. Hand it over through an `env:` entry and quote it.
- **Pin third-party actions to a full commit SHA, or commit GitHub's workflow lockfile,** which pins them
  for you except calls to reusable workflows (`craft-infra` → `ci-cd.md`). Tags can be moved to malicious
  code. GitHub's own `actions/*`, and a container image on a full version tag, are not findings.
- **`permissions:` is read-only at the top** and widened per job. Broader is 🟡 in a job that holds
  secrets, deploys or runs pull-request code, else 🟢.
- **Replace stored deploy and publish tokens with short-lived OIDC** where the provider supports it.
- **Publishing your own packages:** turn on provenance in CI (npm: `--provenance`), so consumers can
  verify where each was built. Prefer dependencies that publish it.

Craft-security emits these; `craft-infra` owns the workflow's shape. **Provenance proves origin, not
safety:** a hijacked pipeline produces valid provenance too.

---

## Adding a dependency

- **Confirm the exact name exists and is the right project,** above all when an AI suggested it: check
  the repository link, the age and the downloads. Invented and look-alike names get registered by
  attackers.
- **Prefer a maintained package with more than one maintainer,** and skip one that saves a few lines.
- An SBOM is worth producing when a customer or auditor asks for one. Until then, the lockfile and the
  scanner answer the same question.

---

## License risk

Reported as exposure to resolve, never as a legal conclusion.

- **List the licenses:** `pnpm licenses list`, `yarn licenses list` (Yarn 1), or a report tool the
  project already has. These need installed dependencies. In a read-only audit, use the `license`
  fields in `package-lock.json` if present; otherwise record the item as skipped with the reason.
- **AGPL is the one that can reach a hosted product.** If you *modify* an AGPL program and let users
  interact with it over a network, its section 13 requires offering them the source. Whether linking an
  unmodified AGPL library into your own server counts is a question for a lawyer.
- **GPL and AGPL both matter when you ship the code to someone,** modified or not: a mobile or desktop app,
  a binary, a browser bundle. GPL used only on your own server is usually lower risk.
- MIT, Apache-2.0, BSD and ISC ask little: ship their license text and notices with the code. Apache-2.0
  also wants files you changed marked as changed.
- **On a hit:** replace the package, isolate it as a separate service, or get advice.

---

## Quick-reject checklist

Flag with `file:line` and the fix:

| Pattern | Fix |
| --- | --- |
| Application with no committed lockfile | Commit it; frozen install in CI |
| `latest`, `*` or `next` as a version | A real range plus the lockfile |
| CI runs a plain `npm install` | `npm ci` or the manager's frozen mode |
| Framework below a patched release | Upgrade within the line; redeploy |
| Framework major no longer supported | Plan the upgrade |
| No scanner, or one that can't fail the build | Make one a required check |
| Suppression with no reason, owner or date | Add them; scope to one advisory |
| Override in a place the installed manager ignores | Move it; confirm in the lockfile |
| New versions installed or auto-merged on release day | Set a minimum release age |
| `pull_request_target` runs pull-request code | Use `pull_request`; keep secrets out of it |
| Third-party action pinned by tag, with no workflow lockfile covering it | Full commit SHA, or the lockfile |
| Workflow with write permissions by default | Read-only at the top; widen per job |
| AGPL in server code, or AGPL or GPL in shipped code, with no plan | List licenses as above; replace, isolate or get advice |
