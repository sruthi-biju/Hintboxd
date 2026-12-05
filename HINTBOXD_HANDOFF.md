# Hintboxd | Product and engineering handoff

5 December 2026 · Working name: Hintboxd

Put this file beside package.json, outside public/. It is project context for the developer and coding assistant. Start with the prompt in section 12. This document describes the supplied version and a proposed continuation. The app has not been deployed or verified against a live Netlify store in this handoff.

## 1. Why we built it

Sruthi wanted to choose a thoughtful birthday present for her sister by 30 December. A direct wishlist request or a generic aesthetic test would give away the surprise. Her sister is introverted and more likely to tap through a funny competitive quiz than write personal answers. The hook is sibling rivalry. Winning earns bragging rights and losing earns a ridiculous roast.

The broader product is for anyone choosing a present. A host picks a game, creates an invitation for one person and sends only the game link. The recipient plays for their own entertainment. If they decide to share, the host sees the choices and evidence-based ideas for what that person might enjoy. Keep the occasion a surprise while explaining who receives the answers. The game must remain fun even when the player declines to share.

**Non-negotiable product decisions**

- No open-ended questions, required typing, recipient registration or birthday wishlists in gameplay.
- No assumptions about age, gender, budget, interests or possessions. Discuss those with the host after collecting evidence. Never interpret introversion as a preference category.
- A player sees a game, balance, jokes, outcome and optional sharing. Keep gift suggestions and host controls out of that experience.
- Let both siblings compete on identical rules. Make a good result worth showing off and a bad result funny without humiliating the player.
- Keep scores local until a deliberate share action. Explain sharing before it happens. Never require sharing to unlock a result.
- Show the exact decisions behind recommendations. A fictional purchase can reflect strategy, curiosity or a joke. Treat it as a clue.
- First milestone is a reliable private trial. Public self-service is a later milestone.

Suggested invitation: “ediii try this 😂 let’s see who goes bankrupt first. Loser owes the other one a snack.”

## 2. What exists today

| Capability | Actual behaviour in the ZIP |
|---|---|
| Host landing page | Gift Finder heading, one-option selector and Create challenge button. Only Broke Club exists. The selector is cosmetic. |
| Invitation | Generates a random host secret and derives a different player token. One stored response per invitation. |
| Host access | Bookmark the current host URL after creation. Copy player link sends the other URL. No account, inbox, history or recovery. |
| Game | ₹100 crore, 30 fixed questions, four emoji/text options each, displayed prices, running cash and aura, progress, intermediate reactions and early bankruptcy. |
| Result | Verdict, ending day, remaining balance, aura, biggest expense and roast. Copy score, expand receipt, copy score plus choices, optionally send choices, or replay. |
| Report | Manually refresh for submitted answers, up to three ranked interest categories, generic ideas and a full receipt. No live updates or host score replay. |
| Retention | Host can delete the challenge. No expiry or automatic cleanup. |
| Visuals | Lavender dotted background, bold black outlines, cream cards, pink buttons and lime accents. Responsive two-column answer grid. No photo boards or illustrations beyond emoji. |

No custom domain, paid API, model, prompt pipeline, external database, checkout, product catalogue, affiliate link, automated messaging, leaderboard or generated image scorecard is in this build. Earlier brainstorming about adaptive questions and extra quizzes is future scope.

## 3. Walkthrough for a real trial

1. Open the root URL. Create one challenge per participant. Bookmark the resulting host URL immediately. The dashboard's New challenge link does not preserve a list of previous challenges.
2. Copy only the player link. Use a separate invitation for your own shared run. Playing the same invitation twice can consume the single submission.
3. The player claims the money, selects an option and continues after each reaction. Refreshing the page resets the in-memory run.
4. The result is visible before sharing. Copy score and Copy score + all choices use the clipboard. Neither sends anything to the report. Only Share all choices with challenger submits answers.
5. On the original host page, select Refresh results. If the player did not submit, the report remains pending. Pending cannot distinguish unopened, playing and declined.
6. Review repeated clues and contradictions. Use outside knowledge to rule out duplicates. Delete the invitation when finished. Deletion does not erase already copied receipts.
7. A rematch restarts the local game. It cannot overwrite a shared result. Issue a new invitation for a new recorded run.

Important limitation: the site root identifies itself as a gift finder. Someone who removes the player path can discover the concept. Before the surprise trial, move host tools to /host/ and make / a neutral game landing page. Hiding navigation is a presentation choice. Access control must still be enforced by the server.

