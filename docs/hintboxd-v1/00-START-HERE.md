# Hintboxd | A gifting-first release for the first 10,000 users

6 December 2026 · Implementation packet for Antigravity, Cursor or Codex

**Decision** — Build one loop. A giver sends a quiz, the recipient chooses whether to share, and the giver picks a gift. The durable product is the gift decision. Quiz answers are the first source of evidence. Future methods should work for people who prefer to skip a quiz.

## V1.1 · Surprise is a release requirement

The recipient came to play a challenge. Every player surface, from the first message preview through the last error page, belongs to QuizPop. Only the giver sees Hintboxd, the gifting purpose of their particular invitation, budget, report and recommendations. Never confirm or imply that this sender plans to buy anything. The recipient must understand that sharing sends their choices and inferred preferences to the inviter. Respect a refusal and provide accurate privacy information. Keep any required operator identification and disclosures truthful.

Apply this rule first. It supersedes earlier suggestions to promote Hintboxd after play. See 01 for the complete player journey, 02 for payload isolation, 03 for sharing and 04 for acquisition and release tests. The prior target of 10,000 active people remains. Measure host acquisition separately from player reach.

## Start in the existing checkout

Copy this directory into docs/hintboxd-v1 outside the public build. Open the repository root. Paste the prompt below. Work on a branch with isolated preview data. Assign each numbered file to a separate change set. Read 03 before changing data collection and 04 before adding illustrations.

> Read docs/hintboxd-v1/00-START-HERE.md and the four linked briefs. Inspect the checkout and any linked player app. Complete the baseline audit below, then implement 01 against actual routes and components. Use the existing toolchain, preserve working links and quiz economics, and keep experimental paths behind flags. Run the relevant tests. Report changed files, evidence, migration implications, and gaps. For each subsequent pass, implement the next numbered brief and its acceptance cases. Never use production credentials, customer records or live traffic for tests. Keep paid changes and production promotion under the owner's control.

## Evidence and scope

The public [host site](https://hintboxd.netlify.app/) displayed Discover, How it works, Disguise library, My links, a five-poster carousel, an interactive clue example and a New secret link action. Broke Club is labelled v2, $10 Million with QuizPop! image cards. Aura Check, Night Shift, Survival Mode and Main Character were labelled coming soon. My links describes local bookmarks, local names and live progress. The footer promises optional answer sharing and permanent report deletion. These are observed UI claims. A preview, real submission, storage behaviour and deletion were not tested.

Reviewed the [main snapshot](https://github.com/sruthi-biju/Hintboxd/tree/8fe6b2885d0ef71b00f758e52f785bdac9b44df8). React 19 + Vite, Framer Motion, Netlify Functions and strong-consistency Blobs store rounds. The player and host share a repository. Production SHA, deployed origins, account quotas and runtime performance remain unverified. Keep the $10M game independent of INR budgets.

## Changes mapped to this checkout

- 01 — src/hintboxd/HostApp.jsx orchestrates the host. Reuse GiftHero.jsx, PosterCarousel3D.jsx, CreateLinkModal.jsx, PreviewModal.jsx and ClueArcShowcase.jsx in that directory. Filter ready quizzes in src/lib/challenges-catalog.js and replace DEFAULT_CHALLENGE_INDEX = 2 with selection by stable ID after filtering. In src/quizpop/QuizPopApp.jsx split handleGetResult from send. Current Get my result discloses sharing below the button but couples it to unlocking the verdict. Move send to its own opt-in. Remove the automatic start signal for new private runs and review qp_sync_event so no token is persisted. Update HintboxdFooter.jsx and HowItWorksTutorial.jsx to match behaviour.
- 02 — src/lib/host-analysis.js already has ANALYSIS_VERSION 4, analyzeSubmission, gift profiles, bundles and competing explanations. Adapt this output to the shortlist. Keep detailed evidence collapsed. Preserve src/lib/broke-club-v1.js and broke-club-v2.js. Extend src/lib/record-codec.js with an allowlisted quiz/version registry. In netlify/functions/results.mjs replace active-only create and the early Broke Club v1/v2 replay check with record-specific dispatch after bounded shape checks. Limit any legacy upgrade path to explicitly supported pending Broke Club records. A 15-answer Aura submission must never be interpreted as a bankrupt Broke Club run.
- 03 — Keep existing POST, token and answer validation, no-store, conditional create, ETag and retry. Enforce the actual 16 KiB stream limit even when Content-Length is missing. Review start write success, tighten retry revalidation and add idempotent replay. src/lib/host-storage.js stores host secrets locally. Preserve legacy recovery during optional session migration. Stop adding new long-lived read keys to script-readable storage. Review client-utils.js and src/main-{home,host,play}.jsx for fragment handling. netlify.toml already includes three security headers and /host/* cache protection. Test all entry paths.
- 04 — Address both polling effects in HostApp.jsx, optimise public/posters and public/quiz-art and verify the dist output from vite.config.js. Run npm test, npm run build and npm run dev:netlify with isolated data. Extend test/results-api.test.js, http-integration.test.js and static-guardrails.test.js. Four dependency-light test files for both Broke Club versions, host analysis and storage passed 20/20 in this review. Full build and integration tests remain for the checkout owner.

## First local task · produce a baseline before editing

1. Record git status, branch, HEAD and local instructions. Compare production deploy SHA in Netlify with the checkout when available. Respect local edits. Locate package manager, scripts, deploy config, migrations, deploy contexts and data stores. Identify separate QuizPop repo or build if applicable.
2. Trace actual paths for host create → player resolve → quiz version → preview → submit → report → deletion. Record origin, route, file, handler, storage key, authorization, payload and cache policy per step. Redact secrets. Identify whether progress is sent before consent and how the bookmark list survives reload.
3. Run existing checks. Capture a synthetic v2 completion, bankruptcy if supported, preview, refused share and old-link recovery as regression fixtures in staging. Measure cold mobile transfers per origin, asset waterfall, submit latency, errors and report refresh frequency. Write findings in docs/hintboxd-v1/baseline.md with a keep/change/missing table and specific file paths.
4. If a service is elsewhere, implement the local side against an explicit contract and list the missing integration. Never infer compatibility from a similar name. Preserve the existing user experience while replacing internals incrementally.

## Delivery order and exit gates

| Pass | Deliverable | Exit |
|---|---|---|
| [01](01-Gifting-flow.md) | Giver and independent QuizPop flows | A new tester can send and retrieve a result unaided |
| [02](02-Gift-engine.md) | Explainable shortlist, versioned evidence | Results reproduce from fixtures, stay within constraints and work with sparse evidence |
| [03](03-Trust-and-access.md) | Guest recovery, optional login, data controls | Isolation, withdrawal, legacy links, deletion and child handling verified |
| [04](04-Launch-and-capacity.md) | Capacity, cost control and acquisition | Staging tests pass and a small real cohort finds gifts before scaling |

Release Broke Club first. Add Aura Check when its 15 rounds, host mappings, visuals and submission validation work together. Use the separate Hintboxd-Aura-Check.md content spec if available. Do not repurpose an existing version ID. Keep unreleased covers out of the primary send path. Defer social feeds, friend graphs, comparisons, points economies, reminders, multi-person profiles, checkout and paid referral systems.

## Decisions to verify before rollout

India-first pilot, optional INR budgets, 10,000 active people in a rolling 30-day period, no new paid dependency by default. Traffic estimates cover all sessions including casual visitors. Hosting and growth forecasts are scenarios. Confirm the actual account, audience, costs, data regions and permissions before scaling. The documents define proposed changes, not deployed features.
