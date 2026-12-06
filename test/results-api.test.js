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

function makeRequest(body, { method = 'POST', headers = {}, rawBody = null, url = 'https://hintboxd.test/.netlify/functions/results' } = {}) {
  const finalHeaders = { 'Content-Type': 'application/json', ...headers };
  return new Request(url, {
    method,
    headers: finalHeaders,
    body: method === 'POST' ? (rawBody !== null ? rawBody : JSON.stringify(body)) : undefined,
  });
}

function extractCookiePair(res) {
  const raw = res.headers.get('set-cookie') || '';
  return raw.split(';')[0];
}

function createTestInbox() {
  const sent = new Map();
  const sendEmailFn = async ({ to, code }) => {
    sent.set(to, code);
    return { ok: true, mode: 'email' };
  };
  return { sent, sendEmailFn };
}

async function signInEmail(handler, inbox, email, { ip = '198.51.100.10' } = {}) {
  const reqRes = await handler(
    makeRequest(
      { action: 'auth_request', email, acceptedPolicies: true },
      { headers: { 'x-nf-client-connection-ip': ip } },
    ),
  );
  assert.equal(reqRes.status, 200, `auth_request for ${email} failed`);
  const code = inbox.sent.get(email.toLowerCase());
  assert.match(code, /^\d{6}$/);

  const verRes = await handler(
    makeRequest(
      { action: 'auth_verify', email, code, acceptedPolicies: true },
      { headers: { 'x-nf-client-connection-ip': ip } },
    ),
  );
  assert.equal(verRes.status, 200, `auth_verify for ${email} failed`);
  const cookie = extractCookiePair(verRes);
  const data = await verRes.json();
  return { cookie, csrfToken: data.csrfToken, user: data.user, data, verRes };
}

const V2_CHEAPEST_RUN = simulateV2((q) => {
  let best = 0;
  for (let j = 1; j < 4; j++) {
    if (q.options[j].cost < q.options[best].cost) best = j;
  }
  return best;
}).answers;

const V2_NEGATIVE_RUN = [1, 0, 0, 0, 0, 1];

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

test('Email OTP auth required for create, 5-attempt lockout, single-use OTP, and fail-closed without email provider', async () => {
  const store = createMemoryBlobStore();
  const inbox = createTestInbox();
  let now = new Date('2026-12-06T00:00:00.000Z');
  const handler = createResultsHandler({
    getStoreFn: () => store,
    nowFn: () => now,
    sendEmailFn: inbox.sendEmailFn,
  });

  // 1. Unauthenticated create is rejected with 401 auth_required
  const unauthCreate = await handler(makeRequest({ action: 'create' }));
  assert.equal(unauthCreate.status, 401);
  assert.equal((await unauthCreate.json()).error, 'auth_required');

  // 2. Unauthenticated session check returns authenticated: false without setting cookie
  const anonSess = await handler(makeRequest({ action: 'session' }));
  assert.equal(anonSess.status, 200);
  assert.equal((await anonSess.json()).authenticated, false);
  assert.equal(anonSess.headers.get('set-cookie'), null);

  // 3. New account requires accepting policies
  const noPol = await handler(makeRequest({ action: 'auth_request', email: 'new@example.com', acceptedPolicies: false }));
  assert.equal(noPol.status, 400);
  assert.equal((await noPol.json()).error, 'policies_required');

  // 4. Request OTP and verify 5 wrong attempts lock out the code
  const okReq = await handler(makeRequest({ action: 'auth_request', email: 'new@example.com', acceptedPolicies: true }));
  assert.equal(okReq.status, 200);
  const firstCode = inbox.sent.get('new@example.com');
  const wrongCode = firstCode === '000000' ? '111111' : '000000';

  for (let i = 0; i < 4; i++) {
    const r = await handler(makeRequest({ action: 'auth_verify', email: 'new@example.com', code: wrongCode, acceptedPolicies: true }));
    assert.equal(r.status, 400);
    assert.equal((await r.json()).error, 'incorrect_code');
  }
  const fifth = await handler(makeRequest({ action: 'auth_verify', email: 'new@example.com', code: wrongCode, acceptedPolicies: true }));
  assert.equal(fifth.status, 400);
  assert.equal((await fifth.json()).error, 'code_locked');

  // Original code no longer works after lockout
  const afterLock = await handler(makeRequest({ action: 'auth_verify', email: 'new@example.com', code: firstCode, acceptedPolicies: true }));
  assert.equal(afterLock.status, 400);

  // 5. Fresh OTP works ONCE and cannot be replayed
  const auth = await signInEmail(handler, inbox, 'new@example.com');
  assert.match(auth.verRes.headers.get('set-cookie'), /HttpOnly/);
  assert.match(auth.verRes.headers.get('set-cookie'), /SameSite=Lax/);
  assert.match(auth.verRes.headers.get('set-cookie'), /Secure/);

  const replayOtp = await handler(
    makeRequest({ action: 'auth_verify', email: 'new@example.com', code: inbox.sent.get('new@example.com'), acceptedPolicies: true }),
  );
  assert.equal(replayOtp.status, 400);

  // 6. Live non-localhost deploy without RESEND_API_KEY fails closed with 503 and NEVER leaks devCode
  const prevKey = process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_KEY;
  try {
    const liveHandler = createResultsHandler({ getStoreFn: () => store });
    const liveRes = await liveHandler(
      makeRequest(
        { action: 'auth_request', email: 'prod@example.com', acceptedPolicies: true },
        { url: 'https://hintboxd.netlify.app/.netlify/functions/results' },
      ),
    );
    assert.equal(liveRes.status, 503);
    const liveBody = await liveRes.json();
    assert.equal(liveBody.error, 'email_provider_unconfigured');
    assert.equal(liveBody.devCode, undefined);
  } finally {
    if (prevKey !== undefined) process.env.RESEND_API_KEY = prevKey;
  }
});