## 4. Repository map and data flow

| Relative path | Responsibilities |
|---|---|
| public/index.html | Inline dashboard CSS and JS. create, load, api and removeRound. Generates tokens, renders a read-only invitation, maps indexes to answers and ranks keyword matches. |
| public/play.html | Standalone UI, embedded Q array, price table, show, play, pick, end, copy and send. No framework. |
| public/questions.js | Second copy of Q for the dashboard. Each row contains prompt followed by four options. |
| netlify/functions/results.mjs | Single POST handler using node:crypto and @netlify/blobs. Routes by JSON action. |
| netlify.toml | Publishes public, loads netlify/functions, sets no-referrer and DENY framing headers. |
| package.json | Only dependency is @netlify/blobs ^10.0.0. No scripts, lockfile, build step or tests supplied. |

Player browser → local game → optional POST send → Netlify Function → rounds store. Host browser → POST read → answer indexes → browser-side analysis. No LLM, tracking pixel or database credential in the browser. The function stores neither a name nor the final score. The hosting provider may still process request metadata.

**Token design**

- H = 32 random bytes generated with crypto.getRandomValues and encoded as 64 lowercase hexadecimal characters.
- P = lowercase hex SHA-256 of the UTF-8 text of H. Hash the hex string, not the original random bytes.
- Host URL is /#H. Player URL is /play.html#P. The browser reads the fragment and explicitly includes a key in the POST body. The original page request omits the fragment.
- Create/read/delete send H. The function hashes it to find the record at P. Send uses P directly. Someone with P can submit first. Possession of H permits reading and deletion. Neither token establishes who actually played.
- Never paste real report links into tickets, screenshots, logs or AI prompts. Use dummy tokens in tests.

## 5. Current API contract

POST /.netlify/functions/results with a JSON body. The existing browser calls JSON.stringify without explicitly setting a JSON content type. The function uses req.json(). Update both callers before enforcing the header.

| action | key | Other input | Intended success |
|---|---|---|---|
| create | H | none | true after conditional creation of {"answers":null} |
| read | H | none | {"answers":null} or {"answers":[0,2,1,...]} |
| send | P | answers | true if the first conditional write wins |
| delete | H | none | true after deletion |

Answers are zero-based option indexes ordered by question. Store name is rounds with strong consistency requested. The handler reads metadata and uses an ETag condition for submission. Confirm conditional write behaviour against the installed SDK and live service. Create currently ignores the conditional write result.

Expected errors include 405 for other methods, 400 for malformed keys or invalid answer values, 404 for a missing record and 409 for a duplicate or lost write race. Responses use Cache-Control no-store. Current validation accepts any 1–30 integers in 0–3, even if the game could not have ended there. A malformed request may reach the missing-record check before answer validation.

**Migration constraint:** There is no quiz ID, question version, timestamp or option ID in stored records. Reordering questions or choices changes the meaning of old results. Freeze the current sequence as broke-club/v1 before editing. Keep a legacy decoder for records containing only answers.

## 6. Exact gameplay rules

- Start at cash = 100000 game units. One unit equals ₹10,000. Therefore 1,000 units equal ₹1 crore. Start at zero aura.
- For zero-based question i and choice j, the displayed day is 1 + round(i × 99 / 29). Subtract the displayed cost. Add [10, 30, -10, 20][(j + 3 × i) % 4] aura.
- The inline prices object sets 13 explicit rows. Nine rows are free. The other eight use [10,25,5,15][(i+j)%4]. Preserve these values in v1.
- End after the reaction when cash is at or below zero or 30 decisions have been made. The last day uses the index of the last answered question. Tied maximum bills select the earliest occurrence.
- Verdict in game units: cash ≤ 0 → Calling Amma for money. Above 70,000 → Family finance minister. Above 30,000 through 70,000 → Rich with supervision. Otherwise → One bad brunch from bankruptcy.
- Higher remaining cash wins, aura breaks ties. Players compare manually. Aura is determined by position, not personality. There is no measured financial intelligence or future bankruptcy prediction.

**Regression checks performed on the supplied ZIP:** The two Q arrays matched. Node simulations with stubbed page elements selected the first option among tied prices. Always cheapest ended on day 100 with ₹99.108 crore and 160 aura. Always most expensive ended on day 45 at minus ₹10.6 crore and 280 aura. These check game logic only. Browser rendering, clipboard permissions, deployment, live persistence and concurrency remain unverified.

