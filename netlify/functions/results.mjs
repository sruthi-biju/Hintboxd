import { getStore } from '@netlify/blobs';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  ACTIVE_QUIZ_ID,
  ACTIVE_QUIZ_VERSION,
  CONSENT_VERSION,
  DEFAULT_EXPIRY_DAYS,
  buildRevokedRecord,
  buildSubmittedRecord,
  buildWithdrawnRecord,
  createChallengeRecord,
  decodeStoredRecord,
  getAllowedSubmissionUpgrade,
  isValidInvitationId,
  isValidToken,
  replayByVersion,
} from '../../src/lib/record-codec.js';
import {
  getPublicQuizConfig,
  isActiveQuizVersion,
} from '../../src/lib/quiz-registry.js';

const ALLOWED_ACTIONS = new Set([
  'session',
  'create',
  'resolve',
  'list',
  'read',
  'send',
  'withdraw',
  'revoke',
  'delete',
  'claim',
  'start', // kept as privacy-safe no-op for legacy cached clients
]);

const MAX_BODY_BYTES = 16 * 1024;
const SESSION_COOKIE = 'hb_host_session';
const SESSION_TTL_SEC = DEFAULT_EXPIRY_DAYS * 24 * 60 * 60;
const LIST_BATCH_CAP = 20;

const DEFAULT_RATE_LIMITS = Object.freeze({
  create: { limit: 10, windowMs: 10 * 60 * 1000 },
  send: { limit: 5, windowMs: 60 * 1000 },
  read: { limit: 30, windowMs: 60 * 1000 },
  list: { limit: 30, windowMs: 60 * 1000 },
  session: { limit: 20, windowMs: 10 * 60 * 1000 },
});

function sha256Hex(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

function reply(payload, status = 200, extraHeaders = {}) {
  return Response.json(payload, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function buildSessionCookie(token, { secure = true } = {}) {
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${SESSION_TTL_SEC}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function isHttpsRequest(req) {
  try {
    const proto = req.headers?.get?.('x-forwarded-proto');
    if (proto) return proto.split(',')[0].trim() === 'https';
    return new URL(req.url).protocol === 'https:';
  } catch {
    return true;
  }
}

/**
 * Enforces the 16 KiB limit on the actual incoming stream even when Content-Length is omitted.
 */
async function readBoundedJson(req, maxBytes = MAX_BODY_BYTES) {
  const declared = Number(req.headers?.get?.('content-length') || 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { ok: false, status: 413, error: 'payload_too_large', message: 'Request payload is too large.' };
  }

  let total = 0;
  const chunks = [];

  if (req.body && typeof req.body.getReader === 'function') {
    const reader = req.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const buf = value instanceof Uint8Array ? value : Buffer.from(value);
        total += buf.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          return {
            ok: false,
            status: 413,
            error: 'payload_too_large',
            message: 'Request payload exceeds 16 KiB limit.',
          };
        }
        chunks.push(buf);
      }
    } catch {
      return { ok: false, status: 400, error: 'invalid_json', message: 'Could not read request body.' };
    }
  } else {
    const text = await req.text().catch(() => null);
    if (text === null) {
      return { ok: false, status: 400, error: 'invalid_json', message: 'Could not read request body.' };
    }
    const buf = Buffer.from(text, 'utf8');
    if (buf.byteLength > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: 'payload_too_large',
        message: 'Request payload exceeds 16 KiB limit.',
      };
    }
    chunks.push(buf);
  }

  try {
    const raw = Buffer.concat(chunks).toString('utf8');
    const body = JSON.parse(raw);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { ok: false, status: 400, error: 'invalid_body', message: 'Request body must be a JSON object.' };
    }
    return { ok: true, body };
  } catch {
    return { ok: false, status: 400, error: 'invalid_json', message: 'Request body must be valid JSON.' };
  }
}

function validateAnswerShape(answers) {
  if (!Array.isArray(answers) || answers.length === 0 || answers.length > 30) {
    return { valid: false, error: 'invalid_answers', message: 'Answers must be a non-empty array of 1–30 choices.' };
  }
  for (let i = 0; i < answers.length; i++) {
    const n = answers[i];
    if (!Number.isInteger(n) || n < 0 || n > 3) {
      return {
        valid: false,
        error: 'invalid_choice',
        message: `Answer at index ${i} must be an integer between 0 and 3.`,
      };
    }
  }
  return { valid: true };
}

