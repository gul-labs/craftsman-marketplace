# Page and dashboard hygiene

What makes a whole screen work: a clear task, honest content, findable actions, fast first paint.
Section order, layout family and mood are direction work (`SKILL.md` → Visual direction). Component
rules are in `layer-3-components.md`; this file adds only what shows at page level.

## Contents

- [Every page](#every-page)
- [Public pages](#public-pages)
- [Dashboards](#dashboards)
- [Charts](#charts)
- [First paint](#first-paint)

---

## Every page

- The main task and the next action are clear on the first screen, at phone width too.
- One primary action per view. A secondary action looks secondary, not the same button in another
  color. One label per action across navigation, page and footer.
- Read the project's page shell before judging the layout; reuse its width, padding and navigation.
- Content width is capped on wide screens, and related things sit together.
- There is a way back, and a designed 404.
- `<title>`, description, share image and favicon are the product's own, not the template's.

## Public pages

- **Say what it is** in plain words: what it does and for whom.
- **Evidence is real.** Testimonials, logos, numbers and product shots are genuine or visibly labelled
  as examples. An invented one is a false claim: name it for `craft-compliance` as well.
- **Product previews show the product.** Grey rectangles and fake terminals prove nothing.
- Actions over a photo keep their contrast at every width.
- Pricing, renewal terms and cancellation: `layer-3-components.md` → Pricing, checkout and cancellation.

## Dashboards

- Lead with what changed or needs action, then the detail. A number with no comparison or next step
  is decoration.
- A new account sees how to get to its first result, not a grid of zeros.
- Repeated records are a table or rows, not a wall of cards. Working screens gain from repetition;
  do not vary layouts for novelty.
- Bento and mixed-size grids have real content in each cell and a sensible order on phones.
- Do not reorder a list while someone is working in it.
- Filters, tabs and page live in the URL, except anything sensitive (`layer-3-components.md` →
  Navigation).

## Charts

- Title, axis labels with units, and a legend or direct labels.
- Color is not the only way to tell series apart. Red and green do not always mean bad and good.
- Series colors come from tokens and work in each theme.
- Empty, loading and failed look different from a real zero.
- The data is available as text or a table to people who cannot see the chart.

## First paint

Targets at the 75th percentile of real visits: LCP 2.5 s, INP 200 ms, CLS 0.1. A lab run is a hint,
not proof. From source, check: the hero image has reserved space and high priority, fonts do not block
text, nothing above the fold waits for client JavaScript it does not need, and late banners do not
push content down. Patterns: `layer-2-primitives.md` → Performance building blocks. Measuring and
budgets: `craft-frontend` → `performance.md`.
