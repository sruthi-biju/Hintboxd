# Hintboxd

Play first. Pick later.

Hintboxd pairs two intentionally **completely different visual worlds** so the surprise never leaks:
1. **Hintboxd (`/` and `/host/`):** A dark, moody, cinema-poster studio inspired by vintage pulp paperbacks and editorial game UIs — featuring an interactive 3D cover-flow challenge carousel, curved arc gallery, animated Persona-style stat meters, evidence-linked gift clues, and an itemised decision receipt.
2. **QuizPop! (`/play.html` and `/play.html#<P>`):** A completely separate, bright, playful BuzzFeed-meets-candy-pop viral quiz site (graph-paper cream, scalloped cherry-pink header, animated rolling cash counter, pastel choice cards, rubber-stamp reactions, and confetti verdict) with **zero Hintboxd branding and zero gift/host code in its bundle**.

## Routes

| Route | Brand / Design | Purpose |
|---|---|---|
| `/` | Dark **Hintboxd** cinema showcase | Neutral game showcase with 3D cover-flow carousel (zero gift copy). Automatically routes legacy `/#<hostSecret>` bookmarks to `/host/#<hostSecret>` without query params. |
| `/host/` & `/host/#<hostSecret>` | Dark **Hintboxd** Host Studio | `noindex, nofollow`. `Discover`, `Quiz library`, and `My links` tabs; create challenges, copy player vs. private host links, refresh results, view animated outcome HUD + evidence-linked gift clues + itemised receipt, and delete challenges. |
| `/play.html` & `/play.html#<playerToken>` | Bright **QuizPop!** BuzzFeed-style quiz | Standalone player experience. Full local verdict visible before sharing; explicit **Play without sharing** option; optional **Share all choices with challenger** action. |
| `POST /.netlify/functions/results` | Serverless API | Backed by `@netlify/blobs` (`rounds` store, strong consistency). Replays runs server-side, enforces conditional writes (`onlyIfNew` / `onlyIfMatch`), and decodes legacy v1 records without mutation. |

## Project Structure

- `index.html`, `host/index.html`, `play.html` — Three isolated Vite multi-page React entry points
- `src/hintboxd/` — Dark cinematic Hintboxd React components (`HintboxdLogo`, `PosterCarousel3D`, `ArcGallery`, `PreviewModal`, `HintboxdHomeApp`, `HostApp`) and styles
- `src/quizpop/` — Bright BuzzFeed-style player quiz React components (`QuizPopApp`, `AnimatedCashCounter`, `ConfettiBurst`) and styles
- `src/lib/broke-club-v1.js` — Frozen `broke-club` v1 single source of truth (30 questions, pricing, aura, day formula, verdicts, roasts, currency formatter, `replayRun`)
- `src/lib/host-analysis.js` — Host-only structured gift clue engine (imported only by `/host/` and tests)
- `src/lib/record-codec.js` — Schema v2 record builder & non-mutating legacy v1 decoder
- `src/lib/challenges-catalog.js`, `src/lib/client-utils.js`, `src/lib/host-storage.js` — Shared utilities & local host bookmark helpers
- `public/posters/` — Custom vintage pulp cover illustrations (`broke-club.jpg`, `aura-check.jpg`, `survival-mode.jpg`, `night-shift.jpg`, `main-character.jpg`)
- `netlify/functions/results.mjs` — Serverless API handler
- `test/` — Automated Node test suite (22 tests)

## Local Setup

Requirements: Node.js 20+ LTS and npm.

```bash
npm install
npm run build
npm test
```

For fast UI development (hot reload):

```bash
npm run dev
```

For full local testing including Netlify Functions and local Blobs emulation:

```bash
npm run dev:netlify
```

Open:
- Host Studio: `http://localhost:8888/host/` (or Vite port for UI-only preview)
- Neutral Hintboxd showcase: `http://localhost:8888/`
- BuzzFeed-style Player Quiz: `http://localhost:8888/play.html`

## Deploying to Netlify

1. Import this GitHub repository in Netlify (**Add new project → Import an existing project**).
2. `netlify.toml` configures the build automatically:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Functions directory:** `netlify/functions`
3. After deploying, run a disposable HTTPS smoke test (create in `/host/`, play in an incognito window via `/play.html#<P>`, verify result before sharing, submit, refresh host report, redeploy to confirm persistence, then delete the disposable challenge).

## Privacy & Token Hygiene

- Never paste real `#H` or `#P` tokens into git commits, screenshots, logs, issues, or AI prompts.
- Delete challenges from `/host/#<H>` once you are done using them.
