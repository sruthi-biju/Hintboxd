# Hintboxd V1.1 Implementation Report

**Branch:** `feat/hintboxd-v1-1` (branched from `main` @ `8fe6b28`)  
**Status:** Ready for owner review & isolated staging deployment — **NOT pushed to `main` and NOT deployed to production.**  
**Paid Infrastructure Introduced:** None ($0 additional cost; `sharp` added as a free build-time devDependency).

---

## 1. Completed Changes by Handoff Brief

| Brief | Commit | Key Changes |
|---|---|---|
| **00 · Baseline Audit** | `afb11ed` | Audited the existing repository against all five briefs; documented flow trace, baseline disk artwork weight (`11.25 MiB`), keep/change/missing matrix, and implementation checklist in `docs/hintboxd-v1/baseline.md`. |
| **02 · Gift Engine & Registry** | `f23f15c` | Added immutable allowlisted `src/lib/quiz-registry.js` (`broke-club/1` frozen, `broke-club/2` active, explicit legacy pending upgrade guard), curated India-first INR `src/lib/gift-catalogue.js` (28 items across all 9 categories with paise minor units, 2+ price bands + DIY/≤₹500 options, CI validation), and pure deterministic `src/lib/gift-engine.js` (`RECOMMENDATION_RULES_VERSION = '1.0.0'`, distinct-context scoring counting each question once, conflict detection, hard INR budget caps, single-slot replacement + Undo, and future non-quiz `host_observation` evidence adapter). Integrated into `src/lib/host-analysis.js`. |
| **03 · Trust, Access & Limits** | `f9a4157` | Upgraded `src/lib/record-codec.js` to schema v3 (`expiresAt` = 30 days, `status`, `ownerId`, `invitationId`, `submitIdempotencyKey`, `requestDigest`, `withdrawalDigest`; non-mutating legacy v1/v2 decode). Hardened `netlify/functions/results.mjs` with true 16 KiB stream byte cap even without `Content-Length`, `HttpOnly; Secure; SameSite=Lax` guest host session cookie (`hb_host_session`) + CSRF header + Origin allowlist, strict public allowlist `resolve`, idempotent `create`/`send`, timing-safe player `withdraw`, `revoke`, capped `list` (max 20), `claim` for legacy `#H` links, privacy-safe no-op `start`, `ageEligible=false` server guard (`403`), and shared Blobs rate limiting returning `429` + `Retry-After`. Updated `src/lib/host-storage.js` (stops storing new long-lived host read secrets in `localStorage`) and `netlify.toml` (CSP-Report-Only, cache rules). |
| **01 · Giver Flow & QuizPop!** | `00f21ab` | Rebuilt `src/quizpop/QuizPopApp.jsx` & `play.html` into an independent QuizPop! experience: cleans `#P` from address bar into `sessionStorage`, checks availability via `resolve`, renders QuizPop-only unavailable/expired/used states (never redirects to host), removes all pre-consent pings and `qp_sync_event`, adds upfront sharing notice + `Sharing details` modal + 18+/local-only radio option, shows full verdict immediately locally, adds equal-prominence `Share choices` / `Keep private`, `Review answers`, `Withdraw shared choices`, offline retry with stable `idempotencyKey`, allowlisted PNG scorecard export, and standalone replay. Rebuilt `src/hintboxd/HostApp.jsx`, `GiftHero.jsx`, `CreateLinkModal.jsx`, `PreviewModal.jsx`, and new `ShortlistReport.jsx`: unified `"Find a gift"` CTA, single preselected active cover on Discover, local interactive quiz preview, INR budget chips, mobile-first 1-strongest-idea shortlist + 2 alternatives + single-slot `Replace` + `I'll pick this` + Undo + collapsed `Why these?`, `Revoke & replace link`, separate `Forget on this device` vs `Delete report everywhere`, and **zero `setInterval` polling**. |
| **04 · Capacity & Artwork** | `a9a272f` | Built `scripts/optimize-images.mjs` (generating 320/640/960w AVIF + WebP + compact progressive JPEG fallbacks for all 59 images into `public/optimized/`), split `src/lib/quiz-art-manifest.js` (zero poster/gift strings) from `src/lib/poster-manifest.js`, added `src/components/ResponsiveImage.jsx` across all Hintboxd and QuizPop image surfaces with explicit dimensions, `srcSet`, `sizes`, `loading="lazy"`, and `fetchPriority="high"` strictly on active cover/question. Prefetches at most 1 round ahead using 320w WebP. Added `scripts/load-test.mjs` (local disposable-store burst harness) and `scripts/k6-staging.js` (staging k6 profile). |
| **Email Auth, 3-Link Cap & Policies** | (latest commit on `feat/hintboxd-v1-1`) | Added passwordless 6-digit email OTP login (`auth_request`, `auth_verify`, `auth_logout`, `auth_delete_account`) backed by Netlify Blobs + Resend REST API (with localhost-only dev preview and fail-closed `503` on live hosts without `RESEND_API_KEY`). Enforced mandatory email login for link creation, authoritative **max 3 active links** cap (freed on revoke/delete/withdraw/expiry), cross-device `hostMeta` sync (`update_meta` + `list`), **Sign out all devices** (`sessionVersion` bump), **Delete my account & all links**, and built-in **Privacy Policy, Terms of Service, Security Practices, and Cookie Notice** (`src/hintboxd/PoliciesView.jsx`). QuizPop! remains 100% login-free and isolated for recipients. |