function isOriginAllowed(req, allowedOrigins = null) {
  const origin = req.headers?.get?.('origin');
  if (!origin) return true; // Same-origin non-CORS or server test call
  try {
    const reqOrigin = new URL(req.url).origin;
    if (origin === reqOrigin) return true;
  } catch {
    // ignore URL parse error
  }
  if (Array.isArray(allowedOrigins) && allowedOrigins.includes(origin)) return true;
  return false;
}

async function checkRateLimit(db, bucketKey, rule, nowMs) {
  if (!rule || rule.limit <= 0) return { allowed: true };
  const storeKey = `rl:${bucketKey}`;
  try {
    const existing = await db.getWithMetadata(storeKey, { type: 'json' });
    const data = existing?.data;
    if (!data || typeof data.resetAt !== 'number' || nowMs >= data.resetAt) {
      await db.setJSON(storeKey, { count: 1, resetAt: nowMs + rule.windowMs });
      return { allowed: true };
    }
    if (data.count >= rule.limit) {
      const retryAfterSec = Math.max(1, Math.ceil((data.resetAt - nowMs) / 1000));
      return { allowed: false, retryAfterSec };
    }
    await db.setJSON(storeKey, { count: data.count + 1, resetAt: data.resetAt });
    return { allowed: true };
  } catch {
    // Fail open only if rate-limit metadata read fails transiently
    return { allowed: true };
  }
}

async function loadHostSession(db, req, nowMs) {
  const cookies = parseCookies(req.headers?.get?.('cookie'));
  const rawToken = cookies[SESSION_COOKIE];
  if (!rawToken || !/^[a-f0-9]{64}$/.test(rawToken)) return null;

  const digest = sha256Hex(rawToken);
  const item = await db.getWithMetadata(`sess:${digest}`, { type: 'json' });
  const data = item?.data;
  if (!data || !data.ownerId) return null;
  if (data.expiresAt && Date.parse(data.expiresAt) <= nowMs) return null;
  return {
    digest,
    etag: item.etag,
    data,
  };
}

async function createHostSession(db, now) {
  const rawToken = randomBytes(32).toString('hex');
  const digest = sha256Hex(rawToken);
  const ownerId = randomBytes(16).toString('hex');
  const csrfToken = randomBytes(24).toString('hex');
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SEC * 1000).toISOString();
  const sessionData = {
    ownerId,
    csrfToken,
    createdAt,
    expiresAt,
    invitationIds: [],
  };
  await db.setJSON(`sess:${digest}`, sessionData, { onlyIfNew: true });
  return { rawToken, digest, data: sessionData };
}

async function appendInvitationToSession(db, session, invitationId) {
  if (!session || !invitationId) return;
  const current = Array.isArray(session.data.invitationIds) ? session.data.invitationIds : [];
  if (current.includes(invitationId)) return;
  const updated = {
    ...session.data,
    invitationIds: [invitationId, ...current].slice(0, 60),
  };
  await db.setJSON(`sess:${session.digest}`, updated);
  session.data = updated;
}

async function removeInvitationFromSession(db, session, invitationId) {
  if (!session || !invitationId) return;
  const current = Array.isArray(session.data.invitationIds) ? session.data.invitationIds : [];
  const next = current.filter((id) => id !== invitationId);
  const updated = { ...session.data, invitationIds: next };
  await db.setJSON(`sess:${session.digest}`, updated);
  session.data = updated;
}

