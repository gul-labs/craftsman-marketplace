# Compliance Audit Plan — root

> Generated: 2026-12-14 · commit a1bec8f · driven by craft-compliance · scope: root

Scope for this surface (from discovery): a business invoicing app with accounts, customer records and
one outgoing email. No market, currency or country is shown. Steps sourced from craft-compliance's
`## Audit checklist`. The findings report what the code does; they are not legal advice.

- [x] Map features, market, audience and declarations → `references/applicability.md` (no market gate shown; no policy or terms page)
- [ ] Trackers before consent → `references/tracking-consent.md` (skipped — no analytics, ad, replay, chat or tag-manager dependency or script found)
- [ ] Consent banner → `references/tracking-consent.md` (skipped — nothing found that needs consent)
- [ ] Browser opt-out signal → `references/tracking-consent.md` (skipped — no ad pixel, data sale or server-side sharing with ad or analytics partners found)
- [ ] Session replay and analytics payloads → `references/tracking-consent.md` (skipped — no such SDK)
- [x] Third-party resources on first load → `references/tracking-consent.md` (no EU or UK signal, so only remote fonts are checked: no font link or font import from another company found under `app/`; the rest skipped)
- [ ] Marketing email → `references/messaging.md` (skipped — the one send is the invoice email, which is transactional)
- [ ] Texts and calls → `references/messaging.md` (skipped — no SMS or call sender)
- [ ] Recurring billing → `references/checkout-subscriptions.md` (skipped — no billing code)
- [ ] Consumer sale shape for the EU or UK → `references/checkout-subscriptions.md` (skipped — nothing is sold in the app)
- [ ] Sales claims → `references/checkout-subscriptions.md` (skipped — no pricing, countdown or testimonial content found)
- [x] Agreement to terms → `references/policies-terms.md` → root-COMP-002
- [ ] Declarations against code → `references/claim-verification.md` (skipped — no policy, terms or cookie notice to compare)
- [x] Route for access and deletion requests → `references/policies-terms.md` → root-COMP-001 (none named; one change closes both)
- [ ] Children → `references/children-sensitive-data.md` (skipped — business invoicing, nothing aimed at children)
- [ ] Sensitive data → `references/children-sensitive-data.md` (skipped — no health, face, voice or location fields)
- [ ] User content shown to others → `references/user-content.md` (skipped — no uploads or public content)
- [ ] Shipped assets → `references/user-content.md` (skipped — no bundled images, fonts or logos found)
- [ ] AI features → `references/ai-disclosure.md` (skipped — the app calls no model)
- [x] Accessibility exposure → `references/accessibility-exposure.md` (no consumer checkout, market unknown; the barrier on the invoice form, `root-UX-003`, blocks no purchase, signup or cancelling, so no exposure finding)
- [x] Human checks the present features make relevant → `references/outside-the-repo.md` → root-COMP-003 (vendor agreements; no breach-contact check, since only names and email addresses are stored and no EU or UK market is shown)

## Questions that change the result

1. Are you based in the EU or UK, do you offer the app to people there, or do you track what they do?
   And do people in California use it for personal rather than business purposes? A yes to either
   question firms up `root-COMP-001`; a yes to the first also opens checks skipped here.
2. Is there a separate marketing site with a privacy policy or terms on it? If so, `root-COMP-001` and
   `root-COMP-002` change to checking that the app links to them and records agreement.
3. Will you charge for Invoicely? A paid plan opens the billing and sales-tax checks.

## Seen outside this domain

Nothing new. The exposure that matters most for customer data is already recorded in `root-SEC-001`
and `root-SEC-002`.
