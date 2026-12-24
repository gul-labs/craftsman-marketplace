# Observability Findings — root

> Generated: 2026-12-14 · commit a1bec8f · driven by craft-observability · scope: root

## root-OBS-001 · severity 🟡 · status open
**What breaks (plain language):** When the app throws an error for a real user, nobody finds out — it
fails silently and you only hear about it if a customer complains. For an app handling invoices, that's
flying blind.
**Technical:** No error tracking wired (no `@sentry/*` dependency, no `instrumentation.ts`); unhandled
exceptions and promise rejections go uncaptured. Project-wide.
**Fix:** Add Sentry: capture unhandled errors + rejections, scrub PII in `beforeSend`, tag events with
release + environment, set a deliberate `tracesSampleRate`. See craft-observability → `sentry.md`.
**Fingerprint:** `scope=root · domain=observability · class=no-error-tracking · resource=app-wide`
**Last-checked:** 2026-12-14 · a1bec8f