Design issue: choosing the lowest visible cost is an easy winning strategy. Expensive runs may miss later questions. Do not infer dislike from skipped rounds. In v2 put several equal-cost preference trade-offs early and separate competitive financial decisions from taste signals. Keep the same ordering and prices for both competitors within a version.

## 7. How gift clues work and how to improve them

The host maps each answer to its option label, tests eight case-insensitive regular expressions, counts matching labels, removes empty groups and displays up to three groups with example ideas. The groups are Music, Photography, Creative time, Cosy evenings, Gaming, Personal style, Food and Experiences. A single answer may count in multiple groups. The system does not infer ownership, use budget, compare products or calculate probability.

Known weaknesses include matching “shot” inside “Screenshot”, counting a complaint as enthusiasm and treating a low-cost choice as strong preference. The current receipt shows questions and selected text without prices. A zero-match report has no explanatory fallback.

**Proposed v2 scoring, subject to testing**

1. Give every question and option stable IDs. Add explicit signals to options rather than extracting meaning from text. Each signal should carry a category, context and strength. Keep roast-only questions at zero weight.
2. Weight equal-cost preference choices 3, activities 2, ambiguous paid choices 1 and strategy-only answers 0. Track practical problems separately. Count each question once per category. Record evidence from different contexts.
3. Show a stronger clue only after at least two distinct contexts support it. Display isolated hints separately. If evidence is thin, say so. These are product heuristics, not validated probabilities.
4. For each idea show why it fits, the selected labels, a competing explanation, and what the host should check. Never invent price, availability, ownership or a retailer link.
5. After results, allow optional host-side budget in INR, exclusions and already-owned items. Keep these out of the player flow.

Example: selecting an instant camera in the free sponsor round and a photo picnic on the day out supports a photography clue. Suggest a printed album if shared photos exist. Before recommending a camera, check whether the person already owns one and wants to buy film. A single choice to screenshot the bank balance should contribute nothing.

## 8. Development and Netlify deployment

Open the extracted folder containing package.json in VS Code. Keep the Markdown file at the root. Use a supported Node LTS release compatible with the installed Netlify CLI. In the integrated terminal run:

~~~sh
node --version
npm --version
npm install
npx netlify-cli dev
~~~

Use the local URL printed by the CLI. If prompted, sign in and link only the intended project. Use disposable test records. Confirm which store is active before deleting anything. Opening an HTML file directly or using a static Live Server cannot exercise the function. If local storage emulation is unavailable, use a separate test deployment. Commit package-lock.json once dependencies resolve. Ignore node_modules/, .netlify/ and local secrets. No npm run dev or npm test command exists yet.

For deployment, push the extracted project contents to a private GitHub repository. Import that repository in Netlify. Keep the base at repository root, publish directory public, functions directory netlify/functions and build command empty for the current static version. Check the deploy log for dependency installation and the results function. No custom API keys are specified in this baseline. Test the deployed HTTPS site in normal and private windows before inviting anyone. Verify storage survives a redeploy. Do not assume preview and production data are isolated.

