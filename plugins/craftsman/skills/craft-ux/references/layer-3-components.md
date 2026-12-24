# Layer 3: component contracts

What each supported component owes the user. Read the section for the component in front of you.
Extend the project's component library; do not add a second one or rebuild what it ships.

How a component looks is a direction choice (`SKILL.md` → Visual direction). Its engineering
contract (props, refs, list keys, effects) belongs to `craft-frontend` → `architecture.md`, and
rendering untrusted data to `craft-security` → `input-output.md`. What stays here: the component owns
its variants and sizes, so call sites never rebuild them with loose classes.

## Contents

- [Buttons and links](#buttons-and-links)
- [Forms](#forms)
- [Multi-step forms](#multi-step-forms)
- [Cards](#cards)
- [Data tables and long lists](#data-tables-and-long-lists)
- [Dialogs](#dialogs)
- [Toasts and tooltips](#toasts-and-tooltips)
- [Navigation](#navigation)
- [Settings and destructive actions](#settings-and-destructive-actions)
- [Pricing, checkout and cancellation](#pricing-checkout-and-cancellation)
- [Footer links and consent banner](#footer-links-and-consent-banner)
- [Age screens](#age-screens)

---

## Buttons and links

- `<button>` for actions, `<a>` or the router's link for navigation, so keyboard and open-in-new-tab
  work. A button inside a form that is not the submit needs `type="button"`.
- Every button has hover, `:focus-visible`, active and disabled looks from the shared variants.
  Press feedback is immediate; transition only the properties that change.
- Icon-only buttons have an accessible name and meet the target size (`layer-1-tokens.md`).
- Labels name the action: "Save API key", not "Continue". One label per action across the product.
  Follow the project's casing convention; flag a mix, not the choice.

## Forms

- Every field has a visible label tied to it: `for` in HTML, `htmlFor` in JSX, or a wrapping
  `<label>`. Placeholders show an example and are never the only label, because they vanish on input.
- Mark required fields with text or an asterisk, not color alone.
- Use the semantic `type` and an `inputmode` that brings up the right keyboard. Turn spellcheck off
  for emails, codes and usernames.
- Fields about the user carry their `autocomplete` token (`name`, `email`, `tel`, `street-address`,
  `current-password`, `one-time-code`): WCAG 1.3.5, and it speeds up mobile checkout. Use
  `autocomplete="off"` only for fields that do not describe the user: search, a coupon, a customer
  record typed by staff.
- Validate on blur or submit, not on every keystroke. Put the message below the field, tie it with
  `aria-describedby`, set `aria-invalid`, and use `role="alert"`. On submit, focus the first error.
  A long form also shows a summary at submit that links to each invalid field.
- Leave the submit button enabled until the request starts, then show progress and block a second
  submit, and confirm success. A button greyed out before the first try hides which field is wrong.
- Paste works everywhere, password and code fields included. No positive `tabindex`. A checkbox or
  radio and its label are one hit area.
- Warn before leaving with unsaved long text or many fields (an editor, a multi-step form); a short
  server-rendered form needs no warning. In an audit, lost text on leaving is `craft-frontend`'s
  `form-input-lost`: name it under "Seen outside this domain".
- Use `autoFocus` only on desktop, for a single main field.
- One column. Remove fields nobody acts on; each optional field loses completions.

## Multi-step forms

- Show progress as an `<ol>` with `aria-current="step"` on the current one.
- Back is `type="button"`. Next is the step form's submit button: validate the step, then advance, so
  Enter works. In server-rendered wizards each step posts, so Next has to be `type="submit"`. Guard
  the final action by step number, not by button type.
- Validate each step before moving on, and everything again on the server at the end.
- Hold the data above the steps so going back loses nothing.
- Wrap each step in a `<fieldset>` with a `<legend>` that names it.
- Card details go in the payment provider's hosted fields or checkout page, never in your own inputs.

```tsx
// React 18+
// method="post": a submit before the script loads must not put typed values in the URL
<form method="post" onSubmit={(e) => { e.preventDefault(); if (validate(step)) isLast ? placeOrder() : setStep(step + 1); }}>
  <fieldset>
    <legend>Step 2: Delivery address</legend>
    <label htmlFor="city">City</label>
    <input id="city" name="city" autoComplete="address-level2" />
  </fieldset>
  <button type="button" onClick={() => setStep(step - 1)}>Back</button>
  {/* The same button becomes "Place order" in place: without this, a double-click on "Next" places the order. */}
  <button type="submit" onClick={(e) => { if (e.detail > 1) e.preventDefault(); }}>{isLast ? "Place order" : "Next"}</button>
</form>
```

## Cards

- **Use one** when a bounded item groups content, media or actions. Records people compare read
  better as rows or a table; prose reads better unboxed. Flag a card around every paragraph and
  outlines nested three deep.
- **One destination:** a real link, on the heading or around a card with nothing else interactive in
  it. **Several actions:** a plain container with separate links and buttons, never a clickable
  container around other controls. **Informational:** no pointer cursor, hover lift or focus stop.
- **Selectable:** checkbox, radio or listbox semantics plus a lasting cue (a check, a border). Hover
  is not selection.
- Peers align their titles, prices and footers. Use flexible space above the footer, not fixed
  heights. Headings wrap; flex children that hold text get `min-width: 0`.
- Media reserves its aspect ratio. Focus outlines sit outside any wrapper that clips the image. A
  failed thumbnail does not remove the title or action.
- Essential actions are visible without hover, since touch has none.
- Judge a populated group with long titles and a missing image, not one perfect card.

## Data tables and long lists

- Real `<table>` markup with header cells. A sortable header has a button inside the
  `<th>`; `aria-sort` goes on the `<th>` of the column sorted now, not on the button.
- Sticky header on long tables, tabular numerals in number columns, a skeleton shaped like the rows.
- Filters that return nothing say so and offer to clear them.
- Bulk selection has select-all and shows the count before any bulk action.
- On phones: horizontal scroll inside the table with a frozen first column, or stacked rows.
- Paginate first. Virtualize when a list can reach hundreds of rows or profiling shows slow
  rendering; it breaks find-in-page and screen-reader counts.
- Infinite scroll keeps a way to reach the footer and to return to the same place.

## Dialogs

- Prefer the project's dialog primitive or native `<dialog>` with `showModal()`: focus moves in, stays
  in, and returns to the trigger on close.
- Escape closes it. A visible close button is always there. Clicking the backdrop closes it unless
  that would lose input (advice for building one: in an audit, a dialog that stays open on a backdrop
  click is not a finding).
- It has a title that names it to assistive technology, and scrolls inside itself on small screens
  with `overscroll-behavior: contain`.
- Do not stack dialogs. Use a sheet or a second step.
- Popovers and menus grow from their trigger; dialogs from their centre.

## Toasts and tooltips

- A toast confirms something that already happened. Errors the user must act on go inline, where they
  stay.
- Give time to read: about 3 s plus 0.5 s per word (a Craftsman default). Pause while hovered,
  focused, or the tab is hidden. Error toasts stay until dismissed. A timed toast is never the
  only way back: either the item stays recoverable elsewhere (trash, history), or the Undo toast stays
  until the user dismisses it. Any timer pauses on hover and keyboard focus.
- At most three at once, each with a dismiss button. Announce with `role="status"`.
- A tooltip is an extra. It does not open on touch, so nothing essential lives only there. After the
  first tooltip in a toolbar, show the rest without delay.

## Navigation

- The current page is marked visibly and with `aria-current="page"`, distinct from hover.
- In client-routed apps, internal links do not reload the page. In server-rendered apps they do, and
  that is correct.
- Every page has a way back. Breadcrumbs from the third level down.
- Filters, tabs, search and pagination live in the URL so a view can be shared, except anything
  sensitive, because URLs end up in history and logs (placement: `craft-frontend` → `state.md`).
- Headings follow `h1` to `h6` in order. Anchor targets get `scroll-margin-top` under a sticky header.
- On phones, main actions sit within thumb reach. A collapsed sidebar stays collapsed next time.

### Skip link and `main`

Each rendered page has one `<main id="main-content">`, and the skip link moves focus to it. The two
ship together. Find where `<main>` lives, then check each fallback page.

In Next.js App Router, `error.tsx` and `not-found.tsx` render inside every layout above them:

- `<main>` in the root layout: the fallbacks already have it. Adding another makes two.
- `<main>` in a nested layout such as `(dashboard)/layout.tsx`: a fallback that renders above that
  layout needs its own.
- `global-error.tsx` and the experimental `global-not-found.tsx` replace the document, so they always
  need their own.

Confirm by using the link on a normal page and on the 404 and error pages.

## Settings and destructive actions

- Group settings by what the user wants to change. Keep destructive actions apart, at the end.
- A confirmation says exactly what will happen ("Permanently deletes 12 scheduled posts") and its
  button repeats the verb. For deleting an account or workspace, ask the user to type its name.
- Prefer undo to a confirmation when the server can really restore the data (`layer-4-states.md`).

## Pricing, checkout and cancellation

For any product that takes money. Find the pricing, checkout and billing components, read them, then
walk both flows if a safe environment exists, and count the steps.

- **Beside the pay button,** visible at 375 px without a tooltip or footnote: the price, the billing
  interval, that it renews, and the date and price when a trial ends. A price shown on the
  provider's hosted checkout before payment counts as shown.
- Prices state the real commitment. An annual price shown per month also shows the annual total.
- No add-ons selected in advance, no invented scarcity, no "most popular" badge without data.
- **Cancel** is reachable from account settings in no more steps than signing up, with no forced chat
  or call. An offer to stay keeps a visible Cancel button beside it.
- The decline option is worded neutrally. "No thanks, I hate saving money" is a dark pattern.
- Plans line up: same start for feature lists, same position for buttons. Three or four at most.

A missing renewal term or a hard-to-find Cancel button is a UX finding, because people get charged
for something they did not expect. What the law requires in a given market belongs to
`craft-compliance`.

## Footer links and consent banner

- Privacy policy and terms are reachable from every page, signed-in pages included. A footer that
  exists only on the marketing page is a common gap. In a native app they live in settings.
- If there is a consent banner: accept and decline have the same size, prominence and number of
  clicks. Optional categories start off. Closing or ignoring it is not acceptance.
- A permanent "Cookie settings" link reopens the choice, and withdrawing takes no more steps than
  accepting.
- The banner works by keyboard, does not trap focus unless it is modal, and does not cover the
  focused element.
- If nothing on the site needs consent, a banner is friction. Do not recommend one by default.

Whether consent is needed, and browser opt-out signals: `craft-compliance`. Whether scripts really
wait for the choice: `craft-frontend` → `architecture.md`.

## Age screens

Check only the interaction: it asks for a birth date without hinting at the answer that gets in,
works by keyboard and screen reader, and a refresh or deep link does not skip it. Whether asking is
enough, or an age screen is needed at all, belongs to `craft-compliance`.
