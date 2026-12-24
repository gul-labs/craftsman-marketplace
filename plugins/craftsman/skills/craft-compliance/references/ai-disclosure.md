# AI Disclosure and Claims

Covers telling people they are dealing with AI, professional personas, marking generated media,
marketing claims about AI, using someone's likeness, and training on user data. It ends with the
uses that should make you stop and refer. Personal data in prompts and vendor retention settings
belong to `craft-ai` → `references/data-privacy.md`.

All verified 2026-12 at the linked source unless the row says otherwise.

## Contents

- [Audit](#audit)
  - [When this applies](#when-this-applies)
  - [Stop and refer](#stop-and-refer)
  - [What to look for in the code](#what-to-look-for-in-the-code)
  - [How to word the finding](#how-to-word-the-finding)
- [What good looks like](#what-good-looks-like)
- [Human checks](#human-checks)
- [Rules and dates](#rules-and-dates)
- [US rules](#us-rules)
- [EU rules](#eu-rules)
- [Goes stale first](#goes-stale-first)

## Audit

### When this applies

| Rule | Reaches a product when | A typical pre-revenue app with a few hundred users? |
|---|---|---|
| EU: say it is AI | People in the EU interact with an AI system it offers under its own name, wherever the company is based. Exempt: where it is obvious, which the EU reads narrowly, and simple rule-based replies. No size floor | Yes with an EU market signal and a chat feature |
| EU: mark generated media | It generates or substantially alters images, audio, video or text. Exempt: spelling and grammar edits, code and structured data, ranking of existing content | Yes with an EU market signal and a generator |
| US companion-chatbot laws (California, New York, Washington, Oregon and others) | The bot is built to keep an ongoing social or emotional relationship. California exempts bots used only for customer service, business operations, productivity or technical help | Support bot or writing tool: no. AI friend, partner or character: yes |
| California health-professional wording | An AI's name, copy or replies imply that a licensed health professional is giving the care or advice, and Californians use it | Only for "Dr. Ava" or "AI therapist" with Californian users |
| US law on deceptive claims, personas included | It markets anything to US consumers. No size floor | Yes |
| Likeness and voice | It uses or generates a real, identifiable person | Only if that feature or ad exists |

Two myths to correct. The EU duty is not limited to high-risk systems or large companies: a small
support chatbot is covered. And most US states have no general rule that every chatbot must identify
itself; the state laws are mostly about companions, minors and bots that mislead.

### Stop and refer

These uses carry far heavier rules. If the code does one, do not assess it. Record a 🟡 finding that
names the feature and the file, say "get legal advice before launch or further use", and move on.
Raise it to 🔴 when the product is live in a market whose rule is already in force.

| Trigger in code or copy | Why |
|---|---|
| Ranking applicants, scoring CVs or interviews, monitoring or allocating work | EU high-risk list, from 2 December 2027. Colorado notice and human-review duties from 1 January 2027 |
| Credit scoring, tenant screening, insurance pricing or eligibility | Same, plus existing lending and credit-report laws |
| Grading, admissions, proctoring | EU high-risk list; Colorado for education access |
| Emotion detection from face or voice | Banned in the EU at work and in education, except for medical or safety reasons. High-risk elsewhere |
| Inferring race, religion, politics, health or orientation from face or voice | Sorting people by race, politics, religion, sex life or orientation this way is banned in the EU |
| "Undress", nudify or sexual face-swap output, or an image generator with no safeguard against it | Banned in the EU since 2 December 2026, including where reasonable safeguards are missing. US state laws also apply |
| Collecting face images from the web to build a recognition database | Banned in the EU |
| Therapy or crisis support by AI | State mental-health chatbot laws, health data and safety protocols together |

### What to look for in the code

| Signal | Reading |
|---|---|
| Chat component calling a model, with no "AI" in its heading, first message or input area | `verified` |
| The only mention of AI is in the terms or privacy page | `verified`. EU guidance says this is not enough |
| Label says only "assistant" or a human first name, with a photo | `verified`. EU guidance treats "assistant" alone as unclear |
| System prompt with "you are Dr.", "you are a licensed", "act as a lawyer", "never say you are an AI", "pretend to be human" | `verified`; the strongest signal in this file |
| Voice agent or outbound call with no spoken notice at the start | `verified`; calls have their own consent rules → `messaging.md` |
| Medical, legal, tax or veterinary answers with no notice next to the answer | `verified` |
| Companion or character app: `relationship`, `girlfriend`, `persona` tables with memory; no self-harm handling | `verified` for the code |
| Generated images, audio or video served with no visible label and no embedded marker | `verified` for the label. Upstream marking is `inferred` until a served file is inspected |
| Image pipeline that re-encodes output. `sharp` drops metadata unless told to keep it, and screenshots or format changes do the same | `verified` that the step exists |
| Landing page: "replaces your lawyer", "as good as a doctor", "99% accurate", "earn $10k a month", "bias-free" | `verified` that the claim is made; support for it is `unverified-from-repo` |
| "Powered by AI" on a feature with no model call, or run by people | `verified` |
| Voice cloning or face upload with no consent step; celebrity names in presets | `verified` |
| Customer data fed to a training or fine-tuning job, where the policy says data is not used for training | `verified` when both files are cited → `claim-verification.md`. Embeddings made by calling a fixed model train nothing. An index shared across customers is a separate question: compare the exact promise with how each query is limited to one customer |

**Disclosure and professional claims are two checks.** First, does the screen say it is AI? Whether it must
depends on the market rules above. Second, does a name, persona or line of copy present the AI as a
licensed professional (doctor, lawyer, vet, therapist)? A label or disclaimer does not undo that. The
general rule reaches any product sold to US consumers: an untrue or untested claim can be a misleading one.
California's wording rule is market-specific: health professions, with Californian users shown. A vet
persona is not human health care, so rest that finding on the general rule and the harm a wrong dose can
do, and say so. (California's definition covers professions licensed in the same division of its code,
which on its text includes vets; no case under it was found.)

### How to word the finding

> 🟡 "The support chat is called 'Emma', shows a photo of a person and never says it is AI. If you
> have customers in the EU, the rules there require it to say so from the first message. Everywhere,
> people who find out later tend to lose trust. Adding 'AI assistant' to the heading fixes it."

> 🔴 "The app presents its chatbot as 'Dr. Lee, licensed therapist' and never says it is AI. A user in crisis
> could rely on it. That can be a misleading claim to any US customer, and California has its own rule on
> AI that implies a licensed health professional. Rename it, and get legal advice before going further."

> 🔴 "The chat calls itself 'your vet', gives medicine doses, and never says it is AI. An owner who follows a
> wrong dose can harm the animal. No vet is involved, so the name can mislead US customers, which federal
> rules on advertising claims cover. Call it AI pet-care help and send dosing questions to a real vet."

> 🟡 "The home page says the tool 'replaces your lawyer', and nothing in the repo shows it was tested
> against one. Remove the line or replace it with something you can show."

🔴: a professional persona that gives advice people act on (doses, diagnoses, legal steps) with no AI
notice; or a prompt that tells the model to deny being AI, in a market whose rule is in force. 🟡: the same
persona with a clear notice, which lowers the harm but not the claim; or a missing AI label alone.

**`class` for each finding:** `ai-professional-persona` (a missing notice goes in the same finding) ·
`ai-not-disclosed` · `ai-media-not-marked` · `unsupported-ai-claim` · a real person's face or voice without
permission, `likeness-no-consent` · a "Stop and refer" use, `high-risk-ai-use`. Training against the policy
is `claim-contradicts-code`.

Do not write: "The chatbot violates the EU AI Act: €15M fine." Give the condition (EU users), what
the code does, and call the figure a maximum. For a small company it is the lower of the two caps.

## What good looks like

- **Label at the point of use.** The chat heading says "AI assistant", and the first message says it
  too. A voice agent says so in its first sentence. A name and avatar are fine beside the label.
- **An honest answer when asked.** The system prompt tells the model to say it is an AI. Never
  instruct it to deny this. A prompt alone does not guarantee the reply, so keep the visible label.
- **Subject, not profession.** "AI help with contract questions", not "your AI lawyer". Next to the
  answer, say it is general information, may be wrong, and who to contact. A disclaimer does not
  repair a name or claim that says the opposite.
- **Companions.** Notice at the start and at intervals, a self-harm protocol that points to crisis
  help and is published, and limits for minors. Refer to a lawyer before launch: details differ by
  state, and several laws start in 2027.
- **Chat that minors use.** When copy or features show children or teenagers use the chat, say so and
  refer to a lawyer: California's companion-chatbot law adds protections for minors, so first settle
  whether the bot is a companion, and `children-sensitive-data.md` applies either way.
- **Generated media.** Two layers: a machine-readable marker, and a visible label on realistic
  people, places or events. A model vendor's marking counts, but the product stays responsible, so
  download a served file and check that the marker survived. Ask the owner before preserving all
  metadata, since it can include prompts or location.
- **Claims.** Each accuracy, comparison, savings or earnings claim has a dated test or source in the
  repo. If there is none, soften or remove it.
- **Likeness and voice.** Recorded permission from the person before cloning or use in an ad, a block
  on named public figures, and a removal route → `user-content.md`.
- **Training.** Off unless users were told clearly. If the policy changes to allow it, tell existing
  users and ask before using data collected under the old promise. The FTC has warned that quietly
  loosening terms after the fact may be unfair or deceptive.

## Human checks

- Whether the product has users in the EU, California, New York or Washington. The owner's analytics.
- What tests support each claim. The owner.
- Whether anyone gave permission for a voice, face or testimonial. The owner's records.
- Whether the served file still carries the vendor's marker. Anyone with a downloaded sample.
- Whether a "human reviewed" promise is true. The person said to be reviewing.

## Rules and dates

## US rules

| Rule | Enforced by | Maximum, and what is realistic |
|---|---|---|
| California companion chatbots, [Business and Professions Code 22601 to 22605](https://california.public.law/codes/business_and_professions_code_section_22605), since 1 January 2026; annual reports from 1 July 2027 | Private claimants | $1,000 per violation or actual damages, whichever is greater, plus legal fees |
| California health-professional wording, [Business and Professions Code 4999.9](https://california.public.law/codes/business_and_professions_code_section_4999.9), since 1 January 2026; professions covered, [4999.8](https://california.public.law/codes/business_and_professions_code_section_4999.8); vets licensed in the same division, [4826](https://california.public.law/codes/business_and_professions_code_section_4826) | Licensing boards | Each use counts separately. No case found |
| California bots that hide being a bot to sell or sway a vote, [Business and Professions Code 17941](https://california.public.law/codes/business_and_professions_code_section_17941) | Not named in the section | A clear notice removes the exposure |
| New York companion chatbots, since 5 November 2025 | State only | Maximum $15,000 a day ([survey, September 2026](https://fpf.org/wp-content/uploads/2026/09/FPF-U.S.-Chatbot-Regulations-Report-R3.pdf)) |
| Maine: bots in trade that could be taken for a person, since 24 September 2025 (same survey) | State | Not confirmed |
| Washington companion chatbots, [HB 2225](https://lawfilesext.leg.wa.gov/biennium/2025-26/Pdf/Bills/Session%20Laws/House/2225-S.SL.pdf). Not in force today; starts **1 January 2027**. Oregon SB 1546 starts the same day (same survey) | Washington: consumer protection act, with private suits. Oregon: private suits | Oregon: $1,000 or actual damages, whichever is greater |
| Colorado automated decisions, [SB 26-189](https://leg.colorado.gov/bills/sb26-189). Not in force today; starts **1 January 2027** | Attorney General only | 60 days to correct a problem, until 2030. A pause on enforcement during a court challenge was reported in December 2026 and not confirmed here: check before relying on the date |
| US deceptive claims, FTC Act | FTC | [DoNotPay](https://www.ftc.gov/news-events/news/press-releases/2025/02/ftc-finalizes-order-donotpay-prohibits-deceptive-ai-lawyer-claims-imposes-monetary-relief-requires): $193,000. [Air AI](https://ftc.gov/news-events/news/press-releases/2026/03/air-ai-its-owners-will-be-banned-marketing-business-opportunities-settle-ftc-charges-company-misled), over earnings and refund claims: proposed $18M judgment, largely suspended, $50,000 to pay |
| California likeness and voice, [Civil Code 3344](https://california.public.law/codes/civil_code_section_3344) | The person | At least $750 or actual damages, plus profits |
| New York ads with AI-generated performers, General Business Law 396-b, since 9 June 2026 | State | $1,000 first, $5,000 after (reported; statute text not read) |

## EU rules

| Rule | Enforced by | Maximum, and what is realistic |
|---|---|---|
| EU [AI Act](https://eur-lex.europa.eu/eli/reg/2024/1689/oj/eng), Article 50: disclosure since 2 August 2026; [guidelines](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ:C_202606005) | National authorities | Maximum €15M or 3% of turnover; the lower of the two for small firms. No fine on a small firm was found |
| EU marking of generated media, same article. Generators already on the market had until 2 December 2026, under the [2026 amendment](https://eur-lex.europa.eu/eli/reg/2026/1744/oj/eng) | Same | Same |
| EU banned uses (Article 5) and high-risk uses (Annex III, from 2 December 2027 under the same amendment) | Same | Banned uses: maximum €35M or 7%; the lower for small firms |

## Goes stale first

**Goes stale first.** State chatbot laws: several more start on 1 January and 1 July 2027, so check
the survey's current edition before naming a state. Then the first EU fines, and any further delay
to the EU high-risk date.