---

## 2. Measured Verification Actuals

### Automated Tests (`npm test`)
- **43 / 43 passing** (0 failures, ~334 ms runtime) across:
  - `test/broke-club-v1.test.js` (frozen v1 SHA-256 snapshot & regression baselines)
  - `test/broke-club-v2.test.js` (15Q USD edition & local artwork checks)
  - `test/gift-engine.test.js` (all `02-Gift-engine.md` test cases + INR catalogue validation + `host_observation` adapter)
  - `test/host-analysis.test.js` & `test/host-storage.test.js`
  - `test/results-api.test.js` (cross-owner A vs B isolation, 20 simultaneous writes → 1 winner / 19 conflicts, revoke vs submit race, CSRF, Origin, 16 KiB stream cap without `Content-Length`, idempotency, withdrawal, 30-day expiry, rate-limit `429`, `ageEligible=false` `403`, legacy v1 claim)
  - `test/http-integration.test.js` (built `dist/` routes + end-to-end API flow)
  - `test/static-guardrails.test.js` (built `dist/play.html` + chunk isolation from host/Hintboxd/gift strings, zero `setInterval` polling, global English copy)
  - `test/assets-capacity.test.js` (AVIF/WebP/fallback completeness, byte budgets, quiz-art manifest isolation)

### Artwork & Mobile Transfer Actuals (`npm run optimize:images` + `npm run build`)

| Metric | Baseline (Raw JPEGs) | Optimized V1.1 Actual | Target (`04`) |
|---|---:|---:|---:|
| Posters (6 files) on disk vs 320w AVIF / 320w WebP | 5,755 KB | 93 KB AVIF / 151 KB WebP | — |
| Quiz Art (53 files) on disk vs 320w AVIF / 320w WebP | 6,036 KB | 391 KB AVIF / 613 KB WebP | — |
| **Total 59 assets** vs 320w AVIF / 320w WebP | **11,792 KB (11.25 MiB)** | **484 KB AVIF / 764 KB WebP** | — |
| Cold QuizPop first mobile view (HTML+CSS+JS gzip + 320w AVIF) | ~1,100+ KB | **140.4 KB** | ≤ 750 KB |
| Cold Hintboxd first mobile view (HTML+CSS+JS gzip + AVIF) | ~1,900+ KB | **220.9 KB** | ≤ 750 KB |
| Cold full 15Q QuizPop session (all 53 art images, 320w AVIF / WebP) | ~6,200+ KB | **521.8 KB AVIF / 738.7 KB WebP** | ≤ 2,000 KB |

*Note: Measured cold transfer figures sum gzipped built assets + responsive AVIF/WebP image bytes from disk and exclude optional Google Fonts. Real network transfer on 4G mobile (including font payloads and TLS) must be confirmed in staging DevTools.*

### Local Synthetic Burst & Concurrency Test (`npm run load-test`)
Executed in-process against a disposable in-memory Netlify Blobs mock (**NOT** a live Netlify Functions + Blobs staging test):
- **Mixed workload:** 400 operations (100 creates / 25%, 100 valid submits / 25%, 160 reads / 40%, 40 revokes / 10%) across 12 isolated host sessions in waves up to 30 concurrent workers.
- **In-process latencies:** Read p95 = **2.46 ms**, Submit p95 = **2.15 ms**, Create p95 = **3.23 ms**, Revoke p95 = **2.30 ms**.
- **Correctness & isolation gates:** `unexpectedErrors: 0` (0.00%), `crossOwnerLeaks: 0`, `lostWrites: 0`, `duplicateSubmitsAccepted: 0`, 20-way simultaneous submit burst → **1 winner / 19 conflicts**. All 281 created test invitations deleted on teardown.

---

## 3. Unresolved Issues & Live Staging Checks Still Required

The following items cannot be verified purely in local offline tests and **must be completed in an isolated staging environment before any public release**:

1. **Separate Public Hostname for QuizPop!:**  
   `/play.html` currently ships from the same origin as Hintboxd. For maximum surprise hygiene (`01-Gifting-flow.md` & `03-Trust-and-access.md`), bind a separate QuizPop hostname (or dedicated Netlify staging/production site pointing to `play.html` + public assets + `POST /.netlify/functions/results` player actions) so the link domain itself never mentions Hintboxd.
