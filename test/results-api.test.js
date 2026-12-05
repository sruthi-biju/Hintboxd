import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { createResultsHandler } from '../netlify/functions/results.mjs';
import { simulateStrategy } from '../public/lib/broke-club-v1.js';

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

function makeRequest(body, method = 'POST') {
  return new Request('https://hintboxd.test/.netlify/functions/results', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  });
}

const CHEAPEST_RUN = simulateStrategy((q) => {
  let best = 0;
  for (let j = 1; j < 4; j++) {
    if (q.options[j].cost < q.options[best].cost) best = j;
  }
  return best;
}).answers;

const EXPENSIVE_RUN = simulateStrategy((q) => {
  let best = 0;
  for (let j = 1; j < 4; j++) {
    if (q.options[j].cost > q.options[best].cost) best = j;
  }
  return best;
}).answers;

test('Create A and B, player token isolation, decline, share, and delete isolation', async () => {
  const store = createMemoryBlobStore();
  const handler = createResultsHandler({
    getStoreFn: () => store,
    nowFn: () => new Date('2026-12-05T12:00:00.000Z'),
  });

  const hostA = makeHostSecret();
  const playerA = sha256(hostA);
  const hostB = makeHostSecret();
  const playerB = sha256(hostB);
  assert.notEqual(hostA, hostB);
  assert.notEqual(playerA, playerB);

  // Create A and B
  const createA = await handler(makeRequest({ action: 'create', key: hostA }));
  assert.equal(createA.status, 200);
  assert.equal(createA.headers.get('cache-control'), 'no-store');
  const createABody = await createA.json();
  assert.equal(createABody.quizId, 'broke-club');
  assert.equal(createABody.quizVersion, 1);
  assert.equal(createABody.schemaVersion, 2);

  // Duplicate create returns 409
  const dupCreate = await handler(makeRequest({ action: 'create', key: hostA }));
  assert.equal(dupCreate.status, 409);

  const createB = await handler(makeRequest({ action: 'create', key: hostB }));
  assert.equal(createB.status, 200);

  // Player token CANNOT read or delete host record
  const playerRead = await handler(makeRequest({ action: 'read', key: playerA }));
  assert.equal(playerRead.status, 404);
  const playerDelete = await handler(makeRequest({ action: 'delete', key: playerA }));
  assert.equal(playerDelete.status, 404);

  // Decline case: host reads pending before player submits
  const pendingRead = await handler(makeRequest({ action: 'read', key: hostA }));
  assert.equal(pendingRead.status, 200);
  const pendingBody = await pendingRead.json();
  assert.equal(pendingBody.status, 'pending');
  assert.equal(pendingBody.answers, null);
  assert.equal(pendingBody.outcome, null);

  // Share case: player A submits valid run
  const sendA = await handler(makeRequest({ action: 'send', key: playerA, answers: CHEAPEST_RUN }));
  assert.equal(sendA.status, 200);

  // Host reads A and receives server-derived outcome
  const readA = await handler(makeRequest({ action: 'read', key: hostA }));
  assert.equal(readA.status, 200);
  const bodyA = await readA.json();
  assert.equal(bodyA.status, 'submitted');
  assert.deepEqual(bodyA.answers, CHEAPEST_RUN);
  assert.equal(bodyA.outcome.verdict, 'Family finance minister');
  assert.equal(bodyA.outcome.cash, 99108);
  assert.equal(bodyA.outcome.endDay, 100);
  assert.equal(bodyA.outcome.aura, 160);

  // Retry after lost network ack: returns 409 and never overwrites winner
  const retryA = await handler(makeRequest({ action: 'send', key: playerA, answers: EXPENSIVE_RUN }));
  assert.equal(retryA.status, 409);
  const verifyA = await (await handler(makeRequest({ action: 'read', key: hostA }))).json();
  assert.deepEqual(verifyA.answers, CHEAPEST_RUN);

  // Isolation: delete A leaves B completely intact
  const delA = await handler(makeRequest({ action: 'delete', key: hostA }));
  assert.equal(delA.status, 200);

  const readDeletedA = await handler(makeRequest({ action: 'read', key: hostA }));
  assert.equal(readDeletedA.status, 404);

  const readB = await handler(makeRequest({ action: 'read', key: hostB }));
  assert.equal(readB.status, 200);
  assert.equal((await readB.json()).status, 'pending');
});

