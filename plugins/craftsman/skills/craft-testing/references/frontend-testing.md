# Frontend Testing

Test UI the way a user drives it: find things by role and name, interact with real event sequences,
wait for what appears, and fake only the network. Examples assume React, Testing Library, Vitest,
MSW and Playwright; follow the repo's runner where it differs. Version facts verified 2026-12: check
the installed major before relying on one.

Whether the screen looks right (contrast, layout, spacing, motion) is craft-ux `live-audit.md`.

## Contents

- [Queries and interaction](#queries-and-interaction)
- [Waiting for async UI](#waiting-for-async-ui)
- [Fake the network with MSW](#fake-the-network-with-msw)
- [Sample: MSW handlers](#sample-msw-handlers)
- [The four states](#the-four-states)
- [Hooks](#hooks)
- [Component or end to end](#component-or-end-to-end)
- [Playwright setup](#playwright-setup)
- [Accessibility checks](#accessibility-checks)

## Queries and interaction

- Query in this order: `getByRole` with a name, then label, placeholder, text. `getByTestId` is for
  what has no accessible handle; a test that can only use it hints at a missing role or label.
- `queryBy*` only to assert absence. Scope with `within(row)` before adding test ids.
- Use `const user = userEvent.setup()` and await every call. It replays focus, key and pointer
  events; `fireEvent` sends one synthetic event and suits only what `userEvent` cannot do (`scroll`,
  custom events). With fake timers: `userEvent.setup({ advanceTimers: vi.advanceTimersByTime })`, and
  arm them with `vi.useFakeTimers({ shouldAdvanceTime: true })`: without it a click, `findBy*` and
  `waitFor` never return under Vitest (tested on Vitest 5).

## Waiting for async UI

- `findBy*` for something that appears, `waitFor` for another condition (one assertion, no side
  effects), `waitForElementToBeRemoved` for something that leaves.
- Never wait a fixed time for something to happen. An `act()` warning means the test moved on before
  an update: await that update instead of wrapping in `act()`.
- Proving that something does not happen needs a stated, bounded window (fake timers first): an
  immediate absence check succeeds before a delayed duplicate appears.
- A form's error region that stays mounted and empty (craft-frontend `forms.md`) exists before the
  error does: assert `toBeEmptyDOMElement()` when valid and wait for the message text, not the role.

## Fake the network with MSW

- **MSW 3 renamed `onUnhandledRequest` to `onUnhandledFrame`.** The old name is silently ignored: the
  request is only warned about and reaches the real service. Search test setup for it after checking
  the installed major.
- `'error'` also refuses calls to your own app (supertest) and a local stack. Let loopback through
  with a handler passed to `setupServer`:
  `http.all(/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//, () => passthrough())` (`passthrough`
  from `msw`), listed after any handler that mocks a loopback URL.
- With a custom callback for `onUnhandledFrame`, `defaults.error()` only prints in MSW 3; throw inside
  the callback to block the request.
- MSW 3 is ESM-only and needs Node 22 or later; a repo that cannot meet that stays on 2. Under
  fake timers a `delay()` stays pending on 2 and on 3 (tested): advance them for delayed responses.
- Do not stub `fetch`, your own hooks or child components to inject state: that skips the request,
  parsing and error code where the bug is likely to be.

## Sample: MSW handlers

```ts
// MSW 3 · Vitest 5: src/test/setup.ts
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll } from 'vitest';

export const server = setupServer(
  http.get('http://localhost:3000/api/users/:id', ({ params }) =>
    HttpResponse.json({ id: params.id, name: 'Ada Lovelace' })),
);
beforeAll(() => server.listen({ onUnhandledFrame: 'error' })); // MSW 2: onUnhandledRequest
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
```

```tsx
// MSW 3: drive the error state for one test
server.use(
  // A JSON body, as a real server sends. With an empty one, a component that never checks `res.ok` still
  // shows the error, because `res.json()` rejects: the test would not catch that bug.
  http.get('http://localhost:3000/api/users/:id', () => HttpResponse.json({ error: 'boom' }, { status: 500 })),
);
render(<UserCard id="42" />, { wrapper });
expect(await screen.findByText(/couldn't load/i)).toBeInTheDocument();
```

## The four states

Every async surface has loading, error, empty and data states; prove each renders. A data-only test
is the one that succeeds in the demo and leaves a user on a spinner. Reach each state through a
per-test MSW handler, not by stubbing the component's internals.

- **Loading:** the status or labelled skeleton shows before the response settles.
- **Error:** the message and retry show, and the data content does not.
- **Empty:** zero rows give the empty copy and its action, distinct from loading and error.

## Hooks

Test a hook whose purpose is rendered UI through a component. Use `renderHook` for standalone logic,
with real providers, and call anything that changes state inside `act`:

```tsx
// @testing-library/react 16 · TanStack Query 5
function newWrapper() {
  // one client per test, created outside the wrapper so a re-render keeps the cache
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const { result } = renderHook(() => useUser('42'), { wrapper: newWrapper() });
await waitFor(() => expect(result.current.isSuccess).toBe(true));
```

## Component or end to end

- **Component tests (jsdom):** rendering logic, interaction, the four states, form validation. jsdom
  does not lay out or navigate.
- **Vitest browser mode** (Playwright provider) when a component test needs real layout, focus or
  browser APIs, instead of more jsdom mocks. Do not start on `@playwright/experimental-ct-*`: those
  packages are no longer updated.
- **Async Server Components** (Next.js App Router) do not render in Vitest or Jest. Test their data
  functions, their client children, and the page with an end-to-end test.
- **End to end (Playwright):** a few journeys whose breakage loses money or locks users out. Use role
  locators and web-first assertions (`await expect(locator).toBeVisible()`), never `waitForTimeout`
  to reach a condition, and no CSS selectors. With Next.js Cache Components, earlier pages stay hidden in the DOM: `getByRole`
  skips them, other locators need `.filter({ visible: true })`.

## Playwright setup

```ts
// Playwright 1.63+: playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,        // one retry, to record a trace…
  failOnFlakyTests: !!process.env.CI,     // …and the run still fails
  use: {
    baseURL: 'http://localhost:3000',     // match the project's port
    trace: 'on-first-retry',
    reducedMotion: 'reduce',              // before 1.63: contextOptions: { reducedMotion: 'reduce' }
  },
  webServer: {
    // CI tests the production build, which is what ships; use the repo's own scripts
    command: process.env.CI ? 'npm run build && npm run start' : 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: 'playwright/.auth/user.json' },
      dependencies: ['setup'],
    },
  ],
});
```

**Sign in once, in a setup project.** Add `playwright/.auth/` to `.gitignore`: the file holds a live
session.

```ts
// Playwright: e2e/auth.setup.ts
import { test as setup, expect } from '@playwright/test';
import { testUser } from './support/test-user'; // synthetic account that exists only in the test database

setup('authenticate', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel(/email/i).fill(testUser.email);
  await page.getByLabel(/password/i).fill(testUser.password);
  await page.getByRole('button', { name: /log in/i }).click();
  await expect(page).toHaveURL('/dashboard');
  await page.context().storageState({ path: 'playwright/.auth/user.json' });
});
```

`support/test-user` reads the account from the test environment's config (a gitignored local file or
the CI secret store).

**Animations.** `reducedMotion` covers styles that honor it, and `toHaveScreenshot` disables CSS
animations by default. If the app animates anyway, add the style on every navigation; a style added
with `page.addStyleTag` before `goto` is discarded by it.

```ts
// Playwright: in a shared fixture or beforeEach
await page.addInitScript(() => {
  document.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}';
    document.head.append(style);
  });
});
```

## Accessibility checks

Role and name queries already fail on unnamed controls. For static violations:

```tsx
// Vitest 5 + jest-axe (Jest: same calls): the matcher must be registered
import { axe, toHaveNoViolations } from 'jest-axe';
expect.extend(toHaveNoViolations);

const { container } = render(<Checkout />);
expect(await axe(container)).toHaveNoViolations();
```

jsdom cannot check contrast or layout. Where the repo has Playwright, prefer `@axe-core/playwright`
on the key pages: it runs in a real browser. Neither replaces the craft-ux review.
