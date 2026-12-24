# Browser monitoring: errors, replay, analytics, Web Vitals

Server monitoring cannot see what happens in the visitor's browser. Browser SDKs can, and they can also
see everything the visitor types and reads. **Start with errors. Add replay or analytics only for a
question someone will act on, start them after the consent state is read, and mask by default.**

> **Scope split.** This file owns browser and Next.js Sentry setup, replay and analytics SDK settings,
> and Web Vitals collection. Server init and `dataCollection` are in `sentry.md`. How a script is held
> back until consent is `craft-frontend`. Whether consent is legally needed, and what the privacy policy
> must say, is `craft-compliance`. Fixing a slow page is `craft-frontend`.

## Contents

- [React init](#react-init)
- [Next.js files](#nextjs-files)
- [Next.js sample files](#nextjs-sample-files)
- [Error boundaries](#error-boundaries)
- [Start after the consent state is read](#start-after-the-consent-state-is-read)
- [Consent-gated init samples](#consent-gated-init-samples)
- [What each tool records](#what-each-tool-records)
- [Core Web Vitals](#core-web-vitals)
- [Quick-reject checklist](#quick-reject-checklist)

---

## React init

Use the SDK that is already installed. `@sentry/nextjs` covers the browser too, so do not add
`@sentry/react` beside it.

```ts
// sentry.client.ts: @sentry/react 11, imported first in the client entry
import * as Sentry from '@sentry/react';
import { clientConfig } from './config.client'; // validated, browser-safe values only
import { maskUrls } from './safe-path';          // logging.md, "Sample: pino-http mapping"
import { scrubEvent } from './scrub';            // sentry.md, with its type imports from this package

// A string target matches anywhere in a URL (also lookalike hosts and query strings), so anchor it and
// escape every regex metacharacter: unescaped, the brackets of an IPv6 origin become a character class.
const apiOrigin = new URL(clientConfig.apiOrigin).origin;
const apiTarget = new RegExp(`^${apiOrigin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/`);

Sentry.init({
  dsn: clientConfig.sentryDsn,          // public by design
  environment: clientConfig.appEnv,
  release: clientConfig.release,
  tracesSampleRate: 0.1,
  // Errors only at load. Tracing and Web Vitals are RUM: onAnalyticsConsent below adds them. The session
  // ping (a session id and the user agent on every page load, for crash-free rates) is removed for the same reason.
  integrations: (defaults) => defaults.filter((integration) => integration.name !== 'BrowserSession'),
  replaysSessionSampleRate: 0, replaysOnErrorSampleRate: 1.0, // read when replay is added, after consent
  // Sends sentry-trace and baggage to matching URLs only. A plain OpenTelemetry backend needs
  // propagateTraceparent: true as well, and CORS that allows the traceparent header.
  tracePropagationTargets: [apiTarget],
  dataCollection: { userInfo: false, cookies: false, httpBodies: [], urlQueryParams: false },
  beforeSend: scrubEvent,   // the page URL can hold a reset or invite token
  beforeSendSpan: maskUrls, // and so can a span's
});
```

Replay is left out on purpose. It is a separate decision, below. Where the project has no consent banner,
`integrations` can return `[...defaults, Sentry.browserTracingIntegration()]` instead, which keeps the session ping.

OpenTelemetry's own browser instrumentation is marked "experimental and mostly unspecified" in its
docs (verified 2026-12), so do not propose it as the default for a web app.

---

## Next.js files

A Next.js App Router app on 15.3 or later needs all of these. Each missing file costs what its row says, most often a class of error that
never arrives. Read the installed version first: before 15.3 the browser init may sit in
`sentry.client.config.ts`, and `onRequestError` does not exist before 15. An init that works from another
file is not a finding.

| File | Purpose | If missing |
| --- | --- | --- |
| `instrumentation-client.ts` | Browser init, and navigation spans | No browser errors |
| `sentry.server.config.ts` | Server init | No server errors |
| `instrumentation.ts` | Loads the server config and exports `onRequestError` | No file: no server init, so no server errors. File without the `onRequestError` export: errors in server components and route handlers are lost on a Turbopack build (tested on Next 16.5); a Next 15.5 webpack build with `withSentryConfig` still captured them |
| `app/global-error.tsx` | Reports errors in the root layout | The user sees Next's default error page. An error a client component throws in the root layout still arrives through the SDK's window handler (tested on Next 16.5 and 15.5); one thrown on the server there was not tested |
| `sentry.edge.config.ts` | Edge init | Matters only with edge routes or `middleware.ts` on edge |
| `next.config.ts` | `withSentryConfig` | No sourcemaps |

On v11, client sourcemaps are removed after upload by default and the release is detected from git. The
upload needs Sentry's auth token in the CI secret store. Options such as `autoInstrumentServerFunctions`
moved under `webpack: { ... }`. An `error.tsx` that renders a fallback also swallows the error unless it
calls `captureException` in the same way.

---

## Next.js sample files

```ts
// instrumentation.ts: Next.js 15+, @sentry/nextjs 11
import * as Sentry from '@sentry/nextjs';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') await import('./sentry.server.config');
}
export const onRequestError = Sentry.captureRequestError;
```

```ts
// instrumentation-client.ts: same init options as "React init", plus this one, because @sentry/nextjs
// turns browser tracing on by default:
//   integrations: (defaults) => defaults.filter((i) => i.name !== 'BrowserTracing' && i.name !== 'BrowserSession'),
// in place of the `integrations` line there.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
```

```tsx
// app/global-error.tsx: Next.js 15+
'use client';
import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => { Sentry.captureException(error); }, [error]);
  return (
    <html lang="en"><body><h1>Something went wrong</h1><p>Please reload the page.</p></body></html>
  );
}
```

```ts
// next.config.ts: @sentry/nextjs 11 (v10 and earlier import from '@sentry/nextjs')
import { withSentryConfig } from '@sentry/nextjs/config';

export default withSentryConfig(nextConfig, {
  org: 'your-org',
  project: 'your-project',
  silent: !process.env.CI,
});
```

---

## Error boundaries

Wrap the React tree so that a render error shows a fallback and is reported with its component stack.
`Sentry.ErrorBoundary` reports by itself, so do not capture again in `onError`. Add a second boundary
around checkout, sign-in and similar flows, tagged so they can be filtered:

```tsx
// @sentry/react
<Sentry.ErrorBoundary
  fallback={<CheckoutErrorFallback />}
  beforeCapture={(scope) => scope.setTag('flow', 'checkout')}
>
  <CheckoutFlow />
</Sentry.ErrorBoundary>
```

---

## Start after the consent state is read

If the project has a consent banner, replay, analytics and RUM wait until the stored choice has been
read, and start only when it allows them. Starting first and stopping later has already sent data.

- **A vendor's "consent mode" may only control cookies.** Clarity keeps recording without cookies until
  consent arrives, so load its script after the choice if nothing should be sent before it.
- **How to check:** find the init call or script tag and trace what runs before it. If the app can run,
  open it in a clean profile and watch the network before touching the banner. If it cannot run, decide
  from the code and mark the finding `**Confidence:** inferred`.
- **No banner at all** is not a finding here. Name it for `craft-compliance`.
- **Error tracking** with replay off and `dataCollection` restricted usually starts at load. Whether it
  may do so is also a question for `craft-compliance`.

---

## Consent-gated init samples

A recording keeps whatever the page shows, so masking is a backstop: the dependable control is not to record
the routes and states that show or carry a secret.

```ts
// @sentry/react 11: call onAnalyticsConsent from the consent handler and, for a stored "yes", at startup.
// init sets replaysSessionSampleRate: 0 and replaysOnErrorSampleRate: 1.0, without the integration.
// Not recorded: a page whose URL, or any URL inside it, has a route in NO_REPLAY, a name in TOKEN_IN_URL,
// `user:password@`, a long random segment, or text that cannot be decoded.
// Still recorded: a short token on a route that is not listed, a token of any length under a parameter
// name that is not listed (it reads like a click id, so add the name to TOKEN_IN_URL), a screen named only in a parameter (`?view=checkout`), `data-*`, `id`, `class` and `name` attributes,
// stylesheet text, some URLs in inline styles, the value of `<input type="reset">`. The dependable control is
// NO_REPLAY: name every route that shows a secret. A route whose URL carries one goes in TOKEN_PATH
// (`safe-path.ts`) as well, with its whole prefix (`checkout/pay`): the next page's recording and spans name
// the page it came from.
const NO_REPLAY = /(^|[^\w=-])(reset-password|verify-email|invite|sign-in|checkout)/i; // also /en/invite, #invite
// A sign-in callback, for example. The recording hook does not see the page URL, so add your own parameter names. Matching
// too much is the safe side: a landing page with `promo_code=` is not recorded, and PostHog does not start there.
const TOKEN_IN_URL = /[?&#;][^?&#;=]*((token|ticket|secret|signature|password|otp|jwt|session)[^&=]*|(code|key|sig)\]?)=/i;
// Links and labels can hold a token or a name. PostHog's replay then shows no images, and a stylesheet from
// another origin may be missing.
const HIDDEN_ATTRIBUTES = ['href', 'src', 'srcset', 'srcdoc', 'data', 'action', 'formaction', 'content',
  'title', 'placeholder', 'aria-label', 'alt', 'aria-description', 'aria-valuetext', 'download', 'label', 'value',
  'rr_src']; // PostHog's name for a cross-origin frame's URL
let consented = false;

function mustNotRecord(url: string) {
  const { href, origin } = new URL(url, location.href);
  let text = href.replace(origin, ''); // with credentials in it, the address does not match and stays
  for (let round = 0, before = ''; text !== before; round += 1) { // ?next=%2Finvite%2F...: decode to the end
    if (round === 6 || /(:|\/\/).*@/s.test(text)) return true; // before any split: a password can hold `&` or `=`
    before = text;
    try { text = decodeURIComponent(text.replace(/%(?![\da-f]{2})/gi, '%25')); } catch { return true; }
  }
  // Every piece can be a route or a URL of its own: #invite, #!/invite/..., ?next=invite/..., ?u=https://...
  // A value without a slash stays with its name: a long click id (`gclid=`) is not a token.
  return TOKEN_IN_URL.test(text) || text.split(/[?#!&;]|=(?=[^?#!&;]*\/)/).some((piece) =>
    NO_REPLAY.test(piece) || safePath(`/${piece}`) !== `/${piece}`);
}

export function onAnalyticsConsent() {
  consented = true;
  Sentry.addIntegration(Sentry.browserTracingIntegration());
  syncReplay(); // starts PostHog too
}

// Save the "no" first. The reload is what ends tracing, which cannot be removed once added. Switching the
// client off first keeps the page-load trace from leaving as the page unloads (Sentry.close() would send it).
export function onAnalyticsRefusal() {
  if (!consented) return; // nothing was started
  consented = false;
  void Sentry.getReplay()?.stop({ flush: false });
  if (posthog.__loaded) posthog.opt_out_capturing();
  const client = Sentry.getClient();
  if (client) client.getOptions().enabled = false;
  location.reload();
}

// A recording keeps the page and its URL, token included. In a single-page app, call this before every
// navigation with the full next URL (path, query and fragment), and again with no argument once the new page
// has rendered.
export function syncReplay(nextUrl = location.href) {
  if (!consented) return;
  const replay = Sentry.getReplay();
  if (mustNotRecord(location.href) || mustNotRecord(nextUrl)) {
    void replay?.stop({ flush: false });
    if (posthog.__loaded) posthog.stopSessionRecording();
    return;
  }
  // PostHog's feature flag request sends the raw URL and referrer of the page where init ran, and before_send
  // never sees them. So init waits for a page load where both may be recorded.
  if (!posthog.__loaded && !mustNotRecord(document.referrer)) startPostHog(); // next sample
  if (posthog.__loaded) posthog.startSessionRecording();
  if (replay) return replay.startBuffering(); // start() would record every session in full
  // beforeSend never sees a replay event, and its Referer header holds the URL the browser came from, token included.
  // Without `hint` every replay is dropped.
  Sentry.addEventProcessor((event, hint) =>
    (event.type === 'replay_event' ? scrubEvent(event as Sentry.ErrorEvent, hint) : event));
  Sentry.addIntegration(Sentry.replayIntegration({
    maskAllText: true,
    maskAllInputs: true,
    blockAllMedia: true,
    // Replay keeps `href` and `src` whatever maskAttributes says, so links and frames are blocked: they show
    // as empty boxes of the same size.
    block: ['[data-private]', 'a[href]', 'iframe'],
    maskAttributes: HIDDEN_ATTRIBUTES,
    // Replay records console lines and request URLs by itself; beforeSend and beforeSendSpan never see them.
    beforeAddRecordingEvent: (event) => {
      const { payload } = event.data;
      return 'category' in payload && payload.category === 'console' ? null : maskUrls(event);
    },
  }));
}
```

```ts
// posthog-js: init itself calls the vendor with a device id, even when opted out, so it waits for the "yes"
// safePath and maskUrls: logging.md, "Sample: pino-http mapping"
function startPostHog() {
  posthog.init(clientConfig.posthogProjectToken, {
    api_host: clientConfig.posthogHost,
    // Off here, because the project's settings page can turn each of these on. They send the clicked
    // element's text and attributes, error messages and console lines. Capture named events instead.
    autocapture: false,
    capture_dead_clicks: false,
    capture_exceptions: false,
    enable_recording_console_log: false,
    disable_session_recording: true, // syncReplay turns it on, except where it must stay off
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '*',
      maskAttributeFn: (name, value) => (HIDDEN_ATTRIBUTES.includes(name) ? '*' : value),
      maskCapturedNetworkRequestFn: (req) => ({ ...req, name: safePath(req.name) }), // the page URL too
    },
    // Page URL, referrer and link targets are event properties: mask tokens in them, and drop queries.
    before_send: (event) => (!event || event.event === '$snapshot' ? event : {
      ...event,
      properties: maskUrls(event.properties),
      $set: maskUrls(event.$set),
      $set_once: maskUrls(event.$set_once),
    }),
  });
  // An earlier refusal is remembered in the browser, so a later "yes" has to lift it.
  if (posthog.has_opted_out_capturing()) posthog.opt_in_capturing();
}
```

---

## What each tool records

Defaults differ, so "is masking on" needs a look at the tool. Verified 2026-12; check the vendor's page,
because these change.

| Tool | Default | To make it safe |
| --- | --- | --- |
| Sentry Replay | Text and inputs masked, media blocked, network bodies off | Keep it. Look for `maskAllText: false`, `unmask`, `networkDetailAllowUrls` |
| PostHog | Inputs masked, page text **not** masked | `maskTextSelector: '*'`, then allow what is needed |
| LogRocket | Inputs **and** text recorded; only password fields skipped | `inputSanitizer` and `textSanitizer`; sanitize network requests |
| Microsoft Clarity | Inputs masked; numbers and emails masked; other text recorded | Strict mode (a dashboard setting), `data-clarity-mask` |
| FullStory | Depends on account age and settings | Ask for Private by Default; exclude sensitive elements |

- **Inputs and text are masked by default; revealing is per element.** An allow list fails safe when a
  new screen is added. Masking inputs alone still records the account page that shows the same data.
- **Password, payment, identity and health screens are not recorded.** Block the container or stop the
  recorder on those routes. A "show password" toggle turns the field into plain text, so do not rely on
  the field type. Hosted payment frames (Stripe Elements) are not visible to the recorder; card inputs
  the app renders itself are.
- **Network bodies and console capture stay off,** because they carry tokens and personal data past the
  DOM masking.
- **URLs count.** A reset token in the query string or the path is recorded with the page view. Strip
  queries and mask such path segments.
- Masking and retention set in a vendor dashboard cannot be read from the repo: they follow the
  dashboard rule in craft-audit `workspace.md` (stated in the repo's docs: the reply; otherwise the one
  `unconfirmed-dashboard-settings` finding, with the screen to check).
- **Rates.** Craftsman starting default: `replaysOnErrorSampleRate: 1.0` and
  `replaysSessionSampleRate: 0`. Recordings of broken sessions get watched, and most others do not.
  Raise the second when someone is studying behavior.

---

## Core Web Vitals

| Metric | Good, at the 75th percentile | Measures |
| --- | --- | --- |
| LCP | 2.5 s or less | How soon the main content shows |
| INP | 200 ms or less | How quickly the page reacts |
| CLS | 0.1 or less | Whether content jumps |

Judge real visits (field data). Lighthouse is a lab run: use it to debug, not as the number you track.
Sentry's `browserTracingIntegration` and Vercel Speed Insights collect these without extra code. To send
them yourself:

```ts
// web-vitals 4 and later
import { onCLS, onINP, onLCP, type Metric } from 'web-vitals';
import { safePath } from './safe-path'; // masks tokens in paths: logging.md, "Sample: pino-http mapping"

function report({ name, value, id, rating }: Metric) {
  // INP and CLS are final only when the page is hidden, when a plain fetch may be cancelled.
  // A string body arrives as text/plain, so the handler reads the text and parses it (a JSON body parser skips it).
  navigator.sendBeacon('/api/vitals', JSON.stringify({ name, value, id, rating, path: safePath(location.pathname) }));
}
// With a consent banner, call these from the consent handler.
onLCP(report); onINP(report); onCLS(report);
```

As a target, use the metric's own definition: "75% of page loads have LCP of 2.5 s or less, over 28
days." Alert on that share directly: over 25% of a week's loads above the threshold. The burn-rate pages in
`slo-alerts.md` do not fit, because a 25% budget burns at most 4 times too fast and they start at 6. With
little traffic, look at it monthly instead of alerting.

---

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Replay or analytics init runs before the stored consent choice is read | Start it from the consent handler |
| `maskAllInputs: false`, `maskAllText: false`, or a broad `unmask` | Mask by default; reveal named elements |
| Recorder active on sign-in, payment or health screens | Block the container or stop it on those routes |
| `networkDetailAllowUrls` or request bodies captured | Turn off, or limit to endpoints with no personal data |
| Replay rates set but no `replayIntegration()` | Nothing records: add it on purpose, or delete the rates |
| Next.js with init but no `onRequestError` (15+) or `global-error.tsx` | Add the missing file |
| `withSentryConfig` imported from `@sentry/nextjs` on v11 | Import from `@sentry/nextjs/config` |
| `error.tsx` renders a fallback and reports nothing | Call `captureException` in an effect |
| Vitals sent with a plain `fetch` | `navigator.sendBeacon` |
| `replaysSessionSampleRate: 1.0` | Start at 0; keep error replays at 1.0 |
