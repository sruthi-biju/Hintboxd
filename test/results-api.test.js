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

function makeRequest(body, method = 'POST') {
  return new Request('https://hintboxd.test/.netlify/functions/results', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  });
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

test('Create A and B (v2), player token isolation, decline, share, and delete isolation', async () => {
  const store = createMemoryBlobStore();
  const handler = createResultsHandler({
    getStoreFn: () => store,
    nowFn: () => new Date('2026-12-06T00:00:00.000Z'),
  });

  const hostA = makeHostSecret();
  const playerA = sha256(hostA);
  const hostB = makeHostSecret();
  const playerB = sha256(hostB);
  assert.notEqual(hostA, hostB);
  assert.notEqual(playerA, playerB);

  const createA = await handler(makeRequest({ action: 'create', key: hostA }));
  assert.equal(createA.status, 200);
  assert.equal(createA.headers.get('cache-control'), 'no-store');
  const createABody = await createA.json();
  assert.equal(createABody.quizId, 'broke-club');
  assert.equal(createABody.quizVersion, 2);
  assert.equal(createABody.schemaVersion, 2);

  const dupCreate = await handler(makeRequest({ action: 'create', key: hostA }));
  assert.equal(dupCreate.status, 409);

  const createB = await handler(makeRequest({ action: 'create', key: hostB }));
  assert.equal(createB.status, 200);

  // Player token CANNOT read or delete host record
  assert.equal((await handler(makeRequest({ action: 'read', key: playerA }))).status, 404);
  assert.equal((await handler(makeRequest({ action: 'delete', key: playerA }))).status, 404);

  // Pending before player starts
  const pendingBody = await (await handler(makeRequest({ action: 'read', key: hostA }))).json();
  assert.equal(pendingBody.status, 'pending');
  assert.equal(pendingBody.startedAt, null);
  assert.equal(pendingBody.answers, null);

  // Player clicks Start Quiz -> status transitions to in_progress
  const startRes = await handler(makeRequest({ action: 'start', key: playerA }));
  assert.equal(startRes.status, 200);
  const inProgressBody = await (await handler(makeRequest({ action: 'read', key: hostA }))).json();
  assert.equal(inProgressBody.status, 'in_progress');
  assert.ok(inProgressBody.startedAt);
  assert.equal(inProgressBody.answers, null);

  // Player clicks Get my result -> submits valid v2 run
  const sendA = await handler(makeRequest({ action: 'send', key: playerA, answers: V2_CHEAPEST_RUN }));
  assert.equal(sendA.status, 200);

  // Calling start again after submission never overwrites answers
  const lateStart = await handler(makeRequest({ action: 'start', key: playerA }));
  assert.equal(lateStart.status, 200);

  const bodyA = await (await handler(makeRequest({ action: 'read', key: hostA }))).json();
  assert.equal(bodyA.status, 'submitted');
  assert.deepEqual(bodyA.answers, V2_CHEAPEST_RUN);
  assert.equal(bodyA.outcome.quizVersion, 2);
  assert.equal(bodyA.outcome.verdict, 'Suspiciously Responsible Millionaire');

  // Retry after lost ack returns 409 and never overwrites
  const retryA = await handler(makeRequest({ action: 'send', key: playerA, answers: V2_NEGATIVE_RUN }));
  assert.equal(retryA.status, 409);
  const verifyA = await (await handler(makeRequest({ action: 'read', key: hostA }))).json();
  assert.deepEqual(verifyA.answers, V2_CHEAPEST_RUN);

  // Delete A leaves B intact
  assert.equal((await handler(makeRequest({ action: 'delete', key: hostA }))).status, 200);
  assert.equal((await handler(makeRequest({ action: 'read', key: hostA }))).status, 404);
  assert.equal((await handler(makeRequest({ action: 'read', key: hostB }))).status, 200);
});

test('Race: two simultaneous v2 submissions yield exactly one winner and one 409', async () => {
  let releaseBarrier;
  let waiting = 0;
  const barrier = new Promise((resolve) => {
    releaseBarrier = resolve;
  });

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
    handler(makeRequest({ action: 'send', key: player, answers: V2_CHEAPEST_RUN })),
    handler(makeRequest({ action: 'send', key: player, answers: V2_NEGATIVE_RUN })),
  ]);

  assert.deepEqual([r1.status, r2.status].sort(), [200, 409]);

  const stored = await (await handler(makeRequest({ action: 'read', key: host }))).json();
  assert.deepEqual(stored.answers, r1.status === 200 ? V2_CHEAPEST_RUN : V2_NEGATIVE_RUN);
});

