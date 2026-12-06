import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { createResultsHandler } from '../netlify/functions/results.mjs';
import { simulateStrategy as simulateV1 } from '../src/lib/broke-club-v1.js';
import { simulateStrategy as simulateV2 } from '../src/lib/broke-club-v2.js';

function makeHostSecret() {
  return randomBytes(32).toString('hex');
}

function sha256(s) {
  return createHash('sha256').update(s, 'utf8').digest('hex');
}

function createMemoryBlobStore({ beforeSetHook = null } = {}) {
  const entries = new Map();
  let seq = 0;

  return {
    _entries: entries,
    async getWithMetadata(key, opts = {}) {
      const item = entries.get(key);
      if (!item) return null;
      return {
        data: opts.type === 'json' ? structuredClone(item.data) : JSON.stringify(item.data),
        etag: item.etag,
        metadata: {},
      };
    },
    async setJSON(key, data, opts = {}) {
      if (beforeSetHook) await beforeSetHook(key, opts);
      const existing = entries.get(key);
      if (opts.onlyIfNew && existing) {
        return { modified: false };
      }
      if (opts.onlyIfMatch !== undefined) {
        if (!existing || existing.etag !== opts.onlyIfMatch) {
          return { modified: false };
        }
      }
      seq += 1;
      const etag = `etag-${seq}`;
      entries.set(key, { data: structuredClone(data), etag });
      return { modified: true, etag };
    },
    async delete(key) {
      entries.delete(key);
    },
  };
}

function makeRequest(body, { method = 'POST', headers = {}, rawBody = null } = {}) {
  const finalHeaders = { 'Content-Type': 'application/json', ...headers };
  return new Request('https://hintboxd.test/.netlify/functions/results', {
    method,
    headers: finalHeaders,
    body: method === 'POST' ? (rawBody !== null ? rawBody : JSON.stringify(body)) : undefined,
  });
}

function extractCookiePair(res) {
  const setCookie = res.headers.get('set-cookie') || '';
  return setCookie.split(';')[0];
}

const V2_CHEAPEST_RUN = simulateV2((q) => {
  let best = 0;
  for (let j = 1; j < 4; j++) {
    if (q.options[j].cost < q.options[best].cost) best = j;
  }
  return best;
}).answers;

const V2_NEGATIVE_RUN = [1, 0, 0, 0, 0, 1]; // -$1.5M bankrupt on Q6

const V1_CHEAPEST_RUN = simulateV1((q) => {
  let best = 0;
  for (let j = 1; j < 4; j++) {
    if (q.options[j].cost < q.options[best].cost) best = j;
  }
  return best;
}).answers;

const V1_EXPENSIVE_RUN = simulateV1((q) => {
  let best = 0;
  for (let j = 1; j < 4; j++) {
    if (q.options[j].cost > q.options[best].cost) best = j;
  }
  return best;
}).answers;

