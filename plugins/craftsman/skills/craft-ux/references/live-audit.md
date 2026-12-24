# Live audit: checking the running app

Source shows that a focus style exists. Only the running app shows that it is visible on that
background, in that state, at that width. This is the second stage, after `review-protocol.md`, with
the same severity rules and output format. It looks for defects a person would notice. It does not
prove business logic; that belongs to the project's own tests (`craft-testing`).

## Contents

- [Quick visual check](#quick-visual-check)
- [Preflight for a full audit](#preflight-for-a-full-audit)
- [When you cannot run it](#when-you-cannot-run-it)
- [Choose a driver](#choose-a-driver)
- [The scan](#the-scan)
- [The walk](#the-walk)
- [Evidence and reporting](#evidence-and-reporting)

---

## Quick visual check

Read-only page views, for a first look during an audit or after a UI change. It needs no account and
no preflight.

- Use a running preview, a component preview, or a local dev server. Read the start command first: some
  run migrations, seed data or start workers that send messages or make paid calls. If it has effects
  outside the task, use another way to look or get the user's yes. If the user says the code, or a
  change under review (a contributor's pull request or branch), is not theirs, ask before running
  anything from it, config files included.
- Capture each page at 375 and 1280 px in each supported theme. Judge it with the visual acceptance
  rubric in `review-protocol.md`.
- Submit nothing, sign in nowhere, change nothing.

Even a page view reaches the backend and may count as a visit in analytics. That is acceptable;
writing data is not.

## Preflight for a full audit

A full audit signs in, forces states and may submit forms. Clear this list first.

- [ ] **The backend is not production.** Classify by the backend, not the address. Find where the app sends data: the
      API or database host in the client settings (`VITE_*`, `NEXT_PUBLIC_*`), the payment key's mode
      (test or live), the hosts in the network log of one page view. `localhost` connected to the
      production database **is production**. Many small products have only one backend.
- [ ] **Use a throwaway identity:** a seeded account, and its own workspace where the app has them.
- [ ] **Outgoing effects are off or sandboxed:** email, SMS, payments, webhooks, paid AI calls.
- [ ] **List what each flow changes.** Reading and opening forms is free. Any flow that changes data or
      an account (submitting, saving settings, sending, paying, inviting, cancelling, deleting) needs
      the user's yes for that flow. Note what you create so it can be removed.

**Production backend, only one backend, or you cannot tell?** No full audit, even with a test account
and sandboxed integrations: signing in and submitting still write. Do the quick visual check, and force
loading, empty and error by stubbing the data reads in the browser, with service workers blocked
(`serviceWorkers: "block"` in Playwright's `newContext`, since a worker can bypass the stub). Check
that the stub answered, and submit nothing: a request the stub misses reaches the real server. The
missing staging environment is worth naming for `craft-infra`; it is not a UX finding.

## When you cannot run it

No browser, no safe environment, or no user to authorize it: skip this stage and carry on.

- Record the item as skipped, with the unmet preflight lines as the reason.
- A visual suspicion backed by source (a fixed width of 480 px on a phone layout) is a finding with
  `**Confidence:** inferred`. One with no source evidence is not a finding.
- Say in the report that the look was not verified.

## Choose a driver

Pick one that can force the states you plan to report.

| Driver | Width | Theme, reduced motion | Slow, offline, stubbed responses | axe |
| --- | --- | --- | --- | --- |
| Playwright | Exact | Both, also forced colors | `page.route` | Yes |
| Chrome DevTools MCP | Exact (`emulate`) | Both, also forced colors and contrast, in `emulate` (1.11 and later; older versions: theme only) | `emulate`, `mock_network` | Through `lighthouse_audit` |
| Browser extension tools such as `claude-in-chrome` | Resizes the real window, which has a minimum width | No | No | No |

An extension is useful for the user's own signed-in session, not for state coverage. After each
resize, read `window.innerWidth` and report that number, not the one you asked for. Tools change:
check what yours offers. A state you could not force is **not tested**, not clean.

## The scan

Run axe on each page, width and theme before judging by eye. It measures text contrast, names, target
size and language, and the script also reports sideways scroll. Control edges, icons and focus
indicators (1.4.11) are not in it: measure those with the script in `layer-1-tokens.md` → Contrast.
If the project does not have the two packages, install them in a scratch folder; do not add
dependencies during an audit.

```js
// ui-scan.mjs: Playwright + @axe-core/playwright. Read-only page loads.
// node ui-scan.mjs http://localhost:3000 / /login /pricing
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
const [base, ...paths] = process.argv.slice(2);
const browser = await chromium.launch();
for (const colorScheme of ["light", "dark"]) // drop "dark" when the app has one theme
  for (const width of [320, 375, 768, 1280]) {
    const context = await browser.newContext({ colorScheme, viewport: { width, height: 800 } });
    const page = await context.newPage();
    for (const path of paths) {
      await page.goto(base + path, { waitUntil: "load" });
      const { violations, incomplete } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      console.log(`\n${path} ${width}px ${colorScheme}${wide > 0 ? `  SCROLLS SIDEWAYS by ${wide}px` : ""}`);
      for (const v of violations) console.log(` ${v.id} x${v.nodes.length}: ${v.nodes[0].target}`);
      for (const i of incomplete) console.log(` check by hand: ${i.id} x${i.nodes.length}`);
      await page.screenshot({ path: `shot${path.replaceAll("/", "_")}-${width}-${colorScheme}.png` });
    }
    await context.close();
  }
await browser.close();
```

- If the theme is a class or a stored setting, `colorScheme` has no effect: set the class or storage
  value before scanning, and confirm on a screenshot.
- "Check by hand" is mostly text over images and gradients. Sample the pixels behind the text and
  compute the ratio (`layer-1-tokens.md` → Contrast).
- Group results: one contrast finding per color or token that fails, not one per element or per pair.
  The pairs it fails in are the evidence, and the severity is the highest any of them earns. Its
  `resource` is that color or token (`#bdbdbd`, `--muted`, `text-gray-400`), which is the narrower name
  the findings format asks for when one class has several findings. On a re-run keep the earlier
  run's name for the same defect.
- A clean scan does not show that the page is accessible. Do the keyboard walk.

## The walk

Take the few flows that matter (sign-up, the main task, checkout, settings) from the app's own routes.
Do not test every combination; put the busiest flow against the state most likely to break.

| Look at | How | Defect |
| --- | --- | --- |
| **Keyboard** | Tab, Shift+Tab, Enter, Escape through the flow. Use the skip link on a normal page and on a 404 | Focus invisible, clipped, hidden under a header, trapped, or lost after a dialog closes |
| **Width** | 320, 375, 768, 1280 | Sideways scroll, cut-off buttons, overlap |
| **Themes** | Each supported one, hover and selected states too | Unreadable pairs, white flashes, native controls in the wrong theme |
| **Right-to-left** | Each supported RTL locale | Unmirrored or reversed navigation, clipped labels, scrambled mixed-direction values (numbers, URLs) |
| **Loading** | Delay the data response | Blank page, spinner with no layout, jump when content lands |
| **Error** | Fail **only the data request**, with 500 and with 401. Going offline tests something else: a loaded page keeps running, and a page loaded offline shows the browser's error page, not yours | Crash, endless spinner, no way to retry |
| **Empty** | Stub an empty response rather than creating an account | Blank area, no next step |
| **Real data** | Stub long names, missing values, large numbers | Broken wrapping, `undefined`, pushed-out buttons |
| **Motion** | Reduced motion on and off; interrupt it | Movement that ignores the setting, jank, content that never appears |
| **Text size** | 200 percent zoom | Cut-off or overlapping text |

```js
// Playwright: force a state by answering in the server's place. Set it before page.goto.
await page.route("**/api/posts*", (route) => route.fulfill({ status: 500, json: { error: "x" } })); // error
await page.route("**/api/posts*", (route) => route.fulfill({ json: [] }));                          // empty
await page.route("**/api/posts*", async (route) => {                                                // loading
  await new Promise((done) => setTimeout(done, 4000));
  await route.fulfill({ json: [] });
});
```

Use one of these at a time. Data fetched on the server never reaches the browser's network, so a page
rendered with Server Components needs a test backend, or its error page opened directly.

**While driving:** do not trigger native `alert`, `confirm` or "leave site" dialogs, which can block the
driver. After two or three failed tries on one step, record it as not tested and move on.

## Evidence and reporting

- Each finding has its condition (`[375px · dark · empty]`), a screenshot, and the `file:line` behind
  it when you can find it. Without the condition nobody can repeat it.
- Check the console and network log when a view looks wrong: a stuck spinner is often a failed request
  nobody shows.
- State what you covered: pages, widths, themes, states and driver. List what you could not reach.
- Remove test data and scratch files you created.
