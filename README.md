# Hintboxd

Find the right gift without asking.

Hintboxd pairs two intentionally **completely separate visual worlds** so the surprise never leaks:
1. **Hintboxd (`/` and `/host/`):** A warm dark editorial gifting atelier where gift-givers sign in with a passwordless 6-digit email code, create up to **3 active quiz links** at a time, sync all links and gift shortlists across any device, and review a mobile-first shortlist (1 strongest gift idea + up to 2 compact alternatives, INR price bands, single-slot **Replace**, **I'll pick this** + Undo, and a collapsed **Why these?** evidence drawer). Includes built-in **Privacy Policy, Terms of Service, Security Practices, and Cookie Notice** plus **Sign out all devices** and **Delete my account & all links**.
2. **QuizPop! (`/play.html` and `/play.html#<P>`):** A completely separate, bright, playful visual quiz experience (`Broke Club` — *$10M visual challenge*) with **zero Hintboxd branding, zero gift copy, and zero host code in its built bundle**. Players always see their complete personality result locally first, with equal-prominence **Share choices** vs **Keep private**, truthful upfront sharing disclosure, and post-share **Withdraw shared choices**.

## Routes

| Route | Brand / Design | Purpose |
|---|---|---|
| `/` | Dark **Hintboxd** Host Studio | Giver entry with **Find a gift**, preselected active `Broke Club` cover, local interactive quiz preview, **How it works**, **Quiz library**, and **My links**. Routes legacy `/#<hostSecret>` bookmarks to `/host/#<hostSecret>` without query params. |
| `/host/` & `/host/#<hostSecret>` | Dark **Hintboxd** Host Studio | `noindex, nofollow`, `Cache-Control: private, no-store`. Uses `HttpOnly` guest sessions + CSRF protection, bounded waiting refresh (no unbounded polling), INR shortlist controls, `Revoke & replace link`, and separate `Forget on this device` vs `Delete report everywhere`. |
| `/play.html` & `/play.html#<playerToken>` | Bright **QuizPop!** visual quiz | Independent player route. Cleans `#<playerToken>` from the address bar into `sessionStorage`, checks invite availability via allowlisted `resolve`, runs 100% locally until explicit opt-in **Share choices**, supports **Keep private**, **Withdraw shared choices**, offline retry with idempotency keys, and allowlisted PNG scorecard export. |
| `POST /.netlify/functions/results` | Serverless API | Backed by `@netlify/blobs` (`rounds` store, strong consistency). Enforces 16 KiB stream cap, `HttpOnly` sessions + CSRF + Origin allowlist, shared rate limits (`429` + `Retry-After`), 30-day expiry, conditional writes (`onlyIfNew` / `onlyIfMatch`), and non-mutating legacy v1/v2 decoding. |

## Project Structure

- `index.html`, `host/index.html`, `play.html` — Three isolated Vite multi-page React entry points
- `src/hintboxd/` — Hintboxd React components (`HostApp`, `GiftHero`, `CreateLinkModal`, `PreviewModal`, `ShortlistReport`, `LoginModal`, `AccountModal`, `PoliciesView`, `ClueArcShowcase`, `HowItWorksTutorial`, `ScrollBackdrop`, `HintboxdFooter`, `PosterCarousel3D`)
- `src/quizpop/` — Standalone QuizPop! components (`QuizPopApp`, `AnimatedCashCounter`, `ConfettiBurst`)
- `src/components/ResponsiveImage.jsx` — `<picture>` wrapper for responsive AVIF/WebP/JPEG fallback rendering
- `src/lib/` — Pure core modules:
  - `broke-club-v1.js` (frozen 30Q ₹100cr legacy edition) & `broke-club-v2.js` (active 15Q `$10M` visual edition)
  - `quiz-registry.js` (allowlisted immutable public quiz & version registry)
  - `gift-catalogue.js` (curated India-first INR gift catalogue with paise minor units & CI validation)
  - `gift-engine.js` (pure deterministic shortlist engine + `host_observation` future adapter)
  - `host-analysis.js`, `record-codec.js` (schema v3 + legacy v1/v2 decoder), `challenges-catalog.js`, `client-utils.js`, `host-storage.js`
  - `quiz-art-manifest.js` (isolated player art manifest) & `poster-manifest.js` (host poster manifest)
- `public/posters/`, `public/quiz-art/`, `public/optimized/` — Source JPEGs + generated 320/640/960w AVIF/WebP and progressive JPEG fallbacks
- `netlify/functions/results.mjs` — Hardened serverless API handler
- `scripts/` — `optimize-images.mjs`, `load-test.mjs` (local disposable-store burst harness), `k6-staging.js` (staging burst test)
- `test/` — Automated Node test suite (43 tests)
- `docs/hintboxd-v1/` — V1.1 handoffs, `baseline.md`, and `IMPLEMENTATION-REPORT.md`

## Local Setup & Verification

Requirements: Node.js 20+ LTS and npm.

```bash
npm install
npm run optimize:images   # regenerate responsive AVIF/WebP variants if artwork changes
npm run build
npm test                  # 41 automated unit, API, integration, guardrail, and asset tests
npm run load-test         # local disposable-store synthetic concurrency & burst test
```

For fast UI development (hot reload):

```bash
npm run dev
```

For full local testing including Netlify Functions and local Blobs emulation:

```bash
npm run dev:netlify
```

## Staging Deployment & Email Login Setup

To enable real email delivery for 6-digit login codes on Netlify staging/production, set:
- `RESEND_API_KEY` — API key from Resend (free tier includes 3,000 emails/month)
- `AUTH_EMAIL_FROM` — optional verified sender address (e.g., `Hintboxd <login@yourdomain.com>`)

On `localhost` without `RESEND_API_KEY`, the login modal automatically displays a local dev preview code so you can test the full sign-in flow offline. Live deployments without `RESEND_API_KEY` fail closed (`503`) and never leak codes.

See [docs/hintboxd-v1/IMPLEMENTATION-REPORT.md](docs/hintboxd-v1/IMPLEMENTATION-REPORT.md) for full staging deployment, `k6` burst testing (`scripts/k6-staging.js`), credit-monitoring thresholds, and rollback instructions.

## Privacy & Token Hygiene

- Never paste real `#H`, `#P`, session cookie, or withdrawal tokens into git commits, screenshots, logs, issues, or prompts.
- Invitations expire automatically after 30 days, players can withdraw shared choices at any time via their withdrawal receipt, and hosts can revoke or permanently delete reports from **My links**.