test('Invalid data is rejected with 400/405 BEFORE missing-record 404 checks', async () => {
  const store = createMemoryBlobStore();
  const handler = createResultsHandler({ getStoreFn: () => store });
  const nonexistentKey = makeHostSecret();

  assert.equal((await handler(makeRequest(null, 'GET'))).status, 405);
  assert.equal((await handler(makeRequest({ action: 'hack', key: nonexistentKey }))).status, 400);
  assert.equal((await handler(makeRequest({ action: 'read', key: 'short' }))).status, 400);
  assert.equal((await handler(makeRequest({ action: 'send', key: nonexistentKey, answers: [0, 4] }))).status, 400);
  assert.equal((await handler(makeRequest({ action: 'send', key: nonexistentKey, answers: [0, 3, 0] }))).status, 400);
  assert.equal(
    (await handler(makeRequest({ action: 'send', key: nonexistentKey, answers: [...V2_NEGATIVE_RUN, 0] }))).status,
    400,
  );
});

test('Legacy v1 records containing only answers still decode cleanly without mutating storage', async () => {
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

  const handler = createResultsHandler({ getStoreFn: () => store });

  const res = await handler(makeRequest({ action: 'read', key: hostLegacySubmitted }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.isLegacy, true);
  assert.equal(body.quizId, 'broke-club');
  assert.equal(body.quizVersion, 1);
  assert.equal(body.outcome.cash, 99108);

  // Underlying blob was NOT mutated
  assert.deepEqual(store._entries.get(idSubmitted).data, { answers: V1_CHEAPEST_RUN });
  assert.equal(store._entries.get(idSubmitted).etag, 'legacy-etag-1');

  // Submitting v1 answers to a legacy pending record still works
  const sendRes = await handler(
    makeRequest({ action: 'send', key: idPending, answers: V1_EXPENSIVE_RUN }),
  );
  assert.equal(sendRes.status, 200);
  const readAfter = await (await handler(makeRequest({ action: 'read', key: hostLegacyPending }))).json();
  assert.equal(readAfter.outcome.bankrupt, true);
  assert.equal(readAfter.outcome.endDay, 45);
});

test('Pending legacy v1 link seamlessly upgrades when player submits v2 answers', async () => {
  const store = createMemoryBlobStore();
  const hostLegacyV1 = makeHostSecret();
  const idLegacyV1 = sha256(hostLegacyV1);
  store._entries.set(idLegacyV1, {
    data: {
      schemaVersion: 2,
      quizId: 'broke-club',
      quizVersion: 1,
      createdAt: '2026-12-05T10:00:00.000Z',
      startedAt: null,
      submittedAt: null,
      answers: null,
    },
    etag: 'legacy-v1-etag',
  });

  const handler = createResultsHandler({
    getStoreFn: () => store,
    nowFn: () => new Date('2026-12-06T01:00:00.000Z'),
  });

  const sendRes = await handler(
    makeRequest({ action: 'send', key: idLegacyV1, answers: V2_CHEAPEST_RUN }),
  );
  assert.equal(sendRes.status, 200);
  const sendBody = await sendRes.json();
  assert.equal(sendBody.quizVersion, 2);

  const readRes = await handler(makeRequest({ action: 'read', key: hostLegacyV1 }));
  assert.equal(readRes.status, 200);
  const readBody = await readRes.json();
  assert.equal(readBody.status, 'submitted');
  assert.equal(readBody.quizVersion, 2);
  assert.deepEqual(readBody.answers, V2_CHEAPEST_RUN);
  assert.equal(readBody.outcome.quizVersion, 2);
});

test('Concurrent start ping updating etag does not block send submission', async () => {
  let startCompleted = false;
  const store = createMemoryBlobStore({
    beforeSetHook: async (key, opts) => {
      // Simulate a late `start` write changing the etag right before the first `send` CAS write
      if (opts.onlyIfMatch !== undefined && !startCompleted) {
        startCompleted = true;
        const current = store._entries.get(key);
        if (current && current.data.answers === null) {
          store._entries.set(key, {
            data: { ...current.data, startedAt: '2026-12-06T00:05:00.000Z' },
            etag: 'etag-after-start',
          });
        }
      }
    },
  });

  const handler = createResultsHandler({ getStoreFn: () => store });
  const host = makeHostSecret();
  const player = sha256(host);
  await handler(makeRequest({ action: 'create', key: host }));

  const sendRes = await handler(
    makeRequest({ action: 'send', key: player, answers: V2_CHEAPEST_RUN }),
  );
  assert.equal(sendRes.status, 200);

  const readBody = await (await handler(makeRequest({ action: 'read', key: host }))).json();
  assert.equal(readBody.status, 'submitted');
  assert.deepEqual(readBody.answers, V2_CHEAPEST_RUN);
});