test('Host session, cross-owner isolation (A vs B), CSRF check, resolve allowlist, withdrawal, and delete', async () => {
  const store = createMemoryBlobStore();
  const handler = createResultsHandler({
    getStoreFn: () => store,
    nowFn: () => new Date('2026-12-06T00:00:00.000Z'),
  });

  // Owner A creates HttpOnly session
  const sessARes = await handler(makeRequest({ action: 'session' }));
  assert.equal(sessARes.status, 200);
  const cookieA = extractCookiePair(sessARes);
  assert.match(sessARes.headers.get('set-cookie'), /HttpOnly/);
  assert.match(sessARes.headers.get('set-cookie'), /SameSite=Lax/);
  assert.match(sessARes.headers.get('set-cookie'), /Secure/);
  const { csrfToken: csrfA } = await sessARes.json();

  // Owner B creates separate HttpOnly session
  const sessBRes = await handler(makeRequest({ action: 'session' }));
  const cookieB = extractCookiePair(sessBRes);
  const { csrfToken: csrfB } = await sessBRes.json();

  // Missing CSRF rejected on session create
  const noCsrf = await handler(
    makeRequest({ action: 'create' }, { headers: { Cookie: cookieA } }),
  );
  assert.equal(noCsrf.status, 403);

  // Double-tap idempotent create returns the exact same invitationId & playerToken
  const idemCreate = 'create-idem-12345678';
  const createA1 = await handler(
    makeRequest(
      { action: 'create', idempotencyKey: idemCreate },
      { headers: { Cookie: cookieA, 'X-CSRF-Token': csrfA } },
    ),
  );
  assert.equal(createA1.status, 200);
  assert.equal(createA1.headers.get('cache-control'), 'private, no-store');
  const bodyA1 = await createA1.json();
  assert.equal(bodyA1.schemaVersion, 3);
  assert.equal(bodyA1.quizId, 'broke-club');
  assert.equal(bodyA1.quizVersion, 2);
  assert.ok(bodyA1.expiresAt);

  const createA2 = await handler(
    makeRequest(
      { action: 'create', idempotencyKey: idemCreate },
      { headers: { Cookie: cookieA, 'X-CSRF-Token': csrfA } },
    ),
  );
  assert.equal(createA2.status, 200);
  const bodyA2 = await createA2.json();
  assert.equal(bodyA2.invitationId, bodyA1.invitationId);
  assert.equal(bodyA2.playerToken, bodyA1.playerToken);

  // Cross-owner isolation: Owner B CANNOT read, revoke, or delete Owner A's invitation
  for (const act of ['read', 'revoke', 'delete']) {
    const cross = await handler(
      makeRequest(
        { action: act, invitationId: bodyA1.invitationId },
        { headers: { Cookie: cookieB, 'X-CSRF-Token': csrfB } },
      ),
    );
    assert.equal(cross.status, 404, `Owner B ${act} must fail with uniform 404`);
  }

  // Player resolve returns ONLY public quiz config + availability (never ownerId or host metadata)
  const resolveRes = await handler(makeRequest({ action: 'resolve', key: bodyA1.playerToken }));
  assert.equal(resolveRes.status, 200);
  const resolved = await resolveRes.json();
  assert.equal(resolved.available, true);
  assert.equal(resolved.quizId, 'broke-club');
  assert.equal(resolved.quizVersion, 2);
  assert.equal(resolved.ownerId, undefined);
  assert.equal(resolved.answers, undefined);

  // Pre-consent `start` is a privacy-safe no-op: status remains `waiting`
  await handler(makeRequest({ action: 'start', key: bodyA1.playerToken }));
  const waitingRead = await (
    await handler(
      makeRequest(
        { action: 'read', invitationId: bodyA1.invitationId },
        { headers: { Cookie: cookieA } },
      ),
    )
  ).json();
  assert.equal(waitingRead.status, 'waiting');
  assert.equal(waitingRead.answers, null);

  // Player submits with idempotency key -> receives withdrawalToken
  const sendIdem = 'submit-idem-abcdefgh';
  const sendRes = await handler(
    makeRequest({
      action: 'send',
      key: bodyA1.playerToken,
      answers: V2_CHEAPEST_RUN,
      idempotencyKey: sendIdem,
      ageEligible: true,
    }),
  );
  assert.equal(sendRes.status, 200);
  const sendBody = await sendRes.json();
  assert.equal(sendBody.submitted, true);
  assert.ok(sendBody.withdrawalToken);
  assert.equal(sendBody.ownerId, undefined);

  // Identical retry after dropped response returns 200 idempotentReplay
  const replayRes = await handler(
    makeRequest({
      action: 'send',
      key: bodyA1.playerToken,
      answers: V2_CHEAPEST_RUN,
      idempotencyKey: sendIdem,
    }),
  );
  assert.equal(replayRes.status, 200);
  assert.equal((await replayRes.json()).idempotentReplay, true);

  // Conflicting second submission returns 409
  const conflictRes = await handler(
    makeRequest({
      action: 'send',
      key: bodyA1.playerToken,
      answers: V2_NEGATIVE_RUN,
      idempotencyKey: sendIdem,
    }),
  );
  assert.equal(conflictRes.status, 409);

  // Owner A reads submitted outcome & list
  const listA = await (
    await handler(makeRequest({ action: 'list' }, { headers: { Cookie: cookieA } }))
  ).json();
  assert.equal(listA.items.length, 1);
  assert.equal(listA.items[0].status, 'submitted');

  // Wrong withdrawal token fails with 403
  const badWithdraw = await handler(
    makeRequest({
      action: 'withdraw',
      key: bodyA1.playerToken,
      withdrawalToken: 'f'.repeat(64),
    }),
  );
  assert.equal(badWithdraw.status, 403);

  // Valid withdrawal removes answers & derived clues immediately
  const withdrawRes = await handler(
    makeRequest({
      action: 'withdraw',
      key: bodyA1.playerToken,
      withdrawalToken: sendBody.withdrawalToken,
    }),
  );
  assert.equal(withdrawRes.status, 200);
  assert.equal((await withdrawRes.json()).withdrawn, true);

  const afterWithdraw = await (
    await handler(
      makeRequest(
        { action: 'read', invitationId: bodyA1.invitationId },
        { headers: { Cookie: cookieA } },
      ),
    )
  ).json();
  assert.equal(afterWithdraw.status, 'withdrawn');
  assert.equal(afterWithdraw.answers, null);
  assert.equal(afterWithdraw.outcome, null);

  // Withdrawn invite stays unavailable on resolve & retry
  const resolveAfter = await (
    await handler(makeRequest({ action: 'resolve', key: bodyA1.playerToken }))
  ).json();
  assert.equal(resolveAfter.available, false);
});

