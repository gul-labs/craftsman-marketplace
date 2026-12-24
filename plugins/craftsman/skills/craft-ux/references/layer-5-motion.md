# Layer 5: accessibility and motion floor

The minimum for every interface, whatever its style. Accessibility comes first because it decides
whether some people can use the product at all.

## Contents

- [Accessibility floor](#accessibility-floor)
  - [Focus](#focus)
  - [Keyboard](#keyboard)
  - [Names, structure and media](#names-structure-and-media)
  - [Checks teams miss](#checks-teams-miss)
  - [Announcements](#announcements)
- [Motion audit](#motion-audit)
- [Durations and easing](#durations-and-easing)
- [Reduced motion](#reduced-motion)
- [Reduced-motion CSS](#reduced-motion-css)
- [Implementation and performance](#implementation-and-performance)
- [Performance and failure checks](#performance-and-failure-checks)

---

## Accessibility floor

Target **WCAG 2.2 AA**. Fix blockers on sign-up, checkout and account pages first, since those lock
people out of the product. For many products this is also a legal requirement; which rules apply is
for `craft-compliance`. An overlay widget does not repair the code underneath: do not recommend one.

Contrast thresholds and how to measure them are in `layer-1-tokens.md` → Color. Automated tools find
only part of the problems (axe caught about 57 percent in its maker's own study), so a clean scan is
not proof. Keyboard, focus order, sensible names and reflow stay manual.

### Focus

- Every interactive element shows focus on `:focus-visible`. The browser's default outline is
  acceptable; removing it without a replacement is not.
- Prefer a real outline: `focus-visible:outline-2 focus-visible:outline-offset-2
  focus-visible:outline-ring`. A Tailwind `ring` is a box-shadow, and forced-colors mode (Windows High
  Contrast) removes box-shadows. On an element that also carries `outline-hidden` or `outline-none`, add
  `focus-visible:outline-solid`: in Tailwind v4 those set the outline style to none, `outline-2` reuses
  it, and nothing shows (tested).
- If the system uses rings, pair them with `focus-visible:outline-hidden` in Tailwind v4
  (`focus-visible:outline-none` in v3), which keeps an outline in forced colors. Without the prefix every
  such control has that outline all the time there, and focus changes only its color. In v4 `outline-none` really removes it. v4 `outline-none`
  plus a visible ring is 🟢 hardening, not a missing focus style. In an audit, report it only for a ring the
  app wrote or restyled, not for a library's stock classes.
- An indicator the app styles has 3:1 contrast with what is next to it (1.4.11; the browser's own unmodified ring is exempt from the ratio, not from being visible and unclipped; a text field whose caret shows where focus is needs no ring ratio; a
  library's ring gets a contrast finding only from a browser measurement, as the stock-ring row in `review-protocol.md` says), and is not clipped; the focused control is not
  entirely hidden by a sticky header (2.4.11).

### Keyboard

- Everything a mouse can do, a keyboard can do, in reading order, with no positive `tabindex`.
- Modal dialogs keep focus inside and return it to the trigger. Escape closes menus, popovers and dialogs.
- Custom widgets (combobox, tabs, slider, date picker) follow the ARIA Authoring Practices keys.
  Prefer the project's primitive library, which already does.

### Names, structure and media

- Every link, button and field has a name that makes sense on its own. Icon-only controls need one too.
- Landmarks and headings describe the page: one `main`, one `h1`, no skipped levels. Native elements
  before ARIA.
- Meaningful images are described; decorative ones have `alt=""`. Video has captions.
- Color is never the only signal: add text or an icon.

### Checks teams miss

- `<html lang>` is set and changes with the locale.
- Each route has its own `<title>`, updated on client navigation, where focus also moves sensibly.
- At 320 CSS px wide (1280 at 400 percent zoom) nothing needs scrolling in two directions, except
  content that needs two dimensions to make sense, such as data tables, maps, diagrams, video and
  code (1.4.10). An app shell with its own scroll area keeps a fixed height and is
  not a reflow failure (`layer-2-primitives.md` → Viewport height).
- Text at 200 percent loses nothing (1.4.4). Zoom is never disabled.
- Anything done by dragging also has a button or tap alternative (2.5.7).
- Targets meet the size floor (2.5.8): `layer-1-tokens.md` → Target size.
- `prefers-contrast: more` and `prefers-reduced-transparency` give glass surfaces a solid background.

### Announcements

- `role="status"` for results that appear away from focus: saved, "3 results". `role="alert"` for
  errors that need attention now. Do not announce every update or each streamed token.
- The region is in the page before its text changes. One inserted together with its message is often
  missed.
- Use `aria-atomic="true"` when only the whole sentence makes sense.

---

## Motion audit

1. List the motion: CSS transitions and keyframes, library calls, scroll effects.
2. Watch it, if you can run the app: hover, press, menus, dialogs, reorder, navigation. Reverse it
   midway and repeat it quickly.
3. Check that every movement has a reduced-motion path.
4. Report what a person notices: a delay on a frequent action, a jump, a dropped frame, text that is
   unreadable during a theme change. From source alone, mark performance claims `inferred`.

**Findings:** motion that blocks or hides the task (🔴); movement, parallax, auto-play or large
transforms that ignore the reduced-motion preference, janky or delayed frequent actions, missing
press or pending feedback, scroll hijacking (🟡).
**Not findings:** no animation at all, built-in easing, an instant exit; with no reduced-motion path,
fades, colour changes, skeleton pulses and small transitions under 200 ms (a press, a menu). A large
or full-screen slide counts as movement however short it is.

Designing motion beyond this floor belongs to the skills in `SKILL.md` → Visual direction.

## Durations and easing

Judge against the project's own scale. Where it has none, these are Craftsman defaults to tune by eye:

| Moment | Duration | Easing |
| --- | --- | --- |
| Hover, press, toggle | 100 to 150 ms | `ease-out` |
| Menu, popover, tooltip | 150 to 200 ms | `ease-out`, from the trigger's edge |
| Dialog, sheet, expand | 200 to 300 ms | `ease-out` in, a shorter exit |
| Something moving across the screen | 200 to 350 ms | `ease-in-out`, or a spring if it can be interrupted |
| Continuous progress | loop | `linear` |

Actions repeated all day can be instant. Entrances start near full size (`scale(0.95)` with opacity),
not from `scale(0)`.

## Reduced motion

- Replace slides, springs and parallax with an instant change or a short fade. Keep loading and
  progress visible.
- CSS cannot stop every JavaScript animation. Use the library's switch: `useReducedMotion()` or
  `MotionConfig reducedMotion="user"` in Motion, `gsap.matchMedia()` in GSAP, or subscribe to the
  media query.
- No essential action waits for an animation to finish.
- Autoplaying motion longer than 5 seconds can be paused (2.2.2). Nothing flashes more than three
  times a second (2.3.1). Avoid slow, endless swaying, which can make people dizzy.

## Reduced-motion CSS

Write the usable static state first and add movement under `no-preference`:

```css
.panel { opacity: 1; transform: none; }
@media (prefers-reduced-motion: no-preference) {
  .panel[data-entering] { animation: panel-in 180ms ease-out; }
}
@keyframes panel-in { from { opacity: 0; transform: translateY(6px); } }
```

- **Retrofitting:** add rules per component that set the final look explicitly (`opacity: 1;
  transform: none; animation: none`). Canceling an entrance alone can leave content invisible. Avoid
  a blanket near-zero duration on `*`: it changes completion callbacks and can leave wrong end states.

## Implementation and performance

| Need | Usually enough |
| --- | --- |
| Hover, press, state change | CSS transition with named properties |
| Entry on mount | CSS animation or `@starting-style` |
| Page or state change with shared elements | View Transitions: `document.startViewTransition`, or `<ViewTransition>` in React 19.3 and later, with a reduced-motion branch |
| Scroll-linked effect | CSS scroll-driven animation as an enhancement, with a static fallback |
| Springs, gestures, layout animation | The project's animation library. Import from the package in `package.json`: `motion/react`, or `framer-motion` in older projects |

Same-document View Transitions and scroll-driven animations are newly available across browsers
(verified 2026-12); check the project's browser support before relying on them.

## Performance and failure checks

- Prefer `transform` and `opacity` for movement. Animating size, `top` or margin can cost layout on
  every frame: profile it, then judge. Small color and border transitions are fine.
- Do not set React state on every scroll or pointer event. Remove listeners, observers and loops on
  unmount.
- Put hover effects behind `@media (hover: hover) and (pointer: fine)`, or they stick after a tap.
- A delayed entrance needs `animation-fill-mode: both`, or the element flashes before it starts.
- Content stays visible if the script or observer that reveals it fails.
- Use `will-change` only for a measured problem.