test('Race: two simultaneous submissions yield exactly one winner and one 409', async () => {
  let releaseBarrier;
  let waiting = 0;
  const barrier = new Promise((resolve) => {
    releaseBarrier = resolve;
  });

  // Pause both concurrent `send` writes right before setJSON so both read the same initial ETag
  const store = createMemoryBlobStore({
    beforeSetHook: async (_key, opts) => {
      if (opts.onlyIfMatch !== undefined) {
        waiting += 1;
        if (waiting === 2) releaseBarrier();
        await barrier;
      }
    },
  });

  const handler = createResultsHandler({ getStoreFn: () => store });
  const host = makeHostSecret();
  const player = sha256(host);
  await handler(makeRequest({ action: 'create', key: host }));

  const [r1, r2] = await Promise.all([
    handler(makeRequest({ action: 'send', key: player, answers: CHEAPEST_RUN })),
    handler(makeRequest({ action: 'send', key: player, answers: EXPENSIVE_RUN })),
  ]);

  const statuses = [r1.status, r2.status].sort();
  assert.deepEqual(statuses, [200, 409]);

  const stored = await (await handler(makeRequest({ action: 'read', key: host }))).json();
  const expectedWinner = r1.status === 200 ? CHEAPEST_RUN : EXPENSIVE_RUN;
  assert.deepEqual(stored.answers, expectedWinner);
});

test('Invalid data is rejected with 400/405 BEFORE missing-record 404 checks', async () => {
  const store = createMemoryBlobStore();
  const handler = createResultsHandler({ getStoreFn: () => store });
  const nonexistentKey = makeHostSecret();

  // Wrong method
  const getRes = await handler(makeRequest(null, 'GET'));
  assert.equal(getRes.status, 405);
  assert.equal(getRes.headers.get('cache-control'), 'no-store');

  // Bad action
  const badAction = await handler(makeRequest({ action: 'hack', key: nonexistentKey }));
  assert.equal(badAction.status, 400);

  // Malformed keys
  assert.equal((await handler(makeRequest({ action: 'read', key: 'short' }))).status, 400);
  assert.equal((await handler(makeRequest({ action: 'read', key: 'Z'.repeat(64) }))).status, 400);

  // Invalid answers against a NON-EXISTENT key must return 400 (NOT 404!)
  assert.equal(
    (await handler(makeRequest({ action: 'send', key: nonexistentKey, answers: [0, 4] }))).status,
    400,
  );
  assert.equal(
    (await handler(makeRequest({ action: 'send', key: nonexistentKey, answers: [0, 3, 0] }))).status,
    400,
  );
  assert.equal(
    (
      await handler(
        makeRequest({ action: 'send', key: nonexistentKey, answers: [...EXPENSIVE_RUN, 0] }),
      )
    ).status,
    400,
  );
});

test('Legacy records containing only answers decode without mutating storage', async () => {
  const store = createMemoryBlobStore();
  const hostLegacySubmitted = makeHostSecret();
  const idSubmitted = sha256(hostLegacySubmitted);
  store._entries.set(idSubmitted, {
    data: { answers: CHEAPEST_RUN },
    etag: 'legacy-etag-1',
  });

  const hostLegacyPending = makeHostSecret();
  const idPending = sha256(hostLegacyPending);
  store._entries.set(idPending, {
    data: { answers: null },
    etag: 'legacy-etag-2',
  });

  const handler = createResultsHandler({ getStoreFn: () => store });

  // Reading legacy submitted record decodes outcome without mutating stored blob
  const res = await handler(makeRequest({ action: 'read', key: hostLegacySubmitted }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.isLegacy, true);
  assert.equal(body.quizId, 'broke-club');
  assert.equal(body.quizVersion, 1);
  assert.equal(body.outcome.cash, 99108);

  // Underlying blob was NOT mutated
  assert.deepEqual(store._entries.get(idSubmitted).data, { answers: CHEAPEST_RUN });
  assert.equal(store._entries.get(idSubmitted).etag, 'legacy-etag-1');

  // Submitting to a legacy pending record succeeds cleanly
  const sendRes = await handler(
    makeRequest({ action: 'send', key: idPending, answers: EXPENSIVE_RUN }),
  );
  assert.equal(sendRes.status, 200);
  const readAfter = await (await handler(makeRequest({ action: 'read', key: hostLegacyPending }))).json();
  assert.equal(readAfter.outcome.bankrupt, true);
  assert.equal(readAfter.outcome.endDay, 45);
});
