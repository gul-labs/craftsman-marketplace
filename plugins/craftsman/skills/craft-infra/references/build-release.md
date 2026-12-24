# Build and Release

A build should be repeatable from the lockfile, identifiable after it ships, and releasable by
anyone on the team without calling the one person who knows how.

Pipeline jobs and rollback steps are in `ci-cd.md`; the variable schema is in `config.md`; lockfile
integrity and provenance belong to `craft-security` → `supply-chain.md`; sourcemap upload and
release naming in the error tracker belong to `craft-observability` → `sentry.md`.

## Contents

- [Repeatable builds](#repeatable-builds)
- [Who builds the artifact](#who-builds-the-artifact)
- [Container images](#container-images)
- [Sample: Dockerfile](#sample-dockerfile)
- [Environments and staging](#environments-and-staging)
- [The release process](#the-release-process)
- [Quick-reject checklist](#quick-reject-checklist)

## Repeatable builds

- **Committed lockfile, frozen install** in CI and on the host: `npm ci`,
  `pnpm install --frozen-lockfile`, `yarn install --immutable` (Yarn 1: `--frozen-lockfile`),
  `uv sync --locked`, or the equivalent. A re-resolving install can ship code nobody tested.
- **Runtime pinned** in the file the repo already uses (`.nvmrc`, `.node-version`,
  `.python-version`, `.tool-versions`, the Dockerfile base image), and read from it by CI
  (`node-version-file`). `package.json` `engines` only warns by default, so it is not a pin, though
  some hosts read it to choose a version.
- **Runtime still supported.** Verified 2026-12: Node 20 and older are past end of life (Node 20
  ended 2026-04-30; Node 22 ends 2027-04-30). Check the runtime's own schedule for others.
- **Build tools are dependencies** in the manifest, not whatever the runner has installed.
- **Production mode.** Check `NODE_ENV` in the build environment: `vite build` and `next build` default
  to production, but an inherited `NODE_ENV=development` changes that. Vite then builds development
  code; Next.js fails the build unless `experimental.allowDevelopmentBuild` is on (verified 2026-12;
  check the pinned version's docs). A custom build script may set no mode at all.
- **Record what built each release:** runtime, OS and key tool versions, in the build log or an
  artifact, so runner drift is visible.

## Who builds the artifact

| Setup | Expectation |
| --- | --- |
| A platform builds from Git (Vercel, Netlify, Render, Railway, Cloudflare, app builders) | One build per environment is normal. Check that it installs from the lockfile, waits for CI (`ci-cd.md`), and that the deployment can be traced to a commit. |
| CI builds a container or bundle and ships it | Build once, then promote that same artifact to production (through staging where one exists). A rebuild per environment ships a different artifact from the one tested, unless each build runs the same gates. |

Browser variables inlined at build time (`NEXT_PUBLIC_*`, `VITE_*`) force a build per environment
unless the app reads public config at runtime. That is fine when each build goes through the gates.
Server-side values are injected at runtime, so one image can serve every environment.

Static assets cached long-term as `immutable` need a content hash in the filename, or returning users
keep old JavaScript after a release or rollback.

For an artifact you manage, tag it with the full commit SHA (`sha-<commit>`), deploy by that tag or
by digest (`image@sha256:…`), keep at least the last three production artifacts for rollback
(Craftsman starting default), and make registry tags immutable where the registry supports it (ECR,
Artifact Registry). A moving tag such as `latest` cannot say what ran.

## Container images

- **Multi-stage build**, so compilers and dev dependencies stay out of the final image.
- **Run as a non-root `USER`.**
- **`.dockerignore` excludes `.git`, local env files, keys and `node_modules`.** Without it,
  `COPY . .` puts the developer's `.env` inside the image, readable by anyone who pulls it.
- **No secrets in `ARG`, `ENV` or copied files.** They stay in the image and its history. A secret
  needed during the build uses a mount: `RUN --mount=type=secret,id=npm_token …`.
- **Pin the base image** to a version tag at least (`node:24-slim`; never `latest` or untagged). A
  digest that Dependabot or Renovate keeps current is stronger; a missing digest is not an audit finding.

Start the server as the container's process (not through `npm start`), so it receives SIGTERM.

## Sample: Dockerfile

```dockerfile
# Dockerfile — Node 24, npm, compiled to dist/. Add @sha256:<digest> to each FROM.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "dist/server.js"]
```

## Environments and staging

Somewhere other than production has to exist for trying a change. A preview deployment with its own
database counts. Check that it matches production where it matters: same platform and runtime
version, same variable names, same migrations applied, and no production data store or live payment
keys. A preview pointed at the production database is production.

In an audit, a missing preview or staging is not a finding before launch, or where the repo's docs
defer it to a named later point. It is never above 🟢 unless a release already broke production for
want of one.

Where one artifact is promoted through staging, it reaches production only after a smoke test or an
approval there. A staging deploy nobody checks leaves production as the first real test.

## The release process

- **Written down** in the README or `RELEASING.md`: how a release starts, what runs, how to watch
  it, what "done" looks like, and the rollback step.
- **One action** for the normal path (merge to `main`, or push a tag).
- **Traceable:** the running app and the error tracker know the commit SHA or version.
- **Releasing is separate from deploying** where the team needs it (tags, promotion, flags), so
  traffic can move without building anything new.
- **The rollback window stays open:** a release does not both drop something in the schema and
  remove the code's last use of it (`craft-db` → `migrations.md`).

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| CI or host re-resolves dependencies | Frozen install from the committed lockfile |
| Runtime unpinned, or pinned only in `engines` | Add a version file or pinned base image |
| Runtime past end of life | Move to a supported release |
| Container rebuilt for each environment | Build once, promote by SHA or digest |
| Only a `latest` or branch tag | Add the SHA tag and deploy by it |
| No `.dockerignore`, or a secret in `ARG`/`ENV` | Exclude local files; use secret mounts; rotate what leaked |
| Container runs as root | Add a non-root `USER` |
| Release steps only in someone's head | Write them down |
