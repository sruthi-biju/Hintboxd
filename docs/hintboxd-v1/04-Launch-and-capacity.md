# 04 · Operate and grow to 10,000 active people

**Assignment** — Ship bandwidth and request reductions first. Validate against a separate staging site and isolated store. Report actuals alongside the estimates. This is a test plan, not a completed load test.

## Two changes with immediate leverage

1. HostApp.jsx polls an open waiting report every 3 seconds. Its visible studio effect refreshes up to 15 links via parallel full reads every 8 seconds, plus focus events. At the upper bound 100 such studio tabs generate about 188 requests/sec average and 1,500 reads per synchronized tick. Replace timers with one deduplicated refresh on My links entry, explicit refresh and throttled visible focus. Zero periodic list reads on Discover. Fetch only status and expiry for the visible page. Authorize each entry and cap batch size. Batching reduces network calls but still costs backend reads. For a visible waiting report only, optionally refresh after 15, 30 and 60 seconds then stop. Abort on hide, completion, offline or unmount. Never cache private reports publicly.
2. Public artwork on disk totals about 12 MiB, including 5.6 MiB posters and 5.9 MiB quiz art. This is potential asset weight, not measured page transfer. Start with survival-mode.jpg, aura-check.jpg, broke-club.jpg and instant-camera.jpg. Generate AVIF/WebP at build time with 320, 640 and 960 px variants and fallback. Use srcset, sizes, dimensions and lazy loading. Prioritise only the selected cover. Load current options then at most one round ahead. Preserve legible instant text fallback. Split host and player bundles. Use immutable one-year caching only on content-hashed assets. Revalidate HTML. Ensure private JSON and auth responses always bypass shared caches. Measure cold and repeated full journeys including early exits. Target ≤750 KB first mobile view and ≤2 MB average session, adjust from evidence.

## Delivery and load distribution

Browser → Netlify CDN for public HTML/assets → stateless results function for private requests → rounds store. Let the managed edge distribute static traffic. Start with the existing managed function tier. Avoid a separate load balancer or always-on server at this scale unless measurements justify one. Confirm per-site concurrency, region, function duration, store throughput and plan limits before a campaign. Keep state and rate limiting shared across instances. Use one key per invitation and avoid global counters on the hot path. If latency spikes, separate edge misses, function queueing, storage time and write conflicts. Revisit SQL when account indexing or transaction needs require it. A second frontend proxy cannot fix unbounded polling.

## Monthly scenario worksheet