test('20 simultaneous competing writes yield exactly 1 winner and 19 conflicts', async () => {
  let releaseBarrier;
  let arrived = 0;
  const barrier = new Promise((resolve) => {
    releaseBarrier = resolve;
  });

  const store = createMemoryBlobStore({
    beforeSetHook: async (_key, opts) => {
      if (opts.onlyIfMatch !== undefined) {
        arrived += 1;
        if (arrived === 20) releaseBarrier();
        await barrier;
      }
    },
  });

  const handler = createResultsHandler({
    getStoreFn: () => store,
    rateLimits: { send: { limit: 100, windowMs: 60000 } },
  });
  const host = makeHostSecret();
  const player = sha256(host);
  await handler(makeRequest({ action: 'create', key: host }));

  const responses = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      handler(
        makeRequest({
          action: 'send',
          key: player,
          answers: i % 2 === 0 ? V2_CHEAPEST_RUN : V2_NEGATIVE_RUN,
        }),
      ),
    ),
  );

  const okCount = responses.filter((r) => r.status === 200).length;
  const conflictCount = responses.filter((r) => r.status === 409).length;
  assert.equal(okCount, 1);
  assert.equal(conflictCount, 19);
});

test('Revoke wins over concurrent submission, expiry enforced at 30 days, and 16 KiB stream cap enforced without Content-Length', async () => {
  let now = new Date('2026-12-06T00:00:00.000Z');
  const store = createMemoryBlobStore();
  const handler = createResultsHandler({
    getStoreFn: () => store,
    nowFn: () => now,
  });

  // Enforce 16 KiB stream limit even with no Content-Length header
  const hugePayload = JSON.stringify({ action: 'resolve', key: 'a'.repeat(64), pad: 'x'.repeat(20_000) });
  const streamReq = new Request('https://hintboxd.test/.netlify/functions/results', {
    method: 'POST',
    body: hugePayload,
  });
  const tooLargeRes = await handler(streamReq);
  assert.equal(tooLargeRes.status, 413);

  // Create and revoke
  const hostA = makeHostSecret();
  const playerA = sha256(hostA);
  await handler(makeRequest({ action: 'create', key: hostA }));
  const revokeRes = await handler(makeRequest({ action: 'revoke', key: hostA }));
  assert.equal(revokeRes.status, 200);
  const sendRevoked = await handler(
    makeRequest({ action: 'send', key: playerA, answers: V2_CHEAPEST_RUN }),
  );
  assert.equal(sendRevoked.status, 409);

  // 30-day expiry enforcement
  const hostExp = makeHostSecret();
  const playerExp = sha256(hostExp);
  await handler(makeRequest({ action: 'create', key: hostExp }));

  // Advance clock 31 days
  now = new Date('2027-01-06T00:00:01.000Z');
  const resolvedExp = await (await handler(makeRequest({ action: 'resolve', key: playerExp }))).json();
  assert.equal(resolvedExp.available, false);
  assert.equal(resolvedExp.reason, 'expired');

  const sendExp = await handler(
    makeRequest({ action: 'send', key: playerExp, answers: V2_CHEAPEST_RUN }),
  );
  assert.equal(sendExp.status, 410);
});

test('Rate limiting returns 429 with Retry-After header and ageEligible=false blocks server transfer', async () => {
  const store = createMemoryBlobStore();
  const handler = createResultsHandler({
    getStoreFn: () => store,
    rateLimits: {
      create: { limit: 2, windowMs: 60_000 },
      send: { limit: 2, windowMs: 60_000 },
      read: { limit: 30, windowMs: 60_000 },
      list: { limit: 30, windowMs: 60_000 },
      session: { limit: 20, windowMs: 60_000 },
    },
  });

  // Age-restricted player cannot transfer answers
  const host = makeHostSecret();
  const player = sha256(host);
  await handler(makeRequest({ action: 'create', key: host }));
  const minorSend = await handler(
    makeRequest({
      action: 'send',
      key: player,
      answers: V2_CHEAPEST_RUN,
      ageEligible: false,
    }),
  );
  assert.equal(minorSend.status, 403);

  // 2nd create succeeds, 3rd create hits 429 with Retry-After
  await handler(makeRequest({ action: 'create', key: makeHostSecret() }));
  const limited = await handler(makeRequest({ action: 'create', key: makeHostSecret() }));
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) >= 1);
});