Reference links: [Netlify project import](https://docs.netlify.com/manage/projects/add-new-project/) · [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/)

## 9. Implementation backlog in recommended order

### P0 — Reliable sibling trial

- Add a reproducible test command and lockfile. Snapshot the current question bank and both regression paths. Extract a shared pure scoring function usable by the player, server and report. Keep dependencies minimal.
- Make v1 a single source of truth. Store quizId and version on creation. Decode existing records without mutation. The server should replay submitted answers, reject impossible partial or overlong runs, and derive outcomes itself.
- Move the dashboard to /host/ and use a neutral homepage. Preserve old /#H links by routing valid host fragments to the dashboard without revealing tokens in query parameters. Keep /play.html#P working.
- Show the host the actual verdict, day, aura, balance, top bill, ranked clues and itemised receipt. Add pending, no evidence, deleted, duplicate, network error and retry states. Provide a reliable bookmark/copy-private-link control distinct from Copy player link.
- Keep optional sharing. Make disclosure clear before the button. Add Play without sharing explicitly. Disable repeat submissions while pending. Confirm what happens when a response is saved but the network acknowledgement is lost.
- Fix label false positives, ensure readable currency and test narrow screens. Verify the live function and delete disposable test data before using a real invitation.

### P1 — Reusable product

- Introduce a versioned quiz registry and render real selectable game cards. Proposed second game: zombie survival. Other candidates include aura, living alone and celebrity survival. Only add games with distinct scoring, endings and evidence mappings.
- Create host accounts, private invitation history, ownership checks on every report and authenticated deletion. Keep player access account-free. Plan how existing hosts claim legacy reports with proof of the secret.
- Add structured signals, optional host filters, original visual choice cards with text alternatives, an accessible scorecard and a genuine two-player comparison. No autoplay or forced sharing.
- Build a neutral player route with no host recommendations in its bundle. Keep host reports out of public metadata and previews.

### P2 — Before public promotion

- Limit request sizes and challenge creation rates. Add abuse controls, expiry, cleanup, explicit retention language and a deletion route for participants. Prevent token and answer logging. Minimise collected data.
- Replace dynamic HTML interpolation with safe DOM rendering before accepting editable or external content. Move inline scripts and handlers into modules before applying a strict content security policy.
- Test concurrent first submissions, host isolation, expired invites and failed writes. Monitor errors and storage usage without recording private receipts. Review privacy requirements for intended audiences, especially younger players.
- Consider a managed relational database only when account history, filtering and reporting justify it. AI summaries and retailer integrations are optional. Do not transmit player answers to third parties without a separate disclosure and appropriate permission.

## 10. Acceptance checklist

| Test | Pass condition |
|---|---|
| Create A and B | Different links, independent records, refresh preserves access with the saved host URL. |
| Player access | Player token fails to read/delete the corresponding host record. Game page contains no gift copy. |
| Decline | Finish, see result and exit. No answers sent. Host still pending. |
| Share | Only deliberate submission writes the exact indexes. Host receipt matches every visible choice. |
| Race | Two simultaneous submissions produce one saved answer set. Neither overwrites the winner. |
| Invalid data | Reject malformed tokens, indexes outside 0–3, impossible partial runs and choices after bankruptcy. |
| Boundaries | Test zero cash, exactly 30,000 and 70,000 units, tied bills, day 100 and early bankruptcy. |
| Legacy | Old receipt still decodes after adding or reordering a newer quiz. |
| Isolation | Deleting A leaves B intact. Old A links cannot recover deleted answers. |
| Mobile | At 320 and 390 px widths, no horizontal overflow. Keyboard focus is visible. Copy fallback works. |
| Network | Interrupted submit can retry without silently overwriting. A failed refresh is distinguishable from pending. |
| Production smoke | Real HTTPS host and player windows complete create, play, consent, send, read, redeploy, read and delete. |

These tests define target behaviour. They have not all passed in the supplied version.

## 11. Proposed data model for the next version

~~~json
{
  "schemaVersion": 2,
  "quizId": "broke-club",
  "quizVersion": 1,
  "createdAt": "<server UTC timestamp>",
  "expiresAt": "<server UTC timestamp>",
  "submission": null
}
~~~

On submission, store ordered questionId/optionId pairs and a server timestamp. Derive the score from the immutable game version. If caching an analysis, record its analysisVersion. Never give the player read access to the report. Do not store raw host secrets. Choose and disclose a retention period before enabling expiry.

## 12. Copy-paste prompt for Codex, Cursor or Antigravity

~~~text
Act as the lead engineer for Hintboxd. Read ROUND_CLUB_HANDOFF.md and inspect the actual repository, including all six baseline files. Treat the code as authoritative for existing behaviour. Preserve unrelated changes and identify any drift from the handoff.

Implement P0 in section 9 only. Start by running baseline checks and adding regression tests, then make the changes in small reviewable steps. Preserve the original 30 questions, four choices, pricing, verdict thresholds, aura rules, sibling humour and existing invitation links. Keep vanilla JS and Netlify Functions/Blobs unless a concrete blocker requires another approach. No paid services, external AI, tracking, new quizzes or compulsory player sign-in.

Do not collect answers before explicit sharing. Preserve the full local result for players who decline. Keep the gift purpose off the game screen and clearly explain what sharing sends and who can view it. Validate completion by replaying the game server-side. Protect existing records with versioned decoding. Add the host score summary, evidence-linked clues and clear failure states. Never expose real tokens in output.

Run automated checks and the relevant acceptance cases in section 10. Use disposable test records. Do not publish, change production data or create paid resources without my instruction. Update the README with exact local setup and deployment steps. Finish with changed files, test results, remaining risks and any live checks you could not perform. Do not claim untested features work.
~~~

## 13. P0 implementation status (updated 5 December 2026)

All P0 engineering items in Section 9 have been implemented in the repository with zero added runtime dependencies (`@netlify/blobs` remains the sole dependency) and a reproducible `npm test` suite (22 automated tests passing):

- **Single source of truth (`public/lib/broke-club-v1.js`):** Frozen `broke-club` v1 bank (30 questions, exact pricing, aura formula, day calculation, reactions, roast, and verdict thresholds) with a SHA-256 snapshot test and both regression paths (`₹99.108 Cr` / 160 aura cheapest; `−₹10.6 Cr` / 280 aura / Day 45 most expensive). Fixed baseline currency formatting bugs for negative and sub-crore values. Removed duplicate `public/questions.js`.
- **Server-side replay & legacy codec (`netlify/functions/results.mjs`, `public/lib/record-codec.js`):** Validates `action`, `key`, and `answers` (replaying the run server-side to reject invalid choices, impossible partial runs, overlong runs, and choices after bankruptcy) before querying storage. Checks `onlyIfNew` on `create` and `onlyIfMatch` ETag on `send`. Stores `schemaVersion: 2`, `quizId: "broke-club"`, `quizVersion: 1`, `createdAt`, `answers`, and `submittedAt`. Decodes legacy `{ answers }` records cleanly without mutating storage.
- **Route separation & legacy bookmarks (`public/index.html`, `public/host/index.html`, `public/play.html`):** Moved the host dashboard to `/host/` with `noindex, nofollow` and `Cache-Control: no-store`. Made `/` a neutral game landing page with zero gift copy while preserving legacy `/#H` links via fragment-only redirect to `/host/#H`. Kept `/play.html#P` free of gift copy and host recommendation imports.
- **Host report & failure states (`public/host/index.html`, `public/lib/host-analysis.js`):** Renders server-derived verdict, ending day, balance, aura, biggest bill, evidence-linked gift clues, and an itemised receipt with costs and aura deltas. Replaced fragile substring regexes (eliminating `"shot"` inside `"Screenshot"` and separating Q18 annoyances into practical notes) with explicit option signals, competing explanations, and an honest thin/no-evidence fallback. Added distinct **Copy player link** and **Copy private host link** controls plus distinct pending, deleted (404), duplicate (409), network-error, and retry states.
- **Optional player sharing & responsive layout (`public/play.html`, `public/styles.css`, `public/lib/client-utils.js`):** Keeps full verdict local before sharing, adds explicit **Play without sharing**, disables repeat submits while pending, handles `409` without overwriting on lost-ack retries, provides clipboard copy fallbacks, visible `:focus-visible` outlines, and narrow-screen (320px/390px) responsive rules.

**Pending live checks (not yet run against production Netlify):**
- Live Netlify Blobs deployment smoke test (create, play, consent, send, read, redeploy persistence, delete) on HTTPS.
- Interactive visual inspection in real mobile browsers (Chrome DevTools remote debugging was unavailable in this environment).

## 14. Dual-world React + Framer Motion UI/UX overhaul (5 December 2026)

Upgraded the frontend to a Vite multi-page React + Framer Motion architecture while keeping 100% of the frozen `broke-club` v1 logic, API contract, token model, and P0 tests intact:

- **Hintboxd dark cinema studio (`/` & `/host/`):** Deep obsidian palette (`#0c1018`), vintage italic **Hintboxd** animated logo, `Discover` / `Quiz library` / `My links` tabs with spring `layoutId` underline, interactive 3D cover-flow poster carousel with 5 custom vintage pulp book-cover illustrations (`public/posters/*.jpg` — `Broke Club` live playable v1, plus preview-only upcoming decks), curved radial arc showcase, interactive preview modal, and animated Host Report HUD bars + clue strength meters.
- **Completely separate QuizPop! BuzzFeed-style player site (`/play.html` & `/play.html#P`):** Bright graph-paper cream canvas, scalloped cherry-red & bubblegum-pink header, candy-striped progress bar, spring-animated rolling cash & aura counter with floating delta popups, pastel 2×2 BuzzFeed choice cards with tactile tilt/press animations, rubber-stamp reaction screens, and celebratory confetti verdict.
- **Verified build isolation:** `npm run build` outputs separate bundles to `dist/` (`netlify.toml` updated to `command = "npm run build"`, `publish = "dist"`). Automated bundle guardrails verify `dist/play.html` and all referenced JS/CSS chunks contain zero Hintboxd branding, host report logic, or gift/birthday/wishlist copy. `npm test` passes 22/22 tests.
