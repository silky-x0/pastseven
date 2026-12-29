# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

An installable PWA, designed for phones first.

## Stack

- Static site built with Vite, plain TypeScript and vite-plugin-pwa. No UI framework.
- Hosted on Cloudflare Pages.
- Data is static JSON, one set per Topic. A scheduled GitHub Actions Run executes the Horizon pipeline (a pinned dependency, not a fork) and commits its output to a `data` branch.
- Run cadence is set by the repo variable `RUN_EVERY_HOURS`, 8 at launch.
- A TypeScript backend may come later. It would sit behind the same JSON layout, which is the contract the app reads.
- AI provider is Inferway, with the model Qwen4 35B-A3B Uncensored. Its published policy says text prompts are neither logged nor used for training, as ADR 0005 requires. Groq is the fallback and needs Zero Data Retention switched on in its Data Controls settings.

See `docs/adr/0001-static-files-no-backend.md` and `docs/adr/0002-horizon-as-pinned-dependency.md`.

## Users

Anonymous Readers, mostly on phones. They check the news 1 to 3 times a day, want to know what matters, and want to be done in about 5 minutes. There are no accounts.

## Product Purpose

Past Seven is a free, public, English-only news reader with ten shared Topics:

- Technology
- Science
- Business & Finance
- Politics & Policy
- World / Geopolitics
- Legal, Crime & Civic
- Health
- Environment
- Sports (news only, no live scores)
- Culture, Entertainment & Lifestyle

Each Run gathers from public Sources that need no login. AI gives each Item a Score from 0 to 10 for how much it is worth the time of a Reader who follows its Topic, so a Score is relative to the Topic. Only Items at or above the Threshold (7.0 by default) are published: about 2 to 5 Stories per Topic per Run, fewer when a Topic is quiet, with at most two Items per Story. Each Run writes one Digest for every Topic with at least 2 new Items.

## Positioning

A short list that ends. Every Item shows its Score. There is no infinite scroll, no ads, no account and no tracking cookies. Every Item links out to its original Source. The name Past Seven refers to the Threshold.

## Operating Context

- Three Runs a day at launch, one every 8 hours. The cadence is adjustable.
- A Feed covers the last 30 days.
- Saved Items and Followed Topics live only on the Reader's device.
- The last loaded Feed and the Reader's Saved Items work offline.

## Capabilities and Constraints

- An Item shows a headline, a short summary, its Score, its Source and a link. It never shows the full text of the original. See `docs/adr/0003-public-sources-and-link-only-items.md`.
- Only Sources that need no login are used.
- Sports is news only. No live scores.
- Analytics: Cloudflare Web Analytics (cookie-free) or none. Still open.

## Evidence on Hand

None yet. There are no real Items, no logo, no screenshots and no Readers. Mockups use labeled synthetic sample data. Future work must not present invented headlines, metrics or testimonials as real.

## Product Principles

1. Finite over endless. A Feed is a short list that ends, so a Reader can finish it.
2. The Score is shown, not hidden. Every Item carries its Score, and the Threshold decides what is published.
3. Point away to the Source. Past Seven summarises and links. It never replaces the original.
4. Nothing about the Reader leaves the device. No accounts, no tracking cookies, and Saved Items and Followed Topics stay local.
5. Cheap to run. Static files on free hosting, refreshed by scheduled Runs, with no server to pay for or maintain.

## Accessibility & Inclusion

- Meets WCAG 2.2 AA.
- Works with screen readers and with the keyboard alone.
- Respects the reduced motion setting.
- The theme follows the system light or dark setting.