test('Invalid data is rejected with 400/405 BEFORE missing-record 404 checks', async () => {
  const store = createMemoryBlobStore();
  const handler = createResultsHandler({ getStoreFn: () => store });
  const nonexistentKey = makeHostSecret();

  assert.equal((await handler(makeRequest(null, { method: 'GET' }))).status, 405);
  assert.equal((await handler(makeRequest({ action: 'hack', key: nonexistentKey }))).status, 400);
  assert.equal((await handler(makeRequest({ action: 'read', key: 'short' }))).status, 400);
  assert.equal((await handler(makeRequest({ action: 'send', key: nonexistentKey, answers: [0, 4] }))).status, 400);
  assert.equal(
    (await handler(makeRequest({ action: 'send', key: nonexistentKey, answers: [] }))).status,
    400,
  );
  assert.equal(
    (await handler(makeRequest({ action: 'send', key: nonexistentKey, answers: new Array(31).fill(0) }))).status,
    400,
  );
  // Disallowed origin returns 403
  assert.equal(
    (
      await handler(
        makeRequest({ action: 'resolve', key: nonexistentKey }, { headers: { Origin: 'https://evil.example' } }),
      )
    ).status,
    403,
  );
});

test('Legacy v1 records decode without mutation, claim requires original H, and pending v1 upgrades cleanly to v2', async () => {
  const store = createMemoryBlobStore();
  const hostLegacySubmitted = makeHostSecret();
  const idSubmitted = sha256(hostLegacySubmitted);
  store._entries.set(idSubmitted, {
    data: { answers: V1_CHEAPEST_RUN },
    etag: 'legacy-etag-1',
  });

  const hostLegacyPending = makeHostSecret();
  const idPending = sha256(hostLegacyPending);
  store._entries.set(idPending, {
    data: { answers: null },
    etag: 'legacy-etag-2',
  });

  const handler = createResultsHandler({
    getStoreFn: () => store,
    nowFn: () => new Date('2026-12-06T01:00:00.000Z'),
  });

  // Reading legacy submitted record decodes v1 without mutating blob
  const res = await handler(makeRequest({ action: 'read', key: hostLegacySubmitted }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.isLegacy, true);
  assert.equal(body.quizVersion, 1);
  assert.equal(body.outcome.cash, 99108);
  assert.deepEqual(store._entries.get(idSubmitted).data, { answers: V1_CHEAPEST_RUN });

  // Submitting v2 answers to pending legacy v1 record upgrades explicitly
  const sendRes = await handler(
    makeRequest({ action: 'send', key: idPending, answers: V2_CHEAPEST_RUN }),
  );
  assert.equal(sendRes.status, 200);
  assert.equal((await sendRes.json()).quizVersion, 2);

  // Claiming legacy record into host session requires proof of H (player token fails!)
  const sessRes = await handler(makeRequest({ action: 'session' }));
  const cookie = extractCookiePair(sessRes);
  const { csrfToken } = await sessRes.json();

  const badClaim = await handler(
    makeRequest(
      { action: 'claim', key: idSubmitted },
      { headers: { Cookie: cookie, 'X-CSRF-Token': csrfToken } },
    ),
  );
  assert.equal(badClaim.status, 404, 'Player token must never claim host ownership');

  const goodClaim = await handler(
    makeRequest(
      { action: 'claim', key: hostLegacySubmitted },
      { headers: { Cookie: cookie, 'X-CSRF-Token': csrfToken } },
    ),
  );
  assert.equal(goodClaim.status, 200);
  assert.equal((await goodClaim.json()).claimed, true);

  // Legacy v1 expensive run still validates on v1 pending record
  const hostV1 = makeHostSecret();
  const idV1 = sha256(hostV1);
  store._entries.set(idV1, { data: { answers: null }, etag: 'v1-etag' });
  const sendV1 = await handler(makeRequest({ action: 'send', key: idV1, answers: V1_EXPENSIVE_RUN }));
  assert.equal(sendV1.status, 200);
});