2. **Live Staging Netlify Blobs & `k6` Burst Verification:**  
   Run `scripts/k6-staging.js` against an isolated staging Netlify site and isolated Blobs store after checking Netlify plan limits and spend caps. Record real staging p95 read/submit latency, Blobs throughput, 429 behavior, and credit burn.
3. **Real Mobile & In-App Browser Testing (WhatsApp, Instagram, 320px/390px):**  
   Live Chrome debugging was unavailable in this local workspace. Before public launch, manually test fresh and legacy `/#H` and `/play.html#<P>` links in WhatsApp in-app browser, Instagram in-app browser, iOS Safari, Android Chrome (320px & 390px), and a clean desktop profile — checking OG preview cards, clipboard copy, native Web Share sheet, keyboard focus, reduced motion, and surprise/disclosure comprehension.
4. **Legal & Minor-Consent Review (India DPDP / 18+):**  
   QuizPop currently implements the conservative pilot gate (explicit 18+ vs Under 18 / local-only radio choice; `ageEligible=false` blocks server transfer with `403`). Have legal counsel confirm final privacy copy, operator contact details, retention periods, and minor-consent mechanics before opening beyond the adult pilot.
5. **Optional Managed OIDC Login (Deferred, Not Blocking Guest Pilot):**  
   Cross-device optional sign-in is intentionally deferred to avoid introducing paid auth infrastructure without approval. Guest `HttpOnly` sessions + CSRF work out of the box today.
6. **CSP Enforcement:**  
   `netlify.toml` currently sets `Content-Security-Policy-Report-Only`. Review browser console reports in staging before promoting to enforcing `Content-Security-Policy`.

---

## 4. Required Credentials & Environment Variables

| Credential / Env Var | Required Now? | Purpose |
|---|---|---|
| Netlify Site Link + Blobs (`rounds` store) | Required for staging/prod deploy | Standard Netlify site deployment (free/existing tier). No custom API keys needed when running inside Netlify Functions. |
| `RESEND_API_KEY` | **Required for live email OTP login** | Free Resend API key (3,000 emails/month free tier) used by `netlify/functions/results.mjs` to deliver 6-digit one-time login codes. Localhost development uses an automatic local preview code; live deployments fail closed with `503` until set. |
| `AUTH_EMAIL_FROM` | Recommended for live deploy | Verified sender address in Resend (e.g. `Hintboxd <login@yourdomain.com>`). Defaults to `Hintboxd <onboarding@resend.dev>` for initial testing. |
| `STAGING_BASE_URL` | Required for `k6` staging test only | Passed to `k6 run scripts/k6-staging.js` to target an isolated staging deployment. |

---

## 5. Staging Deployment, Verification & Rollback Instructions

> **Do NOT deploy to production or merge to `main` without explicit owner approval.**

### A. Push Branch & Create Isolated Staging Site
1. Push branch `feat/hintboxd-v1-1` to GitHub:
   ```bash
   git push -u origin feat/hintboxd-v1-1
   ```
2. In Netlify, create a **separate staging site** (or isolated branch deploy with its own separate Blobs store) tracking `feat/hintboxd-v1-1`:
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Functions directory: `netlify/functions`
3. Verify Netlify billing/credit alerts are configured at 50%, 75%, and 90% before running load tests.

### B. Staging Smoke & Load Verification
1. Open the staging Hintboxd URL on mobile (390px) and desktop:
   - Click **Find a gift** → set INR budget & local nickname → **Create link** → copy QuizPop link.
2. Open the QuizPop link in an incognito window (and test WhatsApp / Instagram preview cards):
   - Confirm neutral OG title/description (`Broke Club · QuizPop`), zero Hintboxd/gift mentions, and clean address bar after load.
   - Verify **Under 18 / local-only** blocks server transfer and **Keep private** sends zero data.
   - Complete a fresh link with **18+** → verify full verdict renders locally before sharing → click **Share choices** → verify **Withdraw shared choices** removes clues immediately.
   - Complete another invite → open Host Studio **My links** → verify 1 strongest gift idea + INR range + `I'll pick this` + `Replace` + `Adjust budget` + collapsed `Why these?` → test **Delete report everywhere**.
3. Run the staging burst test (only after confirming staging spend caps):
   ```bash
   STAGING_BASE_URL="https://<your-staging-site>.netlify.app" k6 run scripts/k6-staging.js
   ```
   Abort immediately if any cross-owner leak occurs, cost ceiling is approached, or unexpected failures exceed 2% over 30 seconds.

### C. Production Promotion & Rollback
- **Promote:** Only after staging smoke checks, mobile/WhatsApp checks, and owner sign-off, merge `feat/hintboxd-v1-1` into `main` and deploy. Immediately run 1 disposable synthetic end-to-end journey and delete it.
- **Rollback:** In Netlify Deploys, click **Publish deploy** on the last known good production deploy (schema v3 decoder and v2/v1 records remain backward-compatible; never restore revoked grants or replay deleted records).
