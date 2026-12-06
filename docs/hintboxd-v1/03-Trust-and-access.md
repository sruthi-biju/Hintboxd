# 03 · Private invitations, guest access and optional login

**Assignment** — Trace both host and player origins first. Treat the following as a proposed contract. Preserve equivalent working controls and map names to actual code. Deliver a migration, negative tests and an undo plan.

## Identity and access

Guest gifting remains the default. On first creation establish an opaque server session scoped to the host using a cryptographically random token and store its digest server-side. Use a Secure, HttpOnly, SameSite=Lax, host-only cookie with Path=/ and a defined expiry. Keep recipient nicknames local. Guest loss of browser data loses access unless the host chose account recovery. State this clearly.

Offer optional managed sign-in only on My links or after creation. Reuse a supported existing provider or choose one managed OIDC provider with authorization code and PKCE, verified issuer, audience, state, nonce and exact callback allowlists. Rotate sessions at login. Require proof of the current guest session and explicit confirmation for each import. Never bind by email or local nickname alone. Invalidate old guest access on successful claim, reject replay, and support logout, session expiry and account deletion. Cross-device history shows quiz and date when no local alias exists. If provider setup is pending, hide optional sync and continue guest trials.

| Operation | Authorisation and behaviour |
|---|---|
| Create | Host session, allowed origin, CSRF protection, active quiz version, idempotency key. Generate a random 256-bit player token. |
| Resolve | Player token in a POST body. Return only public quiz configuration and whether the invitation is available. Never return owner, budget or prior answers. |
| Submit | Valid unexpired token, affirmative share, permitted age flow, versioned legal answer sequence and idempotency key. Recompute results server-side. |
| List, read, adjust, revoke, delete | Check object ownership server-side on every request, including exports. Deny unrelated hosts with a uniform unavailable response. |
| Withdraw | Separate high-entropy receipt secret limited to withdrawing this submission. Remove answers and derived clues. Keep no reusable read access. |

Use a fragment for the original invite when compatible, exchange it for a narrowly scoped player session, clean the address with history.replaceState and preserve safe refresh. Keep secrets out of analytics, query strings, logs and referrers. Store token hashes. If hosts need to re-copy an invitation, use an encrypted recoverable token under a server-only key or a clearly labelled rotate-and-replace action. Token possession permits submission. It cannot prove the intended person answered.

## Storage and concurrency

Suggested logical records — host/session, invitation (owner, token digest, version, status, expiry), response (unique invitation, answer IDs, consent version/time, request digest, withdrawal digest), short-lived idempotency receipt. Derive insights on demand. Minimise duplication. Require atomic first-write and ownership transitions. If using a single document store, keep lifecycle state together and use conditional writes with version checks. For SQL use uniqueness plus transactions and pooled connections. Reuse current storage when these behaviours are demonstrable.

Double taps with identical key and payload return the same success and recoverable withdrawal mechanism. Reject conflicting payloads or a second submission. Revoke/delete wins over concurrent writes. Expired or withdrawn reports stay unavailable even after retry. Never log whole API requests. Protect state-changing host calls with CSRF tokens and Origin checks. Allow only verified QuizPop origins for player calls, with no host credentials on that origin. CORS supplements token validation.

## Privacy defaults to review

- Explain purpose, recipient, data fields and duration at entry and at submission. Before submitting, show “Share your choices? The person who sent this link will see your individual answers and a summary of your interests. They can use these to get personalised recommendations based on what you like. Available until [actual expiry date].” Offer Share choices and Keep private equally. Provide Review answers and Sharing details including who operates the service, actual processing purposes, expiry, withdrawal and limits on copied data. Never misrepresent the purpose or promise anonymity. The sender’s specific plans stay private. If the applicable disclosure requires more detail, provide it or keep the run local. Scorecard sharing does not submit a response.
- Assume an India-first audience that may include children. Before enabling minors' data collection, obtain an age-appropriate review of actual launch jurisdictions, applicable consent, notice, analytics, processors and deletion obligations. Conservative pilot default for under-18 or uncertain eligibility is local-only gameplay with no answer transfer, profiling, ad trackers or persistent identifiers. Apply eligibility before nonessential tracking. Minimise access logs. Do not collect birth dates or identity documents as an improvised solution. Validate eligibility design before teen outreach. This is a proposed safety default, not a legal determination.
- Proposed expiry 30 days after creation, displayed to both parties. Enforce at read/write time and purge expired records daily. Revoke access immediately on delete and cascade to derived data, exports under service control and cached records. Document actual backup rotation and restore-time deletion replay. Make the live permanent-deletion wording match the verified process. Offer a privacy contact and working withdrawal receipt. Keep guest nicknames off the network.
- For old links, freeze decoders and map existing capabilities. Require original host proof before a claim. Never grant ownership from the player link. Start with read-compatible deployment, migrate synthetic fixtures, dry-run counts, canary new writes. Keep old records readable through their disclosed lifetime. Reverting code must preserve revocations and new schema reads.

## Abuse and verification

Begin with tunable shared limits, e.g. 10 creates per host per 10 minutes, 5 submit attempts per invite per minute, 30 report reads per session per minute. Treat shared IPs as secondary abuse signals. Protect anonymous session creation and auth endpoints too. Check body size before parsing (start at 16 KiB), enforce methods, JSON schema and option bounds. Reply 429 with Retry-After. Use safe DOM rendering, strict origin-specific CSP after a report-only trial, frame-ancestors none, nosniff, private no-store and no-referrer. Separate preview and production keys and records. Restrict admin privileges and rotate exposed secrets.

Run with owner A, owner B, player, anonymous browser and expired session. Verify cross-owner reads, edits and deletion fail. Test 20 simultaneous competing writes, identical retries after a dropped response, CSRF, malicious aliases, invitation forwarding, login collision, consent refusal, withdrawal, deletion during submit, stale caches and backup restoration. Inspect network and redacted logs for leaks. Fail release on any cross-user disclosure or lost acknowledged submission.

References — [OWASP sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) · [OWASP authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)


## Cross-origin deployment checks

Use a player-side same-origin API facade or restricted token endpoints. Keep host credentials off the player origin. If deploying separate Netlify projects, confirm they access the same authorised invitation service. A second project must not silently write to its own unrelated rounds store. A player GET, preview crawler, dismiss action or replay must never consume the invitation. On an uncertain timeout distinguish “Couldn’t confirm sharing” from “Kept private”. Check the original idempotent receipt before offering retry or withdrawal. Protect the withdrawal secret independently of the shareable scorecard. 