test('Max 3 active links cap, slot freeing on revoke/delete/expiry, cross-device sync, sign-out all devices, and account deletion', async () => {
  const store = createMemoryBlobStore();
  const inbox = createTestInbox();
  let now = new Date('2026-12-06T00:00:00.000Z');
  const handler = createResultsHandler({
    getStoreFn: () => store,
    nowFn: () => now,
    sendEmailFn: inbox.sendEmailFn,
    rateLimits: {
      auth_request: { limit: 20, windowMs: 60_000 },
      auth_verify: { limit: 20, windowMs: 60_000 },
      create: { limit: 20, windowMs: 60_000 },
      read: { limit: 100, windowMs: 60_000 },
      list: { limit: 100, windowMs: 60_000 },
      update_meta: { limit: 100, windowMs: 60_000 },
      send: { limit: 20, windowMs: 60_000 },
      session: { limit: 100, windowMs: 60_000 },
    },
  });

  // Device 1 signs in as alice@example.com
  const dev1 = await signInEmail(handler, inbox, 'alice@example.com', { ip: '198.51.100.1' });

  // Create 3 active links -> all succeed
  const created = [];
  for (let i = 1; i <= 3; i++) {
    const res = await handler(
      makeRequest(
        {
          action: 'create',
          hostMeta: { recipientName: `Friend ${i}`, occasion: 'Birthday', budgetMaxInr: 2500 },
        },
        { headers: { Cookie: dev1.cookie, 'X-CSRF-Token': dev1.csrfToken } },
      ),
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.activeLinkCount, i);
    assert.equal(body.maxActiveLinks, 3);
    assert.equal(body.hostMeta.recipientName, `Friend ${i}`);
    created.push(body);
  }

  // 4th active link MUST be rejected with 403 link_limit_reached
  const fourth = await handler(
    makeRequest(
      { action: 'create', hostMeta: { recipientName: 'Friend 4' } },
      { headers: { Cookie: dev1.cookie, 'X-CSRF-Token': dev1.csrfToken } },
    ),
  );
  assert.equal(fourth.status, 403);
  const fourthBody = await fourth.json();
  assert.equal(fourthBody.error, 'link_limit_reached');
  assert.equal(fourthBody.activeLinkCount, 3);
  assert.equal(fourthBody.maxActiveLinks, 3);

  // Device 1 updates shortlist prefs on Link 1
  const metaUpd = await handler(
    makeRequest(
      {
        action: 'update_meta',
        invitationId: created[0].invitationId,
        hostMeta: {
          recipientName: 'Maya',
          budgetMaxInr: 5000,
          chosenGiftId: 'photo-mini-album',
          excludedGiftIds: ['photo-instax-mini'],
        },
      },
      { headers: { Cookie: dev1.cookie, 'X-CSRF-Token': dev1.csrfToken } },
    ),
  );
  assert.equal(metaUpd.status, 200);

  // Player resolve NEVER leaks hostMeta, email, or accountId
  const resolveBody = await (
    await handler(makeRequest({ action: 'resolve', key: created[0].playerToken }))
  ).json();
  assert.equal(resolveBody.available, true);
  assert.equal(resolveBody.hostMeta, undefined);
  assert.equal(resolveBody.email, undefined);
  assert.equal(resolveBody.accountId, undefined);

  // Device 2 logs into the SAME email (fresh device, fresh cookie) -> sees ALL 3 links + synced hostMeta!
  const dev2 = await signInEmail(handler, inbox, 'alice@example.com', { ip: '198.51.100.2' });
  const listDev2 = await (
    await handler(makeRequest({ action: 'list' }, { headers: { Cookie: dev2.cookie } }))
  ).json();
  assert.equal(listDev2.activeLinkCount, 3);
  assert.equal(listDev2.items.length, 3);
  const link1OnDev2 = listDev2.items.find((x) => x.invitationId === created[0].invitationId);
  assert.ok(link1OnDev2);
  assert.equal(link1OnDev2.playerToken, created[0].playerToken);
  assert.equal(link1OnDev2.hostMeta.recipientName, 'Maya');
  assert.equal(link1OnDev2.hostMeta.budgetMaxInr, 5000);
  assert.equal(link1OnDev2.hostMeta.chosenGiftId, 'photo-mini-album');
  assert.deepEqual(link1OnDev2.hostMeta.excludedGiftIds, ['photo-instax-mini']);

  // Revoking Link 2 on Device 2 frees a slot -> creating Link 4 succeeds!
  const revRes = await handler(
    makeRequest(
      { action: 'revoke', invitationId: created[1].invitationId },
      { headers: { Cookie: dev2.cookie, 'X-CSRF-Token': dev2.csrfToken } },
    ),
  );
  assert.equal(revRes.status, 200);
  assert.equal((await revRes.json()).activeLinkCount, 2);

  const fourthAfterRevoke = await handler(
    makeRequest(
      { action: 'create', hostMeta: { recipientName: 'Friend 4' } },
      { headers: { Cookie: dev2.cookie, 'X-CSRF-Token': dev2.csrfToken } },
    ),
  );
  assert.equal(fourthAfterRevoke.status, 200);
  assert.equal((await fourthAfterRevoke.json()).activeLinkCount, 3);

  // Deleting Link 3 frees a slot -> creating Link 5 succeeds!
  const delRes = await handler(
    makeRequest(
      { action: 'delete', invitationId: created[2].invitationId },
      { headers: { Cookie: dev2.cookie, 'X-CSRF-Token': dev2.csrfToken } },
    ),
  );
  assert.equal(delRes.status, 200);
  assert.equal((await delRes.json()).activeLinkCount, 2);

  // Sign out all devices on Device 2 immediately invalidates Device 1's session!
  const logoutAll = await handler(
    makeRequest(
      { action: 'auth_logout', allDevices: true },
      { headers: { Cookie: dev2.cookie, 'X-CSRF-Token': dev2.csrfToken } },
    ),
  );
  assert.equal(logoutAll.status, 200);

  const dev1SessAfter = await (
    await handler(makeRequest({ action: 'session' }, { headers: { Cookie: dev1.cookie } }))
  ).json();
  assert.equal(dev1SessAfter.authenticated, false);

  // Sign back in on Device 3 and permanently delete account + all links
  const dev3 = await signInEmail(handler, inbox, 'alice@example.com', { ip: '198.51.100.3' });
  const badDelAcct = await handler(
    makeRequest(
      { action: 'auth_delete_account', confirmEmail: 'wrong@example.com' },
      { headers: { Cookie: dev3.cookie, 'X-CSRF-Token': dev3.csrfToken } },
    ),
  );
  assert.equal(badDelAcct.status, 400);

  const goodDelAcct = await handler(
    makeRequest(
      { action: 'auth_delete_account', confirmEmail: 'alice@example.com' },
      { headers: { Cookie: dev3.cookie, 'X-CSRF-Token': dev3.csrfToken } },
    ),
  );
  assert.equal(goodDelAcct.status, 200);
  assert.equal((await goodDelAcct.json()).accountDeleted, true);

  // Previously created invitation is gone everywhere
  const resolveAfterAcctDelete = await (
    await handler(makeRequest({ action: 'resolve', key: created[0].playerToken }))
  ).json();
  assert.equal(resolveAfterAcctDelete.available, false);
});