Assume 10,000 active people over 30 days, 1.5 sessions each including repeat visits, 35 requests/session across all assets and API, 8 production deploys, 5 GB-hours compute. Add inactive traffic, bots, previews, other sites on the same team and test usage separately. Decimal GB. Use the actual account meter. Credit-plan reference rates from [Netlify pricing](https://www.netlify.com/pricing/) — 20/GB, 2/10k requests, 15/production deployment and 10/GB-hour. Confirm legacy plans and shared billing. Model excludes tax, extra storage, provider charges and auth email.

| Scenario | Sessions | MB/session | GB | Requests | Estimated credits |
|---|---:|---:|---:|---:|---:|
| Lean | 15,000 | 1 | 15 | 525,000 | 575 |
| Target | 15,000 | 2 | 30 | 525,000 | 875 |
| Heavy | 15,000 | 5 | 75 | 525,000 | 1,775 |
| Viral | 30,000 | 2 | 60 | 1,050,000 | 1,580 |

Formula — sessions × MB / 1000 × 20 + requests / 10000 × 2 + deploys × 15 + GB-hours × 10. Compute and deploys held constant for comparisons. Recalculate compute for real peaks. Target with 30% reserve requires 1,138 credits rounded up. Free 300 is below this scenario. Personal $9/1,000 has thin headroom, Pro $20/3,000 has more. Verify plan eligibility, dashboard pricing and team consumption before purchase. Alert at 50%, 75% and 90% using provider alerts or daily checks. At 75% reforecast and reduce prefetch. At 90% pause campaigns and optional releases, preserve submission and report access. Leave auto-recharge under owner control.

## Staging verification and rollback

- Simulate a campaign of 1,000 arrivals in 5 minutes. At 35 requests each that averages 117 total requests/sec, mostly static. At 3 minutes average dwell, steady overlap is about 600 sessions. Model a separate synchronized submit burst. Do not equate monthly users with concurrency.
- In a permitted isolated environment, add a k6 or equivalent script using synthetic fixtures. First test locally against a disposable store. For staging, verify provider test policy and spend cap. Ramp 1→10 dynamic requests/sec over 2 min, hold 10 for 5 min, spike to 30 for 60 sec, recover at 2 for 2 min. Use 25% creates, 25% valid submits, 40% reads and 10% revokes using pre-seeded invitation pools and separate clients. Validate response bodies, unique submissions and counts, clean up fixtures. Do a separate cold-cache mobile browser run. Stop for data leakage, cost ceiling or >2% unexpected failures over 30 seconds.
- Proposed gates — p95 API read <800 ms, submit <1.5 s from target region, unexpected errors <1%, zero cross-user reads, duplicate or lost acknowledged writes. Mobile field p75 targets LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1. Use lab proxies until sufficient field data exists. Track 429, 5xx, storage latency, retries, transfer, deployment version and credit burn. Keep tokens, answers, aliases and full URLs out of telemetry.
- Force timeout, expired link, failed store, offline return, background tab, two simultaneous sends and restored backup. Retry reads with bounded jitter. Keep locally finished verdicts available during outages. Use an idempotency key for write retries. Roll back via last known good compatible deploy or disable the failing feature. Never restore revoked grants or replay deleted data. Verify one full synthetic journey after each release.

## Reaching the first 10,000

Count a host who creates an invitation or a player who finishes as active. Count people once across roles only where permitted and technically possible. Guest overlap, private play and cross-device use make exact unique counts uncertain. Report measured accounts, estimated eligible unique browsers and raw outcomes separately. Avoid fingerprinting. Keep restricted sessions out of tracking. Distinguish new arrivals from retained users.

| Cohort | Experiment | Go forward when |
|---|---|---|
| First 50 adult testers | Observe 10 giver-recipient pairs, then invite testers through personal circles | At least 8/10 pairs understand sharing and retrieval without coaching. Resolve any privacy failures. |
| 500 | Compare two short demos showing a quiz choice and a real gift idea. Use distinct campaign labels on public landing links only. | Review at least 30 opened reports, poor matches and mobile abandonment. |
| 2,000 | Test creator collaborations and occasion-specific examples. Compare gift picks per 100 qualified visits. | Repeat the strongest channel after stable costs and a successful burst test. |
| 10,000 | Stagger releases across the best channels. Grow through public giver campaigns, repeat givers and optional host-to-host referrals from the private dashboard using the clean public landing URL. | Review cost per gift chosen, repeat hosts and capacity weekly. |

Acquisition example — 25,000 qualified host visits × 20% new creators = 5,000. Two invites each × 70% open × 80% complete = 5,600 completions. That leaves room for only 600 duplicates or overlaps before falling below 10,000 unique actives. These are illustrative assumptions. Reforecast from the first 500. Do not treat quiz completions as consent.

Primary success measure — distinct reports with a confirmed “I’ll pick this” per week and per 100 opened reports. Secondary measures — create→share action, opened reports per created invite, time to choice, replacement reasons, new host acquisition by public campaign and 30-day repeat creators. A share-sheet tap is not delivery. Keep analytics aggregate, collect only eligible events and never optimise by hiding decline. Defer notifications, social features and monetisation. A future affiliate link must leave the recommendation ranking independent of commission.

References — [Netlify pricing](https://www.netlify.com/pricing/) · [Netlify documentation](https://docs.netlify.com/) · [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/) · [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)


## Growth and surprise checks

Keep the host loop on Hintboxd. After choosing a gift, offer “Find another gift” in My links. Public campaigns can demonstrate the giver experience using fictional answers. Keep real invitations, invitation tokens and player audiences out of referral attribution and retargeting. On QuizPop, voluntary scorecards can grow quiz reach. Attribute those visits to game reach only. Budget for both origins including traffic from shared cards. Do not assume quiz traffic produces gift finders.

Before release test fresh and legacy URLs, opened from WhatsApp, Instagram in-app browser and a clean desktop profile. Check the following in staging with synthetic keys.

1. Inspect URL, redirect chain, raw HTML before JavaScript, title, favicon, Open Graph, Twitter card, manifest, canonical URL, preview image and native share text. Fragment values cannot select server-rendered preview metadata. Use a public quiz slug or a neutral generic QuizPop preview. Ensure preview bots cannot record a start.
2. Inspect player header, footer, accessible names, screen-reader text, tooltips, alt text, question cards, scorecard export and clipboard. Inspect help, privacy, withdrawal, retry, already-played, expiry, root, navigation and error screens. Confirm truthful disclosure and no marketing route to gift discovery. Keep the legal operator information accurate.
3. Exercise decline, share, reload and standalone replay. Verify no pre-consent choices leave the browser and no personal clues appear in a public share. Prevent cross-origin leaks through analytics, referrers, redirects and shared service-worker caches.
4. In the first pilot, ask players after play what they thought the sender wanted and what sharing did. Record spontaneous mentions of planned gifts separately from sharing comprehension. If the interface tipped anyone off, locate the cue and fix it. If participants misunderstood who receives answers, improve the disclosure before expanding. Never reduce transparency to improve the surprise metric.
