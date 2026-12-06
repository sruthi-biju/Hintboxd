# 02 · Turn shared choices into a short gift list

**Assignment** — Keep game outcomes independent of gift ranking. Implement one pure recommendation function with a versioned quiz adapter, a small curated catalogue and repeatable fixtures. Reuse existing modules. Ship the quiz adapter only.

## Contract

Flow — validate the invitation and immutable quiz version → replay legal answers → convert choices to signals → apply constraints → rank and diversify → present up to three ideas. Keep the raw response private. Derive a fresh report when budget changes. No model call or live shopping API is needed.

Example intermediate object, with illustrative IDs to map to the checkout:

~~~json
{
  "source":"quiz",
  "sourceVersion":"aura-check/1",
  "signals":[
    {"context":"outfit","ref":"03C","tag":"silver","weight":2},
    {"context":"accessory","ref":"06A","tag":"silver","weight":3},
    {"context":"accessory","ref":"06A","tag":"necklace","weight":3},
    {"context":"splurge","ref":"13C","tag":"jewellery","weight":1}
  ],
  "constraints":{"currency":"INR","max":1000,"excluded":[]}
}
~~~

Catalogue fields — stable ID, title, category, relevant tags, exclusions, price range in minor units, currency, market, estimate date, prerequisites, personal touch, short action and optional verified URL. Convert displayed rupees to paise exactly once. Start with enough ideas to cover each live interest with two price bands and a DIY option. Validate missing fields, duplicate IDs and stale estimates in CI. Mark estimates as estimates. Keep prices separate from the game's fictional money.

## Rules

1. Give equal-cost direct preferences weight 3, routine activities 2, aspirations 1 and competitive or joke choices 0. Give each choice explicit tags. A cheap purchase, unchosen option, failed round or awkward reaction carries no negative taste signal. Record explicit exclusions only.
2. Filter unavailable or excluded gifts first. Under a hard cap require the upper estimate including known mandatory extras to fit. Omit unknown prices under a hard cap or offer a cost-controlled DIY substitute. Check device compatibility, required sizes and consumables. Prefer a compatible alternative if a missing fact would invalidate the purchase.
3. For each candidate, sum the strongest matching weight per distinct context, counting each question once. Rank by total then independent contexts then stable ID. Two distinct contexts and at least 4 points qualify as repeated evidence. One direct choice can support a tentative hint. Suppress purely speculative matches. Surface disagreements in Why these. The thresholds are tuning defaults.
4. Pick the highest supported idea first. Fill remaining slots with useful or surprising ideas from distinct categories when supported. Avoid duplicate product variants. Never fill a slot just to reach three. More than one idea may tie. Keep ordering stable across reloads.
5. Provide one short reason drawn from actual choices, one practical action and one check. Store the recommendation rules version. On replacement exclude the current ID for this report and rerank only that slot. Expire saved picks with the report.

## Test cases

- Current sponsor camera example alone → tentative photography idea. A screenshot action earns zero photography points. Repeated camera plus scrapbook evidence can support a memory album. One camera choice cannot establish ownership.
- Aura 03C, 06A, 13C → silver jewellery supported by three contexts. Two tags on 06A count once. A perfume fallback needs its own evidence.
- Aura 04A plus 09D → show mixed sweet and clean clues, avoid claiming a signature fragrance.
- Early valid Broke Club end → rank answered contexts only. A forged partial run or options after termination fail validation. Check actual v2 termination rules.
- Same answers and same catalogue version yield identical results. Changing the budget never changes aura. Existing invitation versions retain their original decoder.

## Later, for reserved recipients

First experiment — let a giver select up to three things they have personally noticed, such as “repairs an old favourite”, “mentions a hobby” or “borrows this often”. Offer concrete categories and “unsure”. This can work without sending anything. The future adapter emits source=host_observation, references the selected observations and labels them as the giver's guesses. A second possibility is a voluntary saved favourites list. Keep sources scoped to one occasion, with independent permissions and expiry. Avoid scraping private messages, contacts or social feeds. For v1, test the interface with synthetic observations only and keep the UI quiz-only.

Acceptance — unit tests for filtering, duplicate context, conflicts, budget boundaries, empty evidence, exclusion undo and version stability. Have pilot givers rate ideas as usable, wrong taste or already owned. Review problematic mappings before adding more quizzes.


## Boundary between game content and private analysis

Keep the question bank, presentation and gameplay scoring available to the player. Load gift mappings, inferred interests, host identifiers, answer receipts and the product catalogue only in authorised host flows or server modules. Separate public quiz metadata from host descriptions in challenges-catalog.js. Audit shared imports, serialized initial state, source maps and network payloads. Use a player-specific response allowlist for resolve and send. Do not return the giver's goal, budget, notes, recommendations or report key in success or error responses. Never rely on CSS to hide private fields. Run a build check that the player entry does not import host-analysis.js or the host application.
