# Hintboxd V1.1 Baseline Audit & Implementation Checklist

Date: 6 December 2026  
Branch: `feat/hintboxd-v1-1` (branched cleanly from `main` @ `8fe6b2885d0ef71b00f758e52f785bdac9b44df8`)  
Toolchain: Node v24.22.3 · npm 11.19.1 · React 19.2 · Framer Motion 12 · Vite 8.4 · `@netlify/blobs` ^10.0.0  
Deploy config: `netlify.toml` (`command = "npm run build"`, `publish = "dist"`, `functions = "netlify/functions"`). Production Netlify deploy SHA was not queried (no live production credentials accessed per policy).

---

## 1. End-to-End Flow Trace (Baseline @ `8fe6b28`)

| Step | Origin & Route | File / Handler | Storage Key & Auth | Payload & Cache Policy | Pre-Consent / Leakage Findings |
|---|---|---|---|---|---|
| **Host create** | Same origin `/` or `/host/` | `src/hintboxd/HostApp.jsx` → `POST /.netlify/functions/results` (`action: "create"`) | Key: `SHA256(H)` in Blobs store `rounds` (strong consistency). Auth: client-generated 64-hex `H`. | `{ action: "create", key: H }` → `{ ok, schemaVersion: 2, quizId: "broke-club", quizVersion: 2, createdAt }`. `Cache-Control: no-store`. | `H` stored in `localStorage` (`hintboxd.host.links.v1`). No HttpOnly host session, no CSRF token, no idempotency key, no expiry (`expiresAt`), no rate limit. |
| **Player resolve** | Same origin `/play.html#<P>` | `src/quizpop/QuizPopApp.jsx` | None — client never validates availability before playing! | No server call on load; reads `location.hash` directly and leaves `#P` in the address bar. | No `resolve` endpoint. Expired/deleted/reused links aren't detected until the very end! Same hostname as Hintboxd (needs separate QuizPop hostname before public promotion). |
| **Quiz start** | Same origin `/play.html#<P>` | `QuizPopApp.jsx` `handleStartQuiz()` → `POST results` (`action: "start"`) | Key: `P`. Sets `startedAt` in Blobs + writes `localStorage.setItem('qp_sync_event', { k: P, e: 'start', t })`. | `{ action: "start", key: P }` → `{ ok, status: "in_progress", startedAt }`. | **DISCREPANCY (01 & 03):** Sends a network write BEFORE player consent and persists raw player token `P` into `localStorage` (`qp_sync_event`)! Host displays live `"Quizzing in process"` pre-consent. |
| **Preview** | Same origin `/` or `/host/` | `src/hintboxd/PreviewModal.jsx` | None | Static modal showing 3 sample prompt strings only. | **GAP (01):** Does not let the host play the real Broke Club game locally in preview mode. |
| **Submit** | Same origin `/play.html#<P>` | `QuizPopApp.jsx` `handleGetResult()` → `syncChoices()` → `POST results` (`action: "send"`) | Key: `P`. Conditional write `onlyIfMatch: etag` with 1 CAS retry. | `{ action: "send", key: P, answers: [0..3] }` → `{ ok, submitted: true, quizId, quizVersion, submittedAt }`. | **DISCREPANCY (01 & 03):** `Get my result` couples submission to unlocking the verdict (no equal-prominence `Keep private` choice!). No withdrawal receipt secret, no idempotency key, no age-eligibility check, no 16 KiB stream byte limit when `Content-Length` is omitted. Early replay check hardcodes Broke Club v1/v2 only. |
| **Report** | Same origin `/host/#<H>` | `HostApp.jsx` → `POST results` (`action: "read"`) + `src/lib/host-analysis.js` | Key: `SHA256(H)`. | Returns full record + `outcome`. `Cache-Control: no-store`. | **DISCREPANCY (01, 02 & 04):** Polls open waiting report every **3s** AND polls up to 15 links on Discover/My links every **8s** (`HostApp.jsx` lines 368–424). Renders long multi-section beginner guide rather than a <60s mobile-first 1-primary + 2-alternative INR shortlist with budget cap, replacement reasons, and collapsed `Why these?`. |
| **Deletion** | Same origin `/host/#<H>` | `HostApp.jsx` `handleDelete()` → `POST results` (`action: "delete"`) | Key: `SHA256(H)`. | Deletes blob and removes from `localStorage`. | No separation between `"Forget on this device"` and `"Delete report everywhere"`. No host `revoke` action distinct from delete. No player withdrawal route. |

---

## 2. Baseline Measurements (Measured Locally @ `8fe6b28`)

- **Automated tests (`npm test`):** 32 / 32 passing (1.46s).
- **Production build (`npm run build`):** Built `dist/` cleanly in 6.50s.
  - `dist/play.html`: 0.49 kB + `play-*.css` (9.72 kB) + `play-*.js` (10.84 kB) + shared `client-utils-*.js` (385.11 kB / 126.9 kB gzip).
  - `dist/index.html` & `dist/host/index.html`: `HostApp-*.css` (32.93 kB) + `HostApp-*.js` (137.77 kB / 43.8 kB gzip) + shared chunk.