export function createResultsHandler({
  getStoreFn = () => getStore({ name: 'rounds', consistency: 'strong' }),
  nowFn = () => new Date(),
  rateLimits = DEFAULT_RATE_LIMITS,
  allowedOrigins = null,
} = {}) {
  return async function handleResults(req) {
    if (req.method !== 'POST') {
      return reply({ error: 'method_not_allowed', message: 'Only POST requests are supported.' }, 405);
    }

    if (!isOriginAllowed(req, allowedOrigins)) {
      return reply({ error: 'forbidden_origin', message: 'Origin is not permitted.' }, 403);
    }

    const parsed = await readBoundedJson(req, MAX_BODY_BYTES);
    if (!parsed.ok) {
      return reply({ error: parsed.error, message: parsed.message }, parsed.status);
    }

    const body = parsed.body;
    const { action, key, invitationId, answers, idempotencyKey, withdrawalToken, quizId, quizVersion } = body;

    if (typeof action !== 'string' || !ALLOWED_ACTIONS.has(action)) {
      return reply({ error: 'invalid_action', message: 'Unsupported action.' }, 400);
    }

    // Validate bounded answer shape BEFORE touching storage on `send`
    if (action === 'send') {
      const shape = validateAnswerShape(answers);
      if (!shape.valid) {
        return reply({ error: shape.error, message: shape.message }, 400);
      }
      if (body.ageEligible === false) {
        return reply(
          { error: 'age_restricted', message: 'Sharing is disabled for this session. Your results stay local.' },
          403,
        );
      }
    }

    let db;
    try {
      db = getStoreFn();
    } catch {
      return reply({ error: 'storage_unavailable', message: 'Storage is temporarily unavailable.' }, 503);
    }

    const now = nowFn();
    const nowMs = now.getTime();
    const clientIpHash = sha256Hex(
      req.headers?.get?.('x-nf-client-connection-ip') ||
        req.headers?.get?.('x-forwarded-for') ||
        'local',
    ).slice(0, 16);

    try {
      // --- 1. SESSION BOOTSTRAP (opaque HttpOnly guest host session) ---
      if (action === 'session') {
        const existing = await loadHostSession(db, req, nowMs);
        if (existing) {
          return reply({
            ok: true,
            hasSession: true,
            csrfToken: existing.data.csrfToken,
            expiresAt: existing.data.expiresAt,
            oidcEnabled: Boolean(process.env.OIDC_ISSUER && process.env.OIDC_CLIENT_ID),
          });
        }

        const rl = await checkRateLimit(db, `session:${clientIpHash}`, rateLimits?.session, nowMs);
        if (!rl.allowed) {
          return reply(
            { error: 'rate_limited', message: 'Too many session requests. Try again shortly.' },
            429,
            { 'Retry-After': String(rl.retryAfterSec) },
          );
        }

        const created = await createHostSession(db, now);
        return reply(
          {
            ok: true,
            hasSession: true,
            csrfToken: created.data.csrfToken,
            expiresAt: created.data.expiresAt,
            oidcEnabled: Boolean(process.env.OIDC_ISSUER && process.env.OIDC_CLIENT_ID),
          },
          200,
          { 'Set-Cookie': buildSessionCookie(created.rawToken, { secure: isHttpsRequest(req) }) },
        );
      }

      // --- 2. PLAYER RESOLVE (returns public quiz config & availability ONLY) ---
      if (action === 'resolve') {
        if (!isValidToken(key)) {
          return reply({ available: false, reason: 'invalid' }, 400);
        }
        const item = await db.getWithMetadata(key, { type: 'json' });
        if (!item?.data) {
          return reply({ available: false, reason: 'unavailable' }, 200);
        }
        const decoded = decodeStoredRecord(item.data, { now });
        if (!decoded.valid) {
          return reply({ available: false, reason: 'unavailable' }, 200);
        }
        if (decoded.status === 'expired') {
          return reply({ available: false, reason: 'expired' }, 200);
        }
        if (decoded.status === 'revoked' || decoded.status === 'withdrawn') {
          return reply({ available: false, reason: 'unavailable' }, 200);
        }
        if (decoded.status === 'submitted') {
          return reply({ available: false, reason: 'used' }, 200);
        }

        // Strict allowlist: NEVER return ownerId, budget, notes, or host metadata
        const targetQuizId =
          decoded.quizId === 'broke-club' && decoded.quizVersion === 1
            ? ACTIVE_QUIZ_ID
            : decoded.quizId;
        const targetQuizVersion =
          decoded.quizId === 'broke-club' && decoded.quizVersion === 1
            ? ACTIVE_QUIZ_VERSION
            : decoded.quizVersion;
        const pub = getPublicQuizConfig(targetQuizId, targetQuizVersion);
        return reply({
          available: true,
          ...pub,
          expiresAt: decoded.expiresAt,
        });
      }

      // --- 3. PRIVACY-SAFE NO-OP START (preserves backward compat without recording pre-consent activity) ---
      if (action === 'start') {
        if (!isValidToken(key)) {
          return reply({ error: 'invalid_key', message: 'Malformed challenge key.' }, 400);
        }
        return reply({ ok: true, status: 'waiting' });
      }

      // --- 4. PLAYER SEND (explicit consent, version-specific replay, idempotent retry, withdrawal secret) ---
      if (action === 'send') {
        if (!isValidToken(key)) {
          return reply({ error: 'invalid_key', message: 'Malformed challenge key.' }, 400);
        }
        const rl = await checkRateLimit(db, `send:${key.slice(0, 16)}`, rateLimits?.send, nowMs);
        if (!rl.allowed) {
          return reply(
            { error: 'rate_limited', message: 'Too many submit attempts. Please wait a moment.' },
            429,
            { 'Retry-After': String(rl.retryAfterSec) },
          );
        }

        const reqDigest = sha256Hex(JSON.stringify(answers));
        const cleanIdem =
          typeof idempotencyKey === 'string' && idempotencyKey.length >= 8 && idempotencyKey.length <= 128
            ? idempotencyKey
            : null;

        const item = await db.getWithMetadata(key, { type: 'json' });
        const rawData = item?.data;
        if (!rawData) {
          return reply({ error: 'not_found', message: 'This challenge is unavailable.' }, 404);
        }

        const decoded = decodeStoredRecord(rawData, { now });
        if (!decoded.valid) {
          return reply({ error: 'corrupt_record', message: 'Stored challenge is unreadable.' }, 500);
        }
        if (decoded.status === 'expired') {
          return reply({ error: 'expired', message: 'This challenge has expired.' }, 410);
        }
        if (decoded.status === 'revoked' || decoded.status === 'withdrawn') {
          return reply({ error: 'unavailable', message: 'This challenge is no longer active.' }, 409);
        }

        // Idempotent replay check: same idempotencyKey + identical payload returns 200
        if (decoded.answers !== null) {
          if (
            cleanIdem &&
            decoded.submitIdempotencyKey === cleanIdem &&
            decoded.requestDigest === reqDigest
          ) {
            return reply({
              ok: true,
              submitted: true,
              idempotentReplay: true,
              quizId: decoded.quizId,
              quizVersion: decoded.quizVersion,
              submittedAt: decoded.submittedAt,
              expiresAt: decoded.expiresAt,
            });
          }
          return reply(
            { error: 'already_submitted', message: 'A response has already been submitted for this challenge.' },
            409,
          );
        }

        // Record-specific replay dispatch (prevents cross-quiz misinterpretation!)
        let targetQuizId = decoded.quizId;
        let targetQuizVersion = decoded.quizVersion;
        let replayed = replayByVersion(targetQuizId, targetQuizVersion, answers);

        if (!replayed.valid) {
          const upgrade = getAllowedSubmissionUpgrade(targetQuizId, targetQuizVersion);
          if (upgrade) {
            const upgradedCheck = replayByVersion(upgrade.quizId, upgrade.quizVersion, answers);
            if (upgradedCheck.valid) {
              targetQuizId = upgrade.quizId;
              targetQuizVersion = upgrade.quizVersion;
              replayed = upgradedCheck;
            }
          }
        }

        if (!replayed.valid) {
          return reply(
            { error: replayed.code.toLowerCase(), message: replayed.message },
            400,
          );
        }

        const newWithdrawalToken = randomBytes(32).toString('hex');
        const withdrawalDigest = sha256Hex(newWithdrawalToken);

        const updated = buildSubmittedRecord(rawData, answers, {
          now,
          submitIdempotencyKey: cleanIdem,
          requestDigest: reqDigest,
          withdrawalDigest,
          consentVersion: CONSENT_VERSION,
          quizIdOverride: targetQuizId,
          quizVersionOverride: targetQuizVersion,
        });

        const write = await db.setJSON(key, updated, { onlyIfMatch: item.etag });
        if (!write || !write.modified) {
          // Re-check latest state: revoke/delete wins; identical idempotencyKey succeeds; conflicting loses with 409
          const latest = await db.getWithMetadata(key, { type: 'json' });
          if (!latest?.data) {
            return reply({ error: 'not_found', message: 'This challenge was removed.' }, 404);
          }
          const latestDec = decodeStoredRecord(latest.data, { now });
          if (
            latestDec.valid &&
            latestDec.status === 'submitted' &&
            cleanIdem &&
            latestDec.submitIdempotencyKey === cleanIdem &&
            latestDec.requestDigest === reqDigest
          ) {
            return reply({
              ok: true,
              submitted: true,
              idempotentReplay: true,
              quizId: latestDec.quizId,
              quizVersion: latestDec.quizVersion,
              submittedAt: latestDec.submittedAt,
              expiresAt: latestDec.expiresAt,
            });
          }
          return reply(
            { error: 'already_submitted', message: 'This challenge could not accept another submission.' },
            409,
          );
        }

        // Strict player-only response allowlist (no host metadata, no budget, no gift clues)
        return reply({
          ok: true,
          submitted: true,
          quizId: updated.quizId,
          quizVersion: updated.quizVersion,
          submittedAt: updated.submittedAt,
          expiresAt: updated.expiresAt,
          withdrawalToken: newWithdrawalToken,
        });
      }

      // --- 5. PLAYER WITHDRAWAL (verifies receipt secret digest, removes answers & clues immediately) ---
      if (action === 'withdraw') {
        if (!isValidToken(key) || !isValidToken(withdrawalToken)) {
          return reply({ error: 'invalid_withdrawal', message: 'Invalid withdrawal receipt.' }, 400);
        }
        const item = await db.getWithMetadata(key, { type: 'json' });
        if (!item?.data) {
          return reply({ error: 'not_found', message: 'Submission not found or already removed.' }, 404);
        }
        const decoded = decodeStoredRecord(item.data, { now });
        if (!decoded.valid || decoded.status !== 'submitted' || !decoded.withdrawalDigest) {
          return reply({ error: 'unavailable', message: 'Submission is not available for withdrawal.' }, 409);
        }
        const providedDigest = sha256Hex(withdrawalToken);
        if (!safeEqualHex(providedDigest, decoded.withdrawalDigest)) {
          return reply({ error: 'forbidden', message: 'Invalid withdrawal receipt.' }, 403);
        }

        const withdrawn = buildWithdrawnRecord(item.data, { now });
        const write = await db.setJSON(key, withdrawn, { onlyIfMatch: item.etag });
        if (!write || !write.modified) {
          return reply({ error: 'conflict', message: 'Could not complete withdrawal. Retry once.' }, 409);
        }
        return reply({ ok: true, withdrawn: true, withdrawnAt: withdrawn.withdrawnAt });
      }

      // --- HOST ACTIONS (Session cookie + CSRF OR Legacy #H secret proof) ---
      const hostSession = await loadHostSession(db, req, nowMs);
      const csrfHeader = req.headers?.get?.('x-csrf-token') || '';
      const hasValidCsrf = Boolean(hostSession && safeEqualHex(csrfHeader, hostSession.data.csrfToken));
      const hasLegacyKey = isValidToken(key);

      // --- 6. CREATE INVITATION ---
      if (action === 'create') {
        const requestedQuizId = typeof quizId === 'string' ? quizId : ACTIVE_QUIZ_ID;
        const requestedQuizVersion =
          Number.isInteger(quizVersion) ? quizVersion : ACTIVE_QUIZ_VERSION;

        if (!isActiveQuizVersion(requestedQuizId, requestedQuizVersion)) {
          return reply(
            { error: 'inactive_quiz', message: 'Selected quiz version is not active for new links.' },
            400,
          );
        }

        // Legacy create mode (key = H provided directly) vs Session create mode
        const usingSessionOnly = !hasLegacyKey;
        let activeSession = hostSession;
        let setCookieHeader = null;

        if (usingSessionOnly) {
          if (activeSession && !hasValidCsrf) {
            return reply({ error: 'csrf_invalid', message: 'Invalid or missing CSRF token.' }, 403);
          }
          if (!activeSession) {
            const createdSess = await createHostSession(db, now);
            activeSession = { digest: createdSess.digest, data: createdSess.data };
            setCookieHeader = buildSessionCookie(createdSess.rawToken, { secure: isHttpsRequest(req) });
          }
        }

        const rlKey = activeSession ? `create:${activeSession.data.ownerId}` : `create:${clientIpHash}`;
        const rl = await checkRateLimit(db, rlKey, rateLimits?.create, nowMs);
        if (!rl.allowed) {
          return reply(
            { error: 'rate_limited', message: 'Too many links created recently. Please wait a bit.' },
            429,
            { 'Retry-After': String(rl.retryAfterSec) },
          );
        }

        // Idempotent create deduplication (prevents double-tap creating 2 invitations!)
        const cleanIdem =
          typeof idempotencyKey === 'string' && idempotencyKey.length >= 8 && idempotencyKey.length <= 128
            ? idempotencyKey
            : null;
        if (cleanIdem && activeSession) {
          const idemKey = `idem:create:${activeSession.data.ownerId}:${sha256Hex(cleanIdem).slice(0, 24)}`;
          const prev = await db.getWithMetadata(idemKey, { type: 'json' });
          if (prev?.data) {
            return reply(prev.data, 200, setCookieHeader ? { 'Set-Cookie': setCookieHeader } : {});
          }
        }

        const playerToken = hasLegacyKey ? sha256Hex(key) : randomBytes(32).toString('hex');
        const invId = playerToken; // Storage key for the invitation document is playerToken

        const record = createChallengeRecord({
          quizId: requestedQuizId,
          quizVersion: requestedQuizVersion,
          ownerId: activeSession ? activeSession.data.ownerId : null,
          invitationId: invId,
          idempotencyKey: cleanIdem,
          now,
        });

        const write = await db.setJSON(invId, record, { onlyIfNew: true });
        if (!write || !write.modified) {
          return reply({ error: 'already_exists', message: 'Challenge already exists.' }, 409);
        }

        if (activeSession) {
          await appendInvitationToSession(db, activeSession, invId);
        }

        const responsePayload = {
          ok: true,
          invitationId: invId,
          playerToken,
          schemaVersion: record.schemaVersion,
          quizId: record.quizId,
          quizVersion: record.quizVersion,
          createdAt: record.createdAt,
          expiresAt: record.expiresAt,
          csrfToken: activeSession ? activeSession.data.csrfToken : null,
        };

        if (cleanIdem && activeSession) {
          const idemKey = `idem:create:${activeSession.data.ownerId}:${sha256Hex(cleanIdem).slice(0, 24)}`;
          await db.setJSON(idemKey, responsePayload);
        }

        return reply(
          responsePayload,
          200,
          setCookieHeader ? { 'Set-Cookie': setCookieHeader } : {},
        );
      }

      // --- 7. CLAIM LEGACY #H INVITATION INTO HOST SESSION (requires proof of H + CSRF) ---
      if (action === 'claim') {
        if (!hostSession || !hasValidCsrf) {
          return reply({ error: 'unauthorized', message: 'Valid host session and CSRF token required.' }, 403);
        }
        if (!hasLegacyKey) {
          return reply({ error: 'invalid_key', message: 'Original host link secret is required to claim.' }, 400);
        }
        const targetId = sha256Hex(key);
        const item = await db.getWithMetadata(targetId, { type: 'json' });
        if (!item?.data) {
          return reply({ error: 'not_found', message: 'Challenge not found.' }, 404);
        }
        if (item.data.ownerId && item.data.ownerId !== hostSession.data.ownerId) {
          return reply({ error: 'not_found', message: 'Challenge not found.' }, 404);
        }
        const claimed = {
          ...item.data,
          ownerId: hostSession.data.ownerId,
          invitationId: targetId,
        };
        await db.setJSON(targetId, claimed, { onlyIfMatch: item.etag });
        await appendInvitationToSession(db, hostSession, targetId);
        return reply({ ok: true, claimed: true, invitationId: targetId });
      }

      // --- 8. LIST HOST INVITATIONS (compact status & expiry only, capped batch, owner-checked) ---
      if (action === 'list') {
        if (!hostSession) {
          return reply({ ok: true, items: [] });
        }
        const rl = await checkRateLimit(db, `list:${hostSession.data.ownerId}`, rateLimits?.list, nowMs);
        if (!rl.allowed) {
          return reply(
            { error: 'rate_limited', message: 'Too many refresh requests. Try again shortly.' },
            429,
            { 'Retry-After': String(rl.retryAfterSec) },
          );
        }

        const ownedIds = Array.isArray(hostSession.data.invitationIds)
          ? hostSession.data.invitationIds
          : [];
        const requestedIds = Array.isArray(body.invitationIds)
          ? body.invitationIds.filter((id) => isValidInvitationId(id) && ownedIds.includes(id))
          : ownedIds;
        const pageIds = requestedIds.slice(0, LIST_BATCH_CAP);

        const items = [];
        for (const id of pageIds) {
          const item = await db.getWithMetadata(id, { type: 'json' });
          if (!item?.data) {
            items.push({ invitationId: id, status: 'deleted' });
            continue;
          }
          if (item.data.ownerId && item.data.ownerId !== hostSession.data.ownerId) {
            continue;
          }
          const decoded = decodeStoredRecord(item.data, { now });
          if (!decoded.valid) continue;
          items.push({
            invitationId: id,
            quizId: decoded.quizId,
            quizVersion: decoded.quizVersion,
            status: decoded.status,
            hasAnswers: decoded.status === 'submitted',
            createdAt: decoded.createdAt,
            expiresAt: decoded.expiresAt,
            verdict: decoded.outcome?.verdict || null,
          });
        }

        return reply({ ok: true, items });
      }

      // --- Resolve target record ID & verify host ownership for read / revoke / delete ---
      let targetId = null;
      let authorizedByLegacyKey = false;

      if (hasLegacyKey) {
        targetId = sha256Hex(key);
        authorizedByLegacyKey = true;
      } else if (isValidInvitationId(invitationId) && hostSession) {
        targetId = invitationId;
      } else {
        return reply({ error: 'invalid_key', message: 'Malformed challenge key or missing session.' }, 400);
      }

      if ((action === 'revoke' || action === 'delete') && !authorizedByLegacyKey && !hasValidCsrf) {
        return reply({ error: 'csrf_invalid', message: 'Invalid or missing CSRF token.' }, 403);
      }

      if (action === 'read') {
        const rlBucket = hostSession ? `read:${hostSession.data.ownerId}` : `read:${clientIpHash}`;
        const rl = await checkRateLimit(db, rlBucket, rateLimits?.read, nowMs);
        if (!rl.allowed) {
          return reply(
            { error: 'rate_limited', message: 'Too many report reads. Please wait a moment.' },
            429,
            { 'Retry-After': String(rl.retryAfterSec) },
          );
        }
      }

      const item = await db.getWithMetadata(targetId, { type: 'json' });
      const rawData = item?.data;
      if (!rawData) {
        return reply({ error: 'not_found', message: 'Challenge not found or deleted.' }, 404);
      }

      // Strict ownership check when using session cookie (unrelated hosts get uniform 404!)
      if (!authorizedByLegacyKey) {
        if (!hostSession || !rawData.ownerId || rawData.ownerId !== hostSession.data.ownerId) {
          return reply({ error: 'not_found', message: 'Challenge not found or deleted.' }, 404);
        }
      } else if (rawData.ownerId && hostSession && rawData.ownerId !== hostSession.data.ownerId) {
        // Legacy key still proves possession of H unless explicitly locked; keep legacy H working.
      }

      // --- 9. HOST READ ---
      if (action === 'read') {
        const decoded = decodeStoredRecord(rawData, { now });
        if (!decoded.valid) {
          return reply({ error: decoded.code.toLowerCase(), message: decoded.message }, 500);
        }
        return reply({
          invitationId: targetId,
          schemaVersion: decoded.schemaVersion,
          isLegacy: decoded.isLegacy,
          quizId: decoded.quizId,
          quizVersion: decoded.quizVersion,
          createdAt: decoded.createdAt,
          expiresAt: decoded.expiresAt,
          revokedAt: decoded.revokedAt,
          withdrawnAt: decoded.withdrawnAt,
          submittedAt: decoded.submittedAt,
          status: decoded.status,
          answers: decoded.answers,
          outcome: decoded.outcome,
          legacyWarning: decoded.legacyWarning || null,
        });
      }

      // --- 10. HOST REVOKE ---
      if (action === 'revoke') {
        const revoked = buildRevokedRecord(rawData, { now });
        await db.setJSON(targetId, revoked);
        return reply({ ok: true, revoked: true, invitationId: targetId, revokedAt: revoked.revokedAt });
      }

      // --- 11. HOST DELETE ---
      if (action === 'delete') {
        await db.delete(targetId);
        if (hostSession) {
          await removeInvitationFromSession(db, hostSession, targetId);
        }
        return reply({ ok: true, deleted: true, invitationId: targetId });
      }

      return reply({ error: 'invalid_action', message: 'Unsupported action.' }, 400);
    } catch {
      return reply({ error: 'storage_error', message: 'Server error while processing request.' }, 500);
    }
  };
}

export default createResultsHandler();
