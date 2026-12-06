# 01 · Help the giver choose in under a minute

**Assignment** — Adapt existing screens in place. Use the current painted comic covers, restrained ink palette and accessible controls. Target less than 60 seconds of active host effort to send and another 60 seconds to pick after a reply. Exclude waiting time and measure both separately.

## Giver

1. Keep Discover and My links prominent. Combine the current duplicate create entry points into one shared action. Use “Find a gift” with the line “Send a quick quiz. Get up to three ideas from the choices they share.” Show the clue demo below the main action. Keep How it works available.
2. With one active quiz, preselect Broke Club and show a single sendable cover with its actual duration and one line on clues. Avoid making users swipe through locked options. With two, offer “Everyday interests” and “Style & accessories”. Keep the full library secondary. Preview uses the real game locally and consumes zero invitations.
3. Open a compact sheet with Create link as the primary action. Optional budget chips up to ₹500, ₹1,000, ₹2,500, ₹5,000 or flexible. Default flexible. Let hosts edit later. Keep nickname local as currently promised. Ask for no recipient contact details. Create once even if tapped twice.
4. Show Share quiz and Copy link. Use native share with a clipboard and manual fallback. Example invitation — “₹10M and zero supervision. How long do you last?” Derive this from the actual quiz currency. Only include the player URL. Offer “Keep my report on this device” and optional “Access on another device”. Explain guest recovery before closing. Never mix private URLs into social previews.
5. My links lists quiz, local alias, expiry and one of Waiting, Ready or Expired. On return refresh once. Give a manual refresh action. Replace any pre-consent live progress indicators with Waiting. Never disclose whether someone declined. Revoke or replace a forwarded link. Keep a revoked state on the host device.

## Recipient

The player journey starts and ends in QuizPop. Use the following text as the baseline for all decks. Apply the eligibility rules in 03 first.

| Moment | Player experience |
|---|---|
| Message and preview | “Can you make $10M last longer than me?” Neutral title “Broke Club · QuizPop” with game art. |
| First screen | Show quiz title, duration and Play. “You can play privately. If you share at the end, the person who sent this link can see your answers and the interests they suggest.” Link to sharing details. |
| Play | No login or typing. Keep choices in memory. Render only game questions, reactions and score. |
| Finish | Immediately show the complete verdict, score and roast locally. The result remains visible through every sharing state. |
| Optional decision | Use the exact sharing block in 03. “Share choices” and “Keep private” have equal prominence. |
| Shared | “Choices shared with the person who sent you this quiz.” Provide a private withdrawal control and Done. |
| Private | “Your choices stayed on this device.” Only show this when no answer payload was sent. Dismiss the prompt for that run. |
| Exit | Done leaves a clean QuizPop result. Offer optional Download scorecard or Play again locally. End here. |
| Invalid, expired, revoked or reused | “This challenge is unavailable.” Offer a standalone practice round or Close. Never redirect to the host site. |

Use the existing player entry point. Verify its actual public origin. If it shares the Hintboxd hostname, provide a separate neutral QuizPop hostname before promoting the launch. Its root, logo, refresh, browser back fallback, offline page and 404 must resolve within QuizPop. Issue new invitations on this origin. Maintain old deep links using a minimal token-preserving bridge where possible. Previously delivered URLs and cached previews may still show the original host. Offer a fresh invite when needed.

Keep the quiz invitation, public scorecard and private report as separate share actions. Render scorecards from an allowlist of quiz name, score, artwork and roast. A public challenge link, if enabled, opens a fresh standalone game without the original invitation or any report destination. No recipient cross-promotion, sign-up funnel, gift prompt, referral or later unsolicited follow-up.

## One report, one decision

First mobile viewport — one strongest idea, its reason, estimated range and “I’ll pick this”. Below — at most two compact alternatives, then a collapsed “Why these?” with quiz/version, exact selected labels and one check before buying. Keep a secondary “Adjust budget” control and a single replacement action with reasons Already owns, Too expensive, Wrong taste. Replace only that item. Keep the chosen gift on the host device until cleared or expired. Provide undo.

Example for an illustrative ₹1,000 cap — “Make a pocket album · ₹350–700 estimate. They chose a photo walk and a scrapbook. Print six shared memories and write one line on the back of each.” Lower-cost alternative — “Photo postcard set.” Prefer a different category when evidence supports one. No shopping claims without verified data.

| Condition | Action |
|---|---|
| No shared answers | Waiting and copy link. Never send automated reminders. |
| Weak clues | Show one tentative idea with its reason or explain the gap. Offer budget adjustment or a different quiz without pressure. |
| All ideas excluded | Preserve exclusions and offer undo. Never silently raise the budget. |
| Offline during share | Retain local verdict. Retry with the same submission ID after reconnection. |
| Shared device | Separate “Forget on this device” from “Delete report everywhere”. Explain consequences. |

Acceptance — test at 320, 390 and 1440 px, keyboard only, reduced motion, slow network and WhatsApp in-app browser. Confirm accessible labels, visible focus, readable artwork fallbacks and no automatic carousel motion. Test host and recipient in different browsers. Verify successful and abandoned journeys without sign-in. Confirm every player exit stays in QuizPop, including declined sharing and invalid links.
