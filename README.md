# Hintboxd

Play first. Pick later.

Hintboxd turns gift discovery into a chaotic sibling-rivalry game (**Broke Club**): a host creates a private challenge, shares only the game link, and the recipient plays **₹100 crore · Broke in 100 Days?** purely for bragging rights and roasts. Sharing answers at the end is completely optional. If the player chooses to share, the host sees the full game outcome, evidence-linked gift clues, and an itemised receipt.

## Routes

| Route | Purpose |
|---|---|
| `/` | Neutral game landing page (no gift-finder copy). Automatically routes legacy `/#<hostSecret>` bookmarks to `/host/#<hostSecret>` in the browser without moving secrets into query parameters. |
| `/play.html` and `/play.html#<playerToken>` | Standalone player experience. Keeps scores local until a deliberate **Share all choices with challenger** click; includes an explicit **Play without sharing** option. |
| `/host/` and `/host/#<hostSecret>` | Private host dashboard (`noindex, nofollow`). Create challenges, copy player vs. private host links, refresh results, inspect score summary + evidence-linked clues + itemised receipt, and permanently delete challenges. |
| `POST /.netlify/functions/results` | Netlify Function backed by `@netlify/blobs` (`rounds` store, strong consistency). Validates tokens, replays runs server-side, enforces conditional writes (`onlyIfNew` / `onlyIfMatch`), and decodes legacy records without mutation. |

## Project Structure

- `public/index.html` — Neutral homepage + legacy `/#H` redirect
- `public/play.html` — Player UI (loads only game engine + client utils; never imports host recommendations)
- `public/host/index.html` — Host dashboard & report UI
- `public/styles.css` — Shared responsive stylesheet (320px+ mobile support & visible keyboard focus)
- `public/lib/broke-club-v1.js` — Frozen `broke-club` v1 single source of truth (30 questions, pricing, aura, day formula, verdicts, roasts, currency formatter, and pure `replayRun`)
- `public/lib/host-analysis.js` — Host-only structured gift clue engine (explicit option signals, no regex substring false positives, separate practical/vibe notes)
- `public/lib/record-codec.js` — Schema v2 record builder and non-mutating legacy v1 decoder
- `public/lib/client-utils.js` — Browser crypto helpers, JSON API client, clipboard fallback, safe DOM builder
- `netlify/functions/results.mjs` — Serverless API handler with injectable store for tests
- `netlify.toml` — Publish/functions config and security headers (`no-referrer`, `DENY` framing, `nosniff`, `noindex` on `/host/*`)
- `test/` — Automated Node tests covering v1 snapshots, boundary rules, clue accuracy, API races, legacy decoding, HTTP integration, and static guardrails

## Local Setup

Requirements: Node.js 20+ LTS (tested on Node v24) and npm.

```bash
node --version
npm --version
npm install
npm test
```

To run locally with Netlify Functions and local Blobs emulation:

```bash
npx netlify-cli dev
```

Open the local URL printed by Netlify CLI (usually `http://localhost:8888`):
- Host dashboard: `http://localhost:8888/host/`
- Neutral game page: `http://localhost:8888/`

> Opening HTML files directly (`file://`) or using a static file server without Netlify Functions will not persist challenges.

## Deploying to Netlify

1. Push this repository to GitHub (keep it private if you want the surprise hidden).
2. In Netlify, import the repository (**Add new project → Import an existing project**).
3. Use these build settings:
   - **Base directory:** repository root (empty)
   - **Build command:** empty (no build step required)
   - **Publish directory:** `public`
   - **Functions directory:** `netlify/functions`
4. Deploy and check the deploy log to confirm `@netlify/blobs` installed and `results.mjs` bundled cleanly.
5. Run a live smoke test before inviting anyone:
   - Open `/host/` in a normal window, create a disposable challenge, and bookmark the host URL.
   - Open the player link in a private/incognito window, play a full or bankrupt run, verify the result before sharing, and submit.
   - Refresh `/host/#<H>` and verify the score summary, clues, and itemised receipt match every choice.
   - Trigger a redeploy and confirm the record survives, then click **Delete challenge & answers** to clean up the disposable test record.

## Privacy & Token Hygiene

- Never paste real `#H` (host) or `#P` (player) links into git commits, screenshots, logs, issues, or AI prompts.
- Host secrets live only in URL fragments (`#H`) and are hashed with SHA-256 on the server to look up records stored under `P`.
- Delete challenges from `/host/#<H>` once you are done using them.