- **Public artwork on disk:** **11.25 MiB total**
  - `public/posters/`: 6 files, **5.49 MiB** (`aura-check.jpg` 1,078.5 KB, `survival-mode.jpg` 1,040.7 KB, `broke-club.jpg` 939.5 KB, `night-shift.jpg` 928.9 KB, `main-character.jpg` 881.6 KB, `gift-atelier-bg.jpg` 750.9 KB).
  - `public/quiz-art/`: 53 files, **5.76 MiB** (`instant-camera.jpg` 908.1 KB, `gaming-neon.jpg` 817.9 KB, `music-headphones.jpg` 733.1 KB, `gourmet-feast.jpg` 195.8 KB, `verdict-brunch.jpg` 186.5 KB, `noisy-street.jpg` 167.2 KB, etc.).
- **Polling risk (04):** 100 studio tabs with 15 saved links at 8s interval = ~188 reads/sec sustained; open waiting reports poll every 3s indefinitely.

---

## 3. Keep / Change / Missing Audit Table

| Area | File(s) | Status | Action Required |
|---|---|---|---|
| Frozen Broke Club v1 & v2 engines | `src/lib/broke-club-v1.js`, `src/lib/broke-club-v2.js` | **Keep** | Preserve exact questions, pricing, aura, verdicts, and v1 SHA-256 snapshot. |
| Dual visual identities (Hintboxd Atelier vs QuizPop!) | `src/hintboxd/hintboxd.css`, `src/quizpop/quizpop.css`, `public/posters/*`, `public/quiz-art/*` | **Keep + Optimize** | Keep aesthetic; generate responsive WebP variants + lazy loading + `srcSet`. |
| Quiz catalog & host/player boundary | `src/lib/challenges-catalog.js` | **Change (01, 02)** | Split public quiz registry (`src/lib/quiz-registry.js`) from host descriptions; filter ready quizzes by stable ID (`broke-club`) instead of `DEFAULT_CHALLENGE_INDEX = 2`; keep unreleased covers out of primary send path. |
| Giver create & share flow | `src/hintboxd/HostApp.jsx`, `GiftHero.jsx`, `CreateLinkModal.jsx`, `PreviewModal.jsx` | **Change (01)** | Unify primary CTA as `"Find a gift"`, add INR budget chips (`₹500`, `₹1,000`, `₹2,500`, `₹5,000`, `Flexible`), real local game preview, native Share + Copy + `$10M` message, guest recovery guidance, and `"Revoke / Replace"` + `"Forget on this device"` vs `"Delete everywhere"`. |
| Recipient QuizPop! flow & consent | `src/quizpop/QuizPopApp.jsx`, `play.html` | **Change (01, 03)** | Remove pre-consent `start` ping and `qp_sync_event` token storage; resolve invite availability via POST; clean `#P` via `history.replaceState`; add pilot 18+ eligibility gate; show verdict locally BEFORE optional sharing; equal-prominence `Share choices` / `Keep private` with exact disclosure, `Review answers`, `Sharing details`, `Withdraw shared choices`, and allowlisted `Download scorecard`. |
| Pure gift shortlist engine & INR catalogue | `src/lib/gift-catalogue.js` (new), `src/lib/gift-engine.js` (new), `src/lib/host-analysis.js` | **Missing → Add (02)** | Curated INR catalogue (minor-unit paise, 2 price bands + DIY per interest, CI validation), pure deterministic `recommendGifts` with `quiz` + synthetic `host_observation` adapters, hard budget caps, single-slot replacement (`Already owns`, `Too expensive`, `Wrong taste`) + undo, collapsed `Why these?`. |
| Host session, expiry, withdrawal, rate limits & headers | `netlify/functions/results.mjs`, `src/lib/record-codec.js`, `src/lib/host-storage.js`, `netlify.toml` | **Change / Add (03)** | True 16 KiB stream body cap, HttpOnly host session cookie + CSRF/Origin check, legacy `#H` claim compatibility, 30-day `expiresAt`, `resolve` / `withdraw` / `revoke` / `list` actions, idempotent `send` with withdrawal secret, record-specific quiz replay dispatch, shared rate limits (`429` + `Retry-After`), CSP-Report-Only + hashed-asset immutable caching. |
| Polling removal, image optimization & load testing | `HostApp.jsx`, `scripts/optimize-images.mjs` (new), `scripts/load-test.mjs` (new), `scripts/k6-staging.js` (new) | **Missing → Add (04)** | Zero polling on Discover, single refresh on My links, bounded 15s/30s/60s backoff on waiting report, WebP responsive artwork variants, local & k6 burst test scripts, rollout checklist. |

---

## 4. Sequential Implementation Checklist

- [x] **Baseline Audit:** Branch `feat/hintboxd-v1-1` created, paths traced, asset weights measured, `docs/hintboxd-v1/baseline.md` written.
- [ ] **Pass 02 Foundation + Pass 01 (Gifting Flow & QuizPop Independence):** Build `quiz-registry.js`, `gift-catalogue.js`, `gift-engine.js`, and upgrade both Giver & QuizPop! UIs cleanly without breaking existing tests.
- [ ] **Pass 03 (Trust, Sessions, Expiry, Withdrawal, Rate Limits & Headers):** Harden `results.mjs`, `record-codec.js`, `host-storage.js`, `client-utils.js`, and `netlify.toml`; add full negative, concurrency, isolation, withdrawal, and legacy tests.
- [ ] **Pass 04 (Capacity, Polling Removal, WebP Image Pipeline & Load Harness):** Eliminate unbounded polling, optimize artwork to responsive WebP + JPEG fallback, run synthetic burst harness, and finalize rollout & operations docs.
