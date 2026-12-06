import crypto from 'node:crypto';
import { createResultsHandler } from '../netlify/functions/results.mjs';
import { QUESTIONS as BC_V2_QUESTIONS } from '../src/lib/broke-club-v2.js';

const ORIGIN = 'https://staging-hintboxd.example.test';
const VALID_V2_ANSWERS = BC_V2_QUESTIONS.map(() => 0);

function createDisposableBlobStore() {
  const entries = new Map();
  let seq = 0;
  let reads = 0;
  let writes = 0;
  let deletes = 0;

  return {
    async getWithMetadata(key, opts = {}) {
      reads += 1;
      const item = entries.get(key);
      if (!item) return null;
      return {
        data: opts.type === 'json' ? structuredClone(item.data) : JSON.stringify(item.data),
        etag: item.etag,
        metadata: {},
      };
    },
    async setJSON(key, data, opts = {}) {
      writes += 1;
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
      deletes += 1;
      entries.delete(key);
    },
    stats() {
      return { reads, writes, deletes, remainingKeys: entries.size };
    },
    clear() {
      entries.clear();
    },
  };
}

function parseSetCookie(headerVal) {
  if (!headerVal) return null;
  const part = String(headerVal).split(';')[0];
  return part && part.includes('=') ? part : null;
}

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[Math.max(0, idx)].toFixed(2));
}

async function createHostClient(handler, inbox, email, ip) {
  const reqOtp = await handler(
    new Request(`${ORIGIN}/.netlify/functions/results`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: ORIGIN,
        'x-nf-client-connection-ip': ip,
      },
      body: JSON.stringify({ action: 'auth_request', email, acceptedPolicies: true }),
    }),
  );
  if (reqOtp.status !== 200) {
    throw new Error(`Auth request failed: ${reqOtp.status}`);
  }
  const code = inbox.get(email);
  const res = await handler(
    new Request(`${ORIGIN}/.netlify/functions/results`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: ORIGIN,
        'x-nf-client-connection-ip': ip,
      },
      body: JSON.stringify({ action: 'auth_verify', email, code, acceptedPolicies: true }),
    }),
  );
  if (res.status !== 200) {
    throw new Error(`Auth verify failed: ${res.status}`);
  }
  const cookie = parseSetCookie(res.headers.get('set-cookie'));
  const data = await res.json();
  return { cookie, csrfToken: data.csrfToken, ownerId: data.user?.accountId, email, ip };
}

async function apiCall(handler, body, { client = null, ip = '198.51.100.1' } = {}) {
  const headers = {
    'content-type': 'application/json',
    origin: ORIGIN,
    'x-nf-client-connection-ip': client?.ip || ip,
  };
  if (client?.cookie) headers.cookie = client.cookie;
  if (client?.csrfToken) headers['x-csrf-token'] = client.csrfToken;
  const start = performance.now();
  const res = await handler(
    new Request(`${ORIGIN}/.netlify/functions/results`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    }),
  );
  const elapsedMs = performance.now() - start;
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, elapsedMs, headers: res.headers };
}

