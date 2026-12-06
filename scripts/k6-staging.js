/**
 * Hintboxd V1.1 Staging Load & Burst Verification Script (k6)
 *
 * Run ONLY against an isolated staging site and isolated Blobs store after verifying
 * Netlify plan limits and spend caps:
 *
 *   STAGING_BASE_URL="https://staging-hintboxd.netlify.app" k6 run scripts/k6-staging.js
 *
 * Never point this script at production. Never commit real user tokens.
 */

import http from 'k6/http';
import { check } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

const BASE_URL = (__ENV.STAGING_BASE_URL || '').replace(/\/$/, '');
if (!BASE_URL) {
  throw new Error('Set STAGING_BASE_URL to an isolated staging origin before running k6.');
}
if (/hintboxd\.(com|app|netlify\.app)$/i.test(BASE_URL) && __ENV.ALLOW_TARGET !== '1') {
  throw new Error('Refusing to run against a production-looking domain without ALLOW_TARGET=1.');
}

const API_URL = `${BASE_URL}/.netlify/functions/results`;
const VALID_ANSWERS = Array.from({ length: 15 }, () => 0);

const readLatency = new Trend('api_read_ms', true);
const submitLatency = new Trend('api_submit_ms', true);
const unexpectedErrors = new Rate('unexpected_errors');
const crossOwnerLeaks = new Counter('cross_owner_leaks');

export const options = {
  scenarios: {
    staging_burst: {
      executor: 'ramping-arrival-rate',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 30,
      maxVUs: 120,
      stages: [
        { duration: '2m', target: 10 }, // ramp 1 -> 10 req/s over 2 min
        { duration: '5m', target: 10 }, // hold 10 req/s for 5 min
        { duration: '1m', target: 30 }, // spike 30 req/s for 60 sec
        { duration: '2m', target: 2 },  // recover 2 req/s for 2 min
      ],
    },
  },
  thresholds: {
    api_read_ms: ['p(95)<800'],
    api_submit_ms: ['p(95)<1500'],
    unexpected_errors: ['rate<0.01'],
    cross_owner_leaks: ['count==0'],
  },
};

function randomId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function postJson(payload, csrfToken, cookie) {
  const headers = {
    'Content-Type': 'application/json',
    Origin: BASE_URL,
  };
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  if (cookie) headers.Cookie = cookie;
  return http.post(API_URL, JSON.stringify(payload), { headers });
}

export function setup() {
  // Initialize two isolated synthetic host clients for staging fixture seeding
  const initHost = () => {
    const res = postJson({ action: 'session' });
    if (res.status !== 200) throw new Error(`Session failed: ${res.status}`);
    const body = res.json();
    const rawSetCookie = res.headers['Set-Cookie'] || res.headers['set-cookie'] || '';
    const cookie = String(rawSetCookie).split(';')[0];
    return { csrfToken: body.csrfToken, cookie };
  };

  const hostA = initHost();
  const hostB = initHost();
  const readPool = [];
  for (let i = 0; i < 20; i += 1) {
    const res = postJson(
      { action: 'create', quizId: 'broke-club', quizVersion: 2, idempotencyKey: `seed-${randomId()}` },
      hostA.csrfToken,
      hostA.cookie,
    );
    if (res.status === 200) {
      readPool.push(res.json());
    }
  }
  return { hostA, hostB, readPool };
}

export default function (data) {
  const roll = Math.random();

  // 40% reads (plus 1 in 20 cross-owner isolation check)
  if (roll < 0.4 && data.readPool.length > 0) {
    const target = data.readPool[Math.floor(Math.random() * data.readPool.length)];
    const res = postJson(
      { action: 'read', invitationId: target.invitationId },
      data.hostA.csrfToken,
      data.hostA.cookie,
    );
    readLatency.add(res.timings.duration);
    const ok = check(res, { 'read 200 or 429': (r) => r.status === 200 || r.status === 429 });
    unexpectedErrors.add(!ok);

    if (Math.random() < 0.05) {
      const alien = postJson(
        { action: 'read', invitationId: target.invitationId },
        data.hostB.csrfToken,
        data.hostB.cookie,
      );
      if (alien.status === 200) crossOwnerLeaks.add(1);
    }
    return;
  }

  // 25% creates
  if (roll < 0.65) {
    const res = postJson(
      { action: 'create', quizId: 'broke-club', quizVersion: 2, idempotencyKey: `k6-c-${randomId()}` },
      data.hostA.csrfToken,
      data.hostA.cookie,
    );
    const ok = check(res, { 'create 200 or 429': (r) => r.status === 200 || r.status === 429 });
    unexpectedErrors.add(!ok);
    if (res.status === 200) {
      const created = res.json();
      postJson({ action: 'delete', invitationId: created.invitationId }, data.hostA.csrfToken, data.hostA.cookie);
    }
    return;
  }

  // 25% valid submits (create disposable invite -> submit -> delete)
  if (roll < 0.9) {
    const createdRes = postJson(
      { action: 'create', quizId: 'broke-club', quizVersion: 2, idempotencyKey: `k6-s-${randomId()}` },
      data.hostA.csrfToken,
      data.hostA.cookie,
    );
    if (createdRes.status !== 200) {
      unexpectedErrors.add(createdRes.status !== 429);
      return;
    }
    const created = createdRes.json();
    const submitRes = postJson({
      action: 'send',
      key: created.playerToken,
      answers: VALID_ANSWERS,
      ageEligible: true,
      idempotencyKey: `k6-send-${randomId()}`,
    });
    submitLatency.add(submitRes.timings.duration);
    const ok = check(submitRes, { 'submit 200 or 429': (r) => r.status === 200 || r.status === 429 });
    unexpectedErrors.add(!ok);
    postJson({ action: 'delete', invitationId: created.invitationId }, data.hostA.csrfToken, data.hostA.cookie);
    return;
  }

  // 10% revokes
  const createdRes = postJson(
    { action: 'create', quizId: 'broke-club', quizVersion: 2, idempotencyKey: `k6-r-${randomId()}` },
    data.hostA.csrfToken,
    data.hostA.cookie,
  );
  if (createdRes.status !== 200) {
    unexpectedErrors.add(createdRes.status !== 429);
    return;
  }
  const created = createdRes.json();
  const revRes = postJson(
    { action: 'revoke', invitationId: created.invitationId },
    data.hostA.csrfToken,
    data.hostA.cookie,
  );
  const ok = check(revRes, { 'revoke 200 or 429': (r) => r.status === 200 || r.status === 429 });
  unexpectedErrors.add(!ok);
  postJson({ action: 'delete', invitationId: created.invitationId }, data.hostA.csrfToken, data.hostA.cookie);
}

export function teardown(data) {
  for (const item of data.readPool || []) {
    postJson({ action: 'delete', invitationId: item.invitationId }, data.hostA.csrfToken, data.hostA.cookie);
  }
}
