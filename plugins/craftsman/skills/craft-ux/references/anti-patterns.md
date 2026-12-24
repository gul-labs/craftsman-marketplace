# Anti-patterns: the default look, dark patterns, careless content

What makes an interface look generated, unfinished or dishonest. Code-level patterns and their greps
are in `review-protocol.md`; this file is about what a visitor sees.

A match is a reason to look, not a verdict. The brief and an established brand override taste;
accessibility and truthful content always apply. craft-ux reports these; a style engine chooses what
replaces them (`SKILL.md` → Visual direction).

## Contents

- [The default look](#the-default-look)
- [Dark patterns](#dark-patterns)
- [Content that nobody edited](#content-that-nobody-edited)
- [Visual hygiene](#visual-hygiene)
- [What generated apps forget](#what-generated-apps-forget)

---

## The default look

Generated UI converges on a few looks. Each cluster lists its traits:

1. **Warm editorial:** (a) a light warm ground: cream, ivory, sand, or an off-white with a yellow
   or pink cast; (b) a large serif display face of the Fraunces, Playfair, Instrument Serif, or
   Cormorant kind (slab serifs are not this trait); (c) a terracotta, clay, rust, orange, or amber
   accent on the main actions or display type.
2. **Dark neon:** (a) a near-black ground (darker than navy or slate); (b) one saturated neon
   accent (green, cyan, violet, magenta); (c) glows or gradients on that neon accent.
3. **Broadsheet,** on a product that is not editorial: (a) hairline rules between most sections;
   (b) tracked all-caps labels; (c) numbered sections or "chapter" labels; (d) newspaper columns.
4. **SaaS card kit:** (a) identical rounded cards; (b) one soft grey shadow on all of them;
   (c) icon-topped feature tiles, repeated across sections.
5. **Template chrome:** (a) an eyebrow label above most headings; (b) middle-dot meta strings;
   (c) an italic or coloured accent word in headlines; (d) an arrow on most buttons.

**Flag it** when a surface shows at least two counted traits of one cluster. Count each cluster on its
own; partial matches in two clusters do not add up, and one element counts toward one trait in one
cluster (an eyebrow is template chrome, not also a broadsheet caps label).

**Where to look.** Judge colors and faces on the settled first screen, after entrance animations, at
desktop and phone widths: the page ground, or what fills the first screen under a photo or
illustration. Judge chrome across the whole page. **Without a render,** read the token values, font
imports and classes of the page and its first section, and mark the finding `inferred`.

**A trait does not count** when:

- the brief, the brand's assets or the project's direction notes ask for it or give it a reason (a
  newspaper's broadsheet layout; a bakery whose stated direction chose cream and a serif); or
- it is built from a specific fact in the product. A midnight-sun trip explains a low-sun accent; it
  does not explain a serif display face or eyebrow labels.

Popularity alone is not the finding. The finding is that the traits are defaults that would fit any
other site in the category unchanged.

**Report it** 🟡, one finding per surface: nothing breaks, but the product looks interchangeable. Name
the category, the matched cluster, each counted trait with its evidence (`file:line` or the region),
and why the brief does not explain it. **The fix** is a style-engine run. Do not prescribe a palette,
font or layout, and do not swap one cluster for another.

## Dark patterns

Each of these costs the user money, privacy or time, so rate it 🟡 or higher:

- Options selected in advance that benefit the company.
- A decline option worded to shame, or made small and grey beside a bright accept.
- Invented urgency, scarcity, viewer counts or popularity.
- Cancelling harder than signing up; a price or renewal that appears late.
- An ad or upsell that looks like part of the interface, or a hidden close button.

Which law one of these touches is for `craft-compliance`.

## Content that nobody edited

- **Invented proof:** testimonials, customers, logos, statistics, dates. Replace with real facts or
  a visible "example" label, never with more believable fakes.
- **Template leftovers:** lorem ipsum, "Acme", one avatar for several people, links to `#`.
- **Empty claims:** "Elevate", "Seamless", "Unleash", "Next-gen". Say what the product does.
- **Decorative metadata:** version badges, fake coordinates, live clocks, status dots with no status.
- **Messages** that joke in an error, or shout in a success.
- **Unclear labels:** poetic navigation names, or three labels for one action.

Read every visible string once, alt text and errors included. If its meaning is unclear, plain words
are the fix. Group these into one finding per page.

## Visual hygiene

Report the effect on this page, not the presence of a device:

- Everything boxed, or equal weight everywhere, so nothing leads.
- Grey text that fades out on tinted cards; one bright hue on every badge.
- Peers with different radii, borders, shadows or icon strokes.
- Glass, glow, noise, tilt or endless motion competing with content, or failing on touch.
- Static cards that lift on hover as if they were links.
- Forced line breaks and oversized type that wrap badly on phones.
- Sections that look pasted from different sites.

## What generated apps forget

Look for these gaps; their absence does not show in any file:

- 404 and error pages, empty states, loading feedback.
- Privacy policy and terms on every page, signed-in ones included.
- A way back from deep pages, and a visible current page.
- Reduced motion, a skip link, a page language.
- Favicon, page titles, share image.
- A way to change or delete what the user created.