async function main() {
  const store = createDisposableBlobStore();
  const inbox = new Map();
  // Keep rate limiting active with high synthetic burst ceiling so functional throughput is measured
  const handler = createResultsHandler({
    getStoreFn: () => store,
    allowedOrigins: [ORIGIN],
    maxActiveLinks: 500, // lifted solely for synthetic burst pool seeding
    sendEmailFn: async ({ to, code }) => {
      inbox.set(to, code);
      return { ok: true, mode: 'email' };
    },
    rateLimits: {
      auth_request: { limit: 500, windowMs: 60 * 1000 },
      auth_verify: { limit: 500, windowMs: 60 * 1000 },
      create: { limit: 2000, windowMs: 60 * 1000 },
      send: { limit: 2000, windowMs: 60 * 1000 },
      read: { limit: 5000, windowMs: 60 * 1000 },
      list: { limit: 2000, windowMs: 60 * 1000 },
      resolve: { limit: 5000, windowMs: 60 * 1000 },
      revoke: { limit: 2000, windowMs: 60 * 1000 },
      withdraw: { limit: 2000, windowMs: 60 * 1000 },
      delete: { limit: 2000, windowMs: 60 * 1000 },
      session: { limit: 500, windowMs: 60 * 1000 },
    },
  });

  const metrics = {
    create: [],
    submit: [],
    read: [],
    revoke: [],
    unexpectedErrors: 0,
    crossOwnerLeaks: 0,
    duplicateSubmitsAccepted: 0,
    lostWrites: 0,
    totalOps: 0,
  };

  // 1. Provision 12 isolated synthetic email-authenticated host clients
  const hosts = [];
  for (let i = 0; i < 12; i += 1) {
    hosts.push(await createHostClient(handler, inbox, `load-host-${i}@example.test`, `198.51.100.${10 + i}`));
  }

  // 2. Pre-seed pools of synthetic invitations (100 for submits, 40 for revokes, 40 for reads)
  const submitPool = [];
  const revokePool = [];
  const readPool = [];
  const allCreated = [];

  async function seedInvite(host, bucket) {
    const res = await apiCall(
      handler,
      {
        action: 'create',
        quizId: 'broke-club',
        quizVersion: 2,
        idempotencyKey: crypto.randomUUID(),
      },
      { client: host },
    );
    if (res.status !== 200 || !res.json.playerToken || !res.json.invitationId) {
      throw new Error(`Seed failed: ${res.status} ${JSON.stringify(res.json)}`);
    }
    const item = {
      host,
      playerToken: res.json.playerToken,
      invitationId: res.json.invitationId,
    };
    bucket.push(item);
    allCreated.push(item);
  }

  for (let i = 0; i < 100; i += 1) await seedInvite(hosts[i % hosts.length], submitPool);
  for (let i = 0; i < 40; i += 1) await seedInvite(hosts[i % hosts.length], revokePool);
  for (let i = 0; i < 40; i += 1) await seedInvite(hosts[i % hosts.length], readPool);

  // 3. Execute 400 mixed synthetic operations (25% creates=100, 25% submits=100, 40% reads=160, 10% revokes=40)
  const ops = [];
  for (let i = 0; i < 100; i += 1) ops.push({ type: 'create', idx: i });
  for (let i = 0; i < 100; i += 1) ops.push({ type: 'submit', item: submitPool[i] });
  for (let i = 0; i < 160; i += 1) ops.push({ type: 'read', item: readPool[i % readPool.length] });
  for (let i = 0; i < 40; i += 1) ops.push({ type: 'revoke', item: revokePool[i] });

  // Deterministic Fisher-Yates shuffle
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = ops.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [ops[i], ops[j]] = [ops[j], ops[i]];
  }

  const submittedTracking = [];

  async function runOp(op) {
    metrics.totalOps += 1;
    if (op.type === 'create') {
      const host = hosts[op.idx % hosts.length];
      const res = await apiCall(
        handler,
        {
          action: 'create',
          quizId: 'broke-club',
          quizVersion: 2,
          idempotencyKey: crypto.randomUUID(),
        },
        { client: host },
      );
      metrics.create.push(res.elapsedMs);
      if (res.status !== 200 || !res.json.invitationId) {
        metrics.unexpectedErrors += 1;
      } else {
        allCreated.push({ host, playerToken: res.json.playerToken, invitationId: res.json.invitationId });
      }
      return;
    }

    if (op.type === 'submit') {
      const idem = crypto.randomUUID();
      const res = await apiCall(
        handler,
        {
          action: 'send',
          key: op.item.playerToken,
          answers: VALID_V2_ANSWERS,
          ageEligible: true,
          idempotencyKey: idem,
        },
        { ip: `203.0.113.${(metrics.totalOps % 200) + 1}` },
      );
      metrics.submit.push(res.elapsedMs);
      if (res.status !== 200 || !res.json.ok || !res.json.withdrawalToken) {
        metrics.unexpectedErrors += 1;
      } else {
        submittedTracking.push({ item: op.item, idem });
      }
      return;
    }

    if (op.type === 'read') {
      const res = await apiCall(
        handler,
        { action: 'read', invitationId: op.item.invitationId },
        { client: op.item.host },
      );
      metrics.read.push(res.elapsedMs);
      if (res.status !== 200 || !res.json.status) {
        metrics.unexpectedErrors += 1;
      }
      return;
    }

    if (op.type === 'revoke') {
      const res = await apiCall(
        handler,
        { action: 'revoke', invitationId: op.item.invitationId },
        { client: op.item.host },
      );
      metrics.revoke.push(res.elapsedMs);
      if (res.status !== 200 || !res.json.revoked) {
        metrics.unexpectedErrors += 1;
      }
    }
  }

  // Run waves of concurrency: ramp (5->15), spike (30), recovery (5)
  const waveSizes = [5, 10, 15, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 10, 5];
  let cursor = 0;
  let waveIdx = 0;
  while (cursor < ops.length) {
    const size = waveSizes[waveIdx % waveSizes.length];
    const batch = ops.slice(cursor, cursor + size);
    await Promise.all(batch.map(runOp));
    cursor += size;
    waveIdx += 1;
  }

  // 4. Verify zero lost acknowledged writes and zero cross-owner leakage
  for (const entry of submittedTracking) {
    const ownerRead = await apiCall(
      handler,
      { action: 'read', invitationId: entry.item.invitationId },
      { client: entry.item.host },
    );
    if (ownerRead.status !== 200 || ownerRead.json.status !== 'submitted') {
      metrics.lostWrites += 1;
    }

    const otherHost = hosts[(hosts.indexOf(entry.item.host) + 1) % hosts.length];
    const alienRead = await apiCall(
      handler,
      { action: 'read', invitationId: entry.item.invitationId },
      { client: otherHost },
    );
    if (alienRead.status === 200 || alienRead.json?.answers) {
      metrics.crossOwnerLeaks += 1;
    }
  }

  // 5. Synchronized duplicate submit burst drill (20 concurrent submits on 1 invite)
  const burstHost = hosts[0];
  const burstInvite = await apiCall(
    handler,
    { action: 'create', quizId: 'broke-club', quizVersion: 2, idempotencyKey: crypto.randomUUID() },
    { client: burstHost },
  );
  const competing = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      apiCall(
        handler,
        {
          action: 'send',
          key: burstInvite.json.playerToken,
          answers: VALID_V2_ANSWERS,
          ageEligible: true,
          idempotencyKey: `burst-${i}-${crypto.randomUUID()}`,
        },
        { ip: `203.0.113.${10 + i}` },
      ),
    ),
  );
  const winners = competing.filter((r) => r.status === 200);
  if (winners.length !== 1) {
    metrics.duplicateSubmitsAccepted += Math.abs(winners.length - 1);
  }
  allCreated.push({
    host: burstHost,
    playerToken: burstInvite.json.playerToken,
    invitationId: burstInvite.json.invitationId,
  });

  // 6. Clean up all synthetic fixtures via delete API + clear disposable store
  for (const item of allCreated) {
    await apiCall(
      handler,
      { action: 'delete', invitationId: item.invitationId },
      { client: item.host },
    );
  }
  const storeStatsBeforeClear = store.stats();
  store.clear();

  const errorRate = metrics.totalOps ? metrics.unexpectedErrors / metrics.totalOps : 0;
  const report = {
    environment: 'local-disposable-memory-store',
    totalMixedOperations: metrics.totalOps,
    mix: {
      creates: metrics.create.length,
      submits: metrics.submit.length,
      reads: metrics.read.length,
      revokes: metrics.revoke.length,
    },
    latencyMs: {
      read: { p50: percentile(metrics.read, 50), p95: percentile(metrics.read, 95), p99: percentile(metrics.read, 99) },
      submit: { p50: percentile(metrics.submit, 50), p95: percentile(metrics.submit, 95), p99: percentile(metrics.submit, 99) },
      create: { p50: percentile(metrics.create, 50), p95: percentile(metrics.create, 95), p99: percentile(metrics.create, 99) },
      revoke: { p50: percentile(metrics.revoke, 50), p95: percentile(metrics.revoke, 95), p99: percentile(metrics.revoke, 99) },
    },
    gates: {
      unexpectedErrors: metrics.unexpectedErrors,
      unexpectedErrorRate: Number(errorRate.toFixed(4)),
      crossOwnerLeaks: metrics.crossOwnerLeaks,
      lostWrites: metrics.lostWrites,
      duplicateSubmitsAccepted: metrics.duplicateSubmitsAccepted,
      concurrentBurstWinners: winners.length,
    },
    storeStats: storeStatsBeforeClear,
  };

  console.log(JSON.stringify(report, null, 2));

  const failed =
    report.latencyMs.read.p95 >= 800 ||
    report.latencyMs.submit.p95 >= 1500 ||
    report.gates.unexpectedErrorRate >= 0.01 ||
    report.gates.crossOwnerLeaks > 0 ||
    report.gates.lostWrites > 0 ||
    report.gates.duplicateSubmitsAccepted > 0;

  if (failed) {
    console.error('LOAD TEST FAILED ONE OR MORE GATES');
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