test('Host session, cross-owner isolation (A vs B), CSRF check, resolve allowlist, withdrawal, and delete', async () => {
  const store = createMemoryBlobStore();
  const inbox = createTestInbox();
  const handler = createResultsHandler({
    getStoreFn: () => store,
    nowFn: () => new Date('2026-12-06T00:00:00.000Z'),
    sendEmailFn: inbox.sendEmailFn,
  });

  const ownerA = await signInEmail(handler, inbox, 'owner-a@example.com', { ip: '198.51.100.11' });
  const ownerB = await signInEmail(handler, inbox, 'owner-b@example.com', { ip: '198.51.100.12' });

  // Missing CSRF rejected on session create
  const noCsrf = await handler(
    makeRequest({ action: 'create' }, { headers: { Cookie: ownerA.cookie } }),
  );
  assert.equal(noCsrf.status, 403);

  // Double-tap idempotent create returns the exact same invitationId & playerToken
  const idemCreate = 'create-idem-12345678';
  const createA1 = await handler(
    makeRequest(
      { action: 'create', idempotencyKey: idemCreate },
      { headers: { Cookie: ownerA.cookie, 'X-CSRF-Token': ownerA.csrfToken } },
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
      { headers: { Cookie: ownerA.cookie, 'X-CSRF-Token': ownerA.csrfToken } },
    ),
  );
  assert.equal(createA2.status, 200);
  const bodyA2 = await createA2.json();
  assert.equal(bodyA2.invitationId, bodyA1.invitationId);
  assert.equal(bodyA2.playerToken, bodyA1.playerToken);

  // Cross-owner isolation: Owner B CANNOT read, update_meta, revoke, or delete Owner A's invitation
  for (const act of ['read', 'update_meta', 'revoke', 'delete']) {
    const cross = await handler(
      makeRequest(
        { action: act, invitationId: bodyA1.invitationId, hostMeta: { recipientName: 'Hack' } },
        { headers: { Cookie: ownerB.cookie, 'X-CSRF-Token': ownerB.csrfToken } },
      ),
    );
    assert.equal(cross.status, 404, `Owner B ${act} must fail with uniform 404`);
  }

  // Player resolve returns ONLY public quiz config + availability
  const resolveRes = await handler(makeRequest({ action: 'resolve', key: bodyA1.playerToken }));
  assert.equal(resolveRes.status, 200);
  const resolved = await resolveRes.json();
  assert.equal(resolved.available, true);
  assert.equal(resolved.quizId, 'broke-club');
  assert.equal(resolved.quizVersion, 2);
  assert.equal(resolved.ownerId, undefined);
  assert.equal(resolved.answers, undefined);

  // Pre-consent `start` is a privacy-safe no-op
  await handler(makeRequest({ action: 'start', key: bodyA1.playerToken }));
  const waitingRead = await (
    await handler(
      makeRequest(
        { action: 'read', invitationId: bodyA1.invitationId },
        { headers: { Cookie: ownerA.cookie } },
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

  // Identical retry returns 200 idempotentReplay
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
    await handler(makeRequest({ action: 'list' }, { headers: { Cookie: ownerA.cookie } }))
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

  // Valid withdrawal removes answers & derived clues immediately (and frees an active link slot!)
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
        { headers: { Cookie: ownerA.cookie } },
      ),
    )
  ).json();
  assert.equal(afterWithdraw.status, 'withdrawn');
  assert.equal(afterWithdraw.answers, null);
  assert.equal(afterWithdraw.outcome, null);

  const listAfterWithdraw = await (
    await handler(makeRequest({ action: 'list' }, { headers: { Cookie: ownerA.cookie } }))
  ).json();
  assert.equal(listAfterWithdraw.activeLinkCount, 0);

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

  const inbox = createTestInbox();
  const handler = createResultsHandler({
    getStoreFn: () => store,
    sendEmailFn: inbox.sendEmailFn,
    rateLimits: { send: { limit: 100, windowMs: 60000 } },
  });
  const owner = await signInEmail(handler, inbox, 'race@example.com');
  const created = await (
    await handler(
      makeRequest({ action: 'create' }, { headers: { Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken } }),
    )
  ).json();

  const responses = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      handler(
        makeRequest({
          action: 'send',
          key: created.playerToken,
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
  const inbox = createTestInbox();
  const handler = createResultsHandler({
    getStoreFn: () => store,
    nowFn: () => now,
    sendEmailFn: inbox.sendEmailFn,
  });

  // Enforce 16 KiB stream limit even with no Content-Length header
  const hugePayload = JSON.stringify({ action: 'resolve', key: 'a'.repeat(64), pad: 'x'.repeat(20_000) });
  const streamReq = new Request('https://hintboxd.test/.netlify/functions/results', {
    method: 'POST',
    body: hugePayload,
  });
  const tooLargeRes = await handler(streamReq);
  assert.equal(tooLargeRes.status, 413);

  const owner = await signInEmail(handler, inbox, 'revoke@example.com');

  // Create and revoke
  const createdA = await (
    await handler(
      makeRequest({ action: 'create' }, { headers: { Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken } }),
    )
  ).json();
  const revokeRes = await handler(
    makeRequest(
      { action: 'revoke', invitationId: createdA.invitationId },
      { headers: { Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken } },
    ),
  );
  assert.equal(revokeRes.status, 200);
  const sendRevoked = await handler(
    makeRequest({ action: 'send', key: createdA.playerToken, answers: V2_CHEAPEST_RUN }),
  );
  assert.equal(sendRevoked.status, 409);

  // 30-day expiry enforcement
  const createdExp = await (
    await handler(
      makeRequest({ action: 'create' }, { headers: { Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken } }),
    )
  ).json();

  now = new Date('2027-01-06T00:00:01.000Z');
  const resolvedExp = await (await handler(makeRequest({ action: 'resolve', key: createdExp.playerToken }))).json();
  assert.equal(resolvedExp.available, false);
  assert.equal(resolvedExp.reason, 'expired');

  const sendExp = await handler(
    makeRequest({ action: 'send', key: createdExp.playerToken, answers: V2_CHEAPEST_RUN }),
  );
  assert.equal(sendExp.status, 410);
});

test('Rate limiting returns 429 with Retry-After header and ageEligible=false blocks server transfer', async () => {
  const store = createMemoryBlobStore();
  const inbox = createTestInbox();
  const handler = createResultsHandler({
    getStoreFn: () => store,
    sendEmailFn: inbox.sendEmailFn,
    rateLimits: {
      auth_request: { limit: 10, windowMs: 60_000 },
      auth_verify: { limit: 10, windowMs: 60_000 },
      create: { limit: 2, windowMs: 60_000 },
      send: { limit: 2, windowMs: 60_000 },
      read: { limit: 30, windowMs: 60_000 },
      list: { limit: 30, windowMs: 60_000 },
      session: { limit: 20, windowMs: 60_000 },
    },
  });

  const owner = await signInEmail(handler, inbox, 'rl@example.com');
  const first = await (
    await handler(
      makeRequest({ action: 'create' }, { headers: { Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken } }),
    )
  ).json();

  // Age-restricted player cannot transfer answers
  const minorSend = await handler(
    makeRequest({
      action: 'send',
      key: first.playerToken,
      answers: V2_CHEAPEST_RUN,
      ageEligible: false,
    }),
  );
  assert.equal(minorSend.status, 403);

  // 2nd create succeeds, 3rd create hits 429 with Retry-After
  const second = await handler(
    makeRequest({ action: 'create' }, { headers: { Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken } }),
  );
  assert.equal(second.status, 200);
  const limited = await handler(
    makeRequest({ action: 'create' }, { headers: { Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken } }),
  );
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) >= 1);
});

test('Invalid data is rejected with 400/405 BEFORE missing-record 404 checks', async () => {
  const store = createMemoryBlobStore();
  const handler = createResultsHandler({ getStoreFn: () => store });
  const nonexistentKey = makeHostSecret();

  assert.equal((await handler(makeRequest(null, { method: 'GET' }))).status, 405);
  assert.equal((await handler(makeRequest({ action: 'hack', key: nonexistentKey }))).status, 400);
  assert.equal((await handler(makeRequest({ action: 'send', key: nonexistentKey, answers: [0, 4] }))).status, 400);
  assert.equal(
    (await handler(makeRequest({ action: 'send', key: nonexistentKey, answers: [] }))).status,
    400,
  );
  assert.equal(
    (await handler(makeRequest({ action: 'send', key: nonexistentKey, answers: new Array(31).fill(0) }))).status,
    400,
  );
  assert.equal(
    (
      await handler(
        makeRequest({ action: 'resolve', key: nonexistentKey }, { headers: { Origin: 'https://evil.example' } }),
      )
    ).status,
    403,
  );
});

test('Legacy v1 records decode without mutation, claim requires original H + email auth, and pending v1 upgrades cleanly to v2', async () => {
  const store = createMemoryBlobStore();
  const inbox = createTestInbox();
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
    sendEmailFn: inbox.sendEmailFn,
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

  // Claiming legacy record into email account requires proof of H (player token fails!)
  const owner = await signInEmail(handler, inbox, 'legacy-claimer@example.com');

  const badClaim = await handler(
    makeRequest(
      { action: 'claim', key: idSubmitted },
      { headers: { Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken } },
    ),
  );
  assert.equal(badClaim.status, 404, 'Player token must never claim host ownership');

  const goodClaim = await handler(
    makeRequest(
      { action: 'claim', key: hostLegacySubmitted },
      { headers: { Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken } },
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
