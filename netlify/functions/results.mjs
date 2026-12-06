import { getStore } from '@netlify/blobs';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import {
  ACTIVE_QUIZ_ID,
  ACTIVE_QUIZ_VERSION,
  CONSENT_VERSION,
  DEFAULT_EXPIRY_DAYS,
  MAX_ACTIVE_LINKS,
  POLICY_VERSION,
  buildRevokedRecord,
  buildSubmittedRecord,
  buildWithdrawnRecord,
  createChallengeRecord,
  decodeStoredRecord,
  getAllowedSubmissionUpgrade,
  isInvitationActive,
  isValidInvitationId,
  isValidToken,
  replayByVersion,
  sanitizeChallengerPreview,
  sanitizeHostMeta,
} from '../../src/lib/record-codec.js';
import {
  getPublicQuizConfig,
  isActiveQuizVersion,
} from '../../src/lib/quiz-registry.js';

const ALLOWED_ACTIONS = new Set([
  'auth_signup',
  'auth_login',
  'auth_change_password',
  'auth_logout',
  'auth_delete_account',
  'session',
  'create',
  'resolve',
  'list',
  'read',
  'update_meta',
  'save_challenger_score',
  'send',
  'feedback',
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
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD_LEN = 8;
const MAX_PASSWORD_LEN = 128;
const LOGIN_LOCKOUT_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;
const SCRYPT_PARAMS = Object.freeze({ N: 16384, r: 8, p: 1, keyLen: 64 });
// Fixed dummy salt used to equalize timing when login email does not exist
const DUMMY_SALT = '0123456789abcdef0123456789abcdef';

const DEFAULT_RATE_LIMITS = Object.freeze({
  auth_signup: { limit: 5, windowMs: 15 * 60 * 1000 },
  auth_login: { limit: 10, windowMs: 15 * 60 * 1000 },
  create: { limit: 10, windowMs: 10 * 60 * 1000 },
  send: { limit: 5, windowMs: 60 * 1000 },
  feedback: { limit: 12, windowMs: 10 * 60 * 1000 },
  read: { limit: 30, windowMs: 60 * 1000 },
  list: { limit: 30, windowMs: 60 * 1000 },
  update_meta: { limit: 30, windowMs: 60 * 1000 },
  session: { limit: 30, windowMs: 10 * 60 * 1000 },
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

function deriveScryptHex(password, salt, { N = SCRYPT_PARAMS.N, r = SCRYPT_PARAMS.r, p = SCRYPT_PARAMS.p, keyLen = SCRYPT_PARAMS.keyLen } = {}) {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLen, { N, r, p }, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await deriveScryptHex(password, salt, SCRYPT_PARAMS);
  return {
    algo: 'scrypt',
    N: SCRYPT_PARAMS.N,
    r: SCRYPT_PARAMS.r,
    p: SCRYPT_PARAMS.p,
    keyLen: SCRYPT_PARAMS.keyLen,
    salt,
    hash,
  };
}

async function verifyPassword(password, stored) {
  if (!stored || stored.algo !== 'scrypt' || typeof stored.salt !== 'string' || typeof stored.hash !== 'string') {
    await deriveScryptHex(String(password || ''), DUMMY_SALT, SCRYPT_PARAMS);
    return false;
  }
  const derived = await deriveScryptHex(password, stored.salt, {
    N: stored.N || SCRYPT_PARAMS.N,
    r: stored.r || SCRYPT_PARAMS.r,
    p: stored.p || SCRYPT_PARAMS.p,
    keyLen: stored.keyLen || SCRYPT_PARAMS.keyLen,
  });
  return safeEqualHex(derived, stored.hash);
}

function validatePasswordStrength(password) {
  if (typeof password !== 'string') {
    return { valid: false, message: 'Please enter a password.' };
  }
  if (password.length < MIN_PASSWORD_LEN) {
    return { valid: false, message: `Password must be at least ${MIN_PASSWORD_LEN} characters long.` };
  }
  if (password.length > MAX_PASSWORD_LEN) {
    return { valid: false, message: `Password must be at most ${MAX_PASSWORD_LEN} characters long.` };
  }
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return { valid: false, message: 'Password must include at least one letter and one number.' };
  }
  return { valid: true };
}

function normalizeEmail(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned || cleaned.length > 254 || !EMAIL_REGEX.test(cleaned)) return '';
  return cleaned;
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

function buildClearSessionCookie({ secure = true } = {}) {
  const parts = [
    `${SESSION_COOKIE}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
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
    return { allowed: true };
  }
}

async function loadAccountByEmailHash(db, emailHash) {
  if (!emailHash) return null;
  const item = await db.getWithMetadata(`acct:${emailHash}`, { type: 'json' });
  if (!item?.data || !item.data.accountId) return null;
  return { key: `acct:${emailHash}`, etag: item.etag, data: item.data };
}

async function loadAuthenticatedSession(db, req, nowMs) {
  const cookies = parseCookies(req.headers?.get?.('cookie'));
  const rawToken = cookies[SESSION_COOKIE];
  if (!rawToken || !/^[a-f0-9]{64}$/.test(rawToken)) return null;

  const digest = sha256Hex(rawToken);
  const item = await db.getWithMetadata(`sess:${digest}`, { type: 'json' });
  const data = item?.data;
  if (!data || !data.ownerId || !data.emailHash) return null;
  if (data.expiresAt && Date.parse(data.expiresAt) <= nowMs) return null;

  const account = await loadAccountByEmailHash(db, data.emailHash);
  if (!account) return null;
  if ((account.data.sessionVersion || 1) !== (data.sessionVersion || 1)) return null;

  return {
    digest,
    etag: item.etag,
    data,
    account,
  };
}

async function createAccountSession(db, account, now) {
  const rawToken = randomBytes(32).toString('hex');
  const digest = sha256Hex(rawToken);
  const csrfToken = randomBytes(24).toString('hex');
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SEC * 1000).toISOString();
  const sessionData = {
    sessionType: 'account',
    ownerId: account.data.accountId,
    accountId: account.data.accountId,
    emailHash: account.data.emailHash,
    email: account.data.email,
    sessionVersion: account.data.sessionVersion || 1,
    csrfToken,
    createdAt,
    expiresAt,
  };
  await db.setJSON(`sess:${digest}`, sessionData, { onlyIfNew: true });
  return { rawToken, digest, data: sessionData };
}

async function inspectAccountLinks(db, account, now) {
  const ids = Array.isArray(account?.data?.invitationIds) ? account.data.invitationIds : [];
  let activeCount = 0;
  const existingIds = [];
  const items = [];

  for (const id of ids.slice(0, LIST_BATCH_CAP)) {
    const item = await db.getWithMetadata(id, { type: 'json' });
    if (!item?.data) continue;
    if (item.data.ownerId && item.data.ownerId !== account.data.accountId) continue;
    const decoded = decodeStoredRecord(item.data, { now });
    if (!decoded.valid) continue;

    existingIds.push(id);
    if (isInvitationActive(decoded)) {
      activeCount += 1;
    }
    items.push({
      invitationId: id,
      playerToken: id,
      quizId: decoded.quizId,
      quizVersion: decoded.quizVersion,
      status: decoded.status,
      hasAnswers: decoded.status === 'submitted',
      createdAt: decoded.createdAt,
      submittedAt: decoded.submittedAt,
      expiresAt: decoded.expiresAt,
      verdict: decoded.outcome?.verdict || null,
      hostMeta: decoded.hostMeta || null,
    });
  }

  return { activeCount, existingIds, items };
}

async function appendInvitationToAccount(db, account, invitationId) {
  if (!account || !invitationId) return;
  const current = Array.isArray(account.data.invitationIds) ? account.data.invitationIds : [];
  if (current.includes(invitationId)) return;
  const updated = {
    ...account.data,
    invitationIds: [invitationId, ...current].slice(0, 60),
  };
  await db.setJSON(account.key, updated);
  account.data = updated;
}

async function removeInvitationFromAccount(db, account, invitationId) {
  if (!account || !invitationId) return;
  const current = Array.isArray(account.data.invitationIds) ? account.data.invitationIds : [];
  const next = current.filter((id) => id !== invitationId);
  const updated = { ...account.data, invitationIds: next };
  await db.setJSON(account.key, updated);
  account.data = updated;
}

export function createResultsHandler({
  getStoreFn = () => getStore({ name: 'rounds', consistency: 'strong' }),
  nowFn = () => new Date(),
  rateLimits = DEFAULT_RATE_LIMITS,
  allowedOrigins = null,
  maxActiveLinks = MAX_ACTIVE_LINKS,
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
    const {
      action,
      key,
      invitationId,
      answers,
      idempotencyKey,
      withdrawalToken,
      quizId,
      quizVersion,
    } = body;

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

    const now = nowFn();
    const nowMs = now.getTime();
    const clientIp =
      req.headers?.get?.('x-nf-client-connection-ip') ||
      req.headers?.get?.('x-forwarded-for')?.split(',')[0]?.trim() ||
      'unknown';
    const clientIpHash = sha256Hex(clientIp).slice(0, 16);

    let db;
    try {
      db = getStoreFn();
    } catch {
      return reply({ error: 'storage_unavailable', message: 'Storage is temporarily unavailable.' }, 503);
    }

    try {
      if (action === 'feedback') {
        const { rating, comment = '' } = body;
        if (!Number.isInteger(rating) || rating < 1 || rating > 5 ||
            typeof comment !== 'string' || comment.length > 500 ||
            typeof idempotencyKey !== 'string' || !/^[a-f0-9]{32}$/.test(idempotencyKey)) {
          return reply({ error: 'invalid_feedback', message: 'Choose 1–5 stars and keep comments under 500 characters.' }, 400);
        }

        const rl = await checkRateLimit(db, `feedback_ip:${clientIpHash}`, rateLimits?.feedback, nowMs);
        if (!rl.allowed) {
          return reply({ error: 'rate_limited', message: 'Too many ratings. Please try again later.' }, 429,
            { 'Retry-After': String(rl.retryAfterSec) });
        }

        // Store product feedback independently from invitations, accounts and quiz choices.
        await db.setJSON(`feedback:${sha256Hex(idempotencyKey)}`, {
          rating,
          comment: comment.trim(),
          createdAt: now.toISOString(),
        }, { onlyIfNew: true });
        return reply({ ok: true });
      }

      // --- AUTH 1: CREATE ACCOUNT WITH EMAIL & PASSWORD ---
      if (action === 'auth_signup') {
        const email = normalizeEmail(body.email);
        if (!email) {
          return reply({ error: 'invalid_email', message: 'Please enter a valid email address.' }, 400);
        }

        const pwCheck = validatePasswordStrength(body.password);
        if (!pwCheck.valid) {
          return reply({ error: 'weak_password', message: pwCheck.message }, 400);
        }

        if (body.acceptedPolicies !== true) {
          return reply(
            {
              error: 'policies_required',
              message: 'Please confirm you are 18+ and accept our Privacy Policy, Terms of Service, and Cookie Notice.',
            },
            400,
          );
        }

        const ipRl = await checkRateLimit(db, `signup_ip:${clientIpHash}`, rateLimits?.auth_signup, nowMs);
        if (!ipRl.allowed) {
          return reply(
            { error: 'rate_limited', message: 'Too many signup attempts. Please wait a few minutes.' },
            429,
            { 'Retry-After': String(ipRl.retryAfterSec) },
          );
        }

        const emailHash = sha256Hex(email);
        const passwordHash = await hashPassword(body.password);

        const newAccount = {
          schemaVersion: 2,
          accountId: `acct_${randomBytes(16).toString('hex')}`,
          email,
          emailHash,
          passwordHash,
          failedLoginCount: 0,
          lockedUntil: null,
          createdAt: now.toISOString(),
          lastLoginAt: now.toISOString(),
          policyAcceptedAt: now.toISOString(),
          policyVersion: POLICY_VERSION,
          sessionVersion: 1,
          invitationIds: [],
        };

        const write = await db.setJSON(`acct:${emailHash}`, newAccount, { onlyIfNew: true });
        if (!write || !write.modified) {
          return reply(
            {
              error: 'email_exists',
              message: 'An account with this email already exists. Switch to Sign in instead.',
            },
            409,
          );
        }

        const account = { key: `acct:${emailHash}`, data: newAccount };
        const createdSession = await createAccountSession(db, account, now);

        return reply(
          {
            ok: true,
            authenticated: true,
            user: {
              email: newAccount.email,
              accountId: newAccount.accountId,
              createdAt: newAccount.createdAt,
              policyAcceptedAt: newAccount.policyAcceptedAt,
              policyVersion: newAccount.policyVersion,
              challengerProfile: null,
            },
            csrfToken: createdSession.data.csrfToken,
            activeLinkCount: 0,
            maxActiveLinks,
          },
          200,
          { 'Set-Cookie': buildSessionCookie(createdSession.rawToken, { secure: isHttpsRequest(req) }) },
        );
      }

      // --- AUTH 2: SIGN IN WITH EMAIL & PASSWORD ---
      if (action === 'auth_login') {
        const email = normalizeEmail(body.email);
        const password = typeof body.password === 'string' ? body.password : '';
        if (!email || !password || password.length > MAX_PASSWORD_LEN) {
          return reply({ error: 'invalid_credentials', message: 'Invalid email or password.' }, 401);
        }

        const emailHash = sha256Hex(email);
        const ipRl = await checkRateLimit(db, `login_ip:${clientIpHash}`, rateLimits?.auth_login, nowMs);
        const emRl = await checkRateLimit(
          db,
          `login_em:${emailHash.slice(0, 16)}`,
          rateLimits?.auth_login,
          nowMs,
        );
        if (!ipRl.allowed || !emRl.allowed) {
          const retryAfter = Math.max(ipRl.retryAfterSec || 0, emRl.retryAfterSec || 0, 1);
          return reply(
            { error: 'rate_limited', message: 'Too many sign-in attempts. Please wait a few minutes.' },
            429,
            { 'Retry-After': String(retryAfter) },
          );
        }

        const account = await loadAccountByEmailHash(db, emailHash);
        if (!account) {
          // Equalize timing against email enumeration
          await verifyPassword(password, null);
          return reply({ error: 'invalid_credentials', message: 'Invalid email or password.' }, 401);
        }

        if (account.data.lockedUntil && Date.parse(account.data.lockedUntil) > nowMs) {
          const retryAfterSec = Math.max(1, Math.ceil((Date.parse(account.data.lockedUntil) - nowMs) / 1000));
          return reply(
            {
              error: 'account_locked',
              message: 'Too many failed sign-in attempts. Please wait 15 minutes and try again.',
            },
            429,
            { 'Retry-After': String(retryAfterSec) },
          );
        }

        const validPw = await verifyPassword(password, account.data.passwordHash);
        if (!validPw) {
          const nextFailures = (account.data.failedLoginCount || 0) + 1;
          const lockedUntil =
            nextFailures >= LOGIN_LOCKOUT_ATTEMPTS
              ? new Date(nowMs + LOGIN_LOCKOUT_MS).toISOString()
              : null;
          await db.setJSON(account.key, {
            ...account.data,
            failedLoginCount: lockedUntil ? 0 : nextFailures,
            lockedUntil,
          });
          if (lockedUntil) {
            return reply(
              {
                error: 'account_locked',
                message: 'Too many failed sign-in attempts. Account temporarily locked for 15 minutes.',
              },
              429,
              { 'Retry-After': String(Math.ceil(LOGIN_LOCKOUT_MS / 1000)) },
            );
          }
          return reply({ error: 'invalid_credentials', message: 'Invalid email or password.' }, 401);
        }

        const updatedAcct = {
          ...account.data,
          failedLoginCount: 0,
          lockedUntil: null,
          lastLoginAt: now.toISOString(),
        };
        await db.setJSON(account.key, updatedAcct);
        account.data = updatedAcct;

        const createdSession = await createAccountSession(db, account, now);
        const { activeCount } = await inspectAccountLinks(db, account, now);

        return reply(
          {
            ok: true,
            authenticated: true,
            user: {
              email: account.data.email,
              accountId: account.data.accountId,
              createdAt: account.data.createdAt,
              policyAcceptedAt: account.data.policyAcceptedAt,
              policyVersion: account.data.policyVersion,
              challengerProfile: sanitizeChallengerPreview(account.data.challengerProfile),
            },
            csrfToken: createdSession.data.csrfToken,
            activeLinkCount: activeCount,
            maxActiveLinks,
          },
          200,
          { 'Set-Cookie': buildSessionCookie(createdSession.rawToken, { secure: isHttpsRequest(req) }) },
        );
      }

      // --- 1. SESSION CHECK (NEVER creates anonymous accounts) ---
      if (action === 'session') {
        const rl = await checkRateLimit(db, `session:${clientIpHash}`, rateLimits?.session, nowMs);
        if (!rl.allowed) {
          return reply(
            { error: 'rate_limited', message: 'Too many session checks. Please wait a moment.' },
            429,
            { 'Retry-After': String(rl.retryAfterSec) },
          );
        }

        const existing = await loadAuthenticatedSession(db, req, nowMs);
        if (existing) {
          const { activeCount } = await inspectAccountLinks(db, existing.account, now);
          return reply({
            ok: true,
            authenticated: true,
            user: {
              email: existing.account.data.email,
              accountId: existing.account.data.accountId,
              createdAt: existing.account.data.createdAt,
              policyAcceptedAt: existing.account.data.policyAcceptedAt,
              policyVersion: existing.account.data.policyVersion,
              challengerProfile: sanitizeChallengerPreview(existing.account.data.challengerProfile),
            },
            csrfToken: existing.data.csrfToken,
            activeLinkCount: activeCount,
            maxActiveLinks,
          });
        }

        const hadCookie = Boolean(parseCookies(req.headers?.get?.('cookie'))[SESSION_COOKIE]);
        return reply(
          {
            ok: true,
            authenticated: false,
            user: null,
            csrfToken: null,
            activeLinkCount: 0,
            maxActiveLinks,
          },
          200,
          hadCookie ? { 'Set-Cookie': buildClearSessionCookie({ secure: isHttpsRequest(req) }) } : {},
        );
      }

      // --- 2. PUBLIC PLAYER RESOLVE (strictly allowlisted, zero host/email/account metadata) ---
      if (action === 'resolve') {
        if (!isValidToken(key)) {
          return reply({ available: false, reason: 'invalid' }, 200);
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
          challengerPreview: decoded.challengerPreview || null,
          expiresAt: decoded.expiresAt,
        });
      }

      // --- 3. PRIVACY-SAFE NO-OP START ---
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
        if (decoded.challengerPreview && body.ageEligible !== true) {
          return reply({ error: 'consent_required', message: 'Accept the 18+ challenge before sharing choices.' }, 403);
        }
        if (decoded.status === 'expired') {
          return reply({ error: 'expired', message: 'This challenge has expired.' }, 410);
        }
        if (decoded.status === 'revoked' || decoded.status === 'withdrawn') {
          return reply({ error: 'unavailable', message: 'This challenge is no longer active.' }, 409);
        }

        if (decoded.answers !== null) {
          if (
            cleanIdem &&
            decoded.submitIdempotencyKey &&
            safeEqualHex(sha256Hex(cleanIdem), sha256Hex(decoded.submitIdempotencyKey))
          ) {
            if (decoded.requestDigest && safeEqualHex(reqDigest, decoded.requestDigest)) {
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
              { error: 'idempotency_conflict', message: 'Different payload used with the same retry key.' },
              409,
            );
          }
          return reply(
            { error: 'already_submitted', message: 'This challenge has already been completed.' },
            409,
          );
        }

        let targetQuizId = decoded.quizId;
        let targetQuizVersion = decoded.quizVersion;
        let outcome = replayByVersion(targetQuizId, targetQuizVersion, answers);

        if (!outcome.valid) {
          const upgrade = getAllowedSubmissionUpgrade(decoded.quizId, decoded.quizVersion);
          if (upgrade) {
            const upgradedOutcome = replayByVersion(upgrade.quizId, upgrade.quizVersion, answers);
            if (upgradedOutcome.valid) {
              targetQuizId = upgrade.quizId;
              targetQuizVersion = upgrade.quizVersion;
              outcome = upgradedOutcome;
            }
          }
        }

        if (!outcome.valid) {
          return reply({ error: outcome.code.toLowerCase(), message: outcome.message }, 400);
        }

        if (withdrawalToken !== undefined && !isValidToken(withdrawalToken)) {
          return reply({ error: 'invalid_withdrawal', message: 'Invalid withdrawal receipt.' }, 400);
        }
        // The current client generates and keeps its receipt before sending so a lost response
        // cannot take away the player's ability to withdraw. Older clients still get a receipt.
        const newWithdrawalToken = withdrawalToken || randomBytes(32).toString('hex');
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
          const latest = await db.getWithMetadata(key, { type: 'json' });
          const latestDec = latest?.data ? decodeStoredRecord(latest.data, { now }) : null;
          if (
            latestDec?.valid &&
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

      // --- 5. PLAYER WITHDRAWAL ---
      if (action === 'withdraw') {
        if (!isValidToken(key) || !isValidToken(withdrawalToken)) {
          return reply({ error: 'invalid_withdrawal', message: 'Invalid withdrawal receipt.' }, 400);
        }
        const item = await db.getWithMetadata(key, { type: 'json' });
        if (!item?.data) {
          return reply({ error: 'not_found', message: 'Submission not found or already removed.' }, 404);
        }
        const decoded = decodeStoredRecord(item.data, { now });
        if (!decoded.valid || !['submitted', 'withdrawn'].includes(decoded.status) || !decoded.withdrawalDigest) {
          return reply({ error: 'unavailable', message: 'Submission is not available for withdrawal.' }, 409);
        }
        const providedDigest = sha256Hex(withdrawalToken);
        if (!safeEqualHex(providedDigest, decoded.withdrawalDigest)) {
          return reply({ error: 'forbidden', message: 'Invalid withdrawal receipt.' }, 403);
        }
        if (decoded.status === 'withdrawn') {
          return reply({ ok: true, withdrawn: true, withdrawnAt: decoded.withdrawnAt });
        }

        const withdrawn = buildWithdrawnRecord(item.data, { now });
        const write = await db.setJSON(key, withdrawn, { onlyIfMatch: item.etag });
        if (!write || !write.modified) {
          return reply({ error: 'conflict', message: 'Could not complete withdrawal. Retry once.' }, 409);
        }
        return reply({ ok: true, withdrawn: true, withdrawnAt: withdrawn.withdrawnAt });
      }

      // --- AUTHENTICATED HOST ACTIONS (Email+Password account session + CSRF OR Legacy #H read/revoke/delete) ---
      const hostSession = await loadAuthenticatedSession(db, req, nowMs);
      const csrfHeader = req.headers?.get?.('x-csrf-token') || '';
      const hasValidCsrf = Boolean(hostSession && safeEqualHex(csrfHeader, hostSession.data.csrfToken));
      const hasLegacyKey = isValidToken(key);

      // --- AUTH 3: CHANGE PASSWORD (rotates sessionVersion & signs out other devices) ---
      if (action === 'auth_change_password') {
        if (!hostSession) {
          return reply({ error: 'auth_required', message: 'Sign in first to change your password.' }, 401);
        }
        if (!hasValidCsrf) {
          return reply({ error: 'csrf_invalid', message: 'Invalid or missing CSRF token.' }, 403);
        }
        const currentPw = typeof body.currentPassword === 'string' ? body.currentPassword : '';
        const pwCheck = validatePasswordStrength(body.newPassword);
        if (!pwCheck.valid) {
          return reply({ error: 'weak_password', message: pwCheck.message }, 400);
        }
        const okCurrent = await verifyPassword(currentPw, hostSession.account.data.passwordHash);
        if (!okCurrent) {
          return reply({ error: 'invalid_credentials', message: 'Current password is incorrect.' }, 401);
        }

        const nextHash = await hashPassword(body.newPassword);
        const updatedAcct = {
          ...hostSession.account.data,
          passwordHash: nextHash,
          sessionVersion: (hostSession.account.data.sessionVersion || 1) + 1,
        };
        await db.setJSON(hostSession.account.key, updatedAcct);
        hostSession.account.data = updatedAcct;
        await db.delete(`sess:${hostSession.digest}`);

        const freshSession = await createAccountSession(db, hostSession.account, now);
        return reply(
          {
            ok: true,
            passwordChanged: true,
            csrfToken: freshSession.data.csrfToken,
          },
          200,
          { 'Set-Cookie': buildSessionCookie(freshSession.rawToken, { secure: isHttpsRequest(req) }) },
        );
      }

      // --- AUTH 4: LOGOUT (current device or all devices) ---
      if (action === 'auth_logout') {
        if (hostSession) {
          if (!hasValidCsrf) {
            return reply({ error: 'csrf_invalid', message: 'Invalid or missing CSRF token.' }, 403);
          }
          await db.delete(`sess:${hostSession.digest}`);
          if (body.allDevices === true) {
            const bumped = {
              ...hostSession.account.data,
              sessionVersion: (hostSession.account.data.sessionVersion || 1) + 1,
            };
            await db.setJSON(hostSession.account.key, bumped);
          }
        }
        return reply(
          { ok: true, authenticated: false },
          200,
          { 'Set-Cookie': buildClearSessionCookie({ secure: isHttpsRequest(req) }) },
        );
      }

      // --- AUTH 5: DELETE ACCOUNT & ALL ASSOCIATED LINKS ---
      if (action === 'auth_delete_account') {
        if (!hostSession) {
          return reply({ error: 'auth_required', message: 'Sign in with your email first.' }, 401);
        }
        if (!hasValidCsrf) {
          return reply({ error: 'csrf_invalid', message: 'Invalid or missing CSRF token.' }, 403);
        }
        const confirmEmail = normalizeEmail(body.confirmEmail);
        if (!confirmEmail || confirmEmail !== hostSession.account.data.email) {
          return reply(
            { error: 'confirm_email_mismatch', message: 'Type your exact account email to confirm deletion.' },
            400,
          );
        }
        const confirmPassword = typeof body.password === 'string' ? body.password : '';
        const pwOk = await verifyPassword(confirmPassword, hostSession.account.data.passwordHash);
        if (!pwOk) {
          return reply({ error: 'invalid_credentials', message: 'Incorrect password.' }, 401);
        }

        const ownedIds = Array.isArray(hostSession.account.data.invitationIds)
          ? hostSession.account.data.invitationIds
          : [];
        for (const id of ownedIds) {
          const rec = await db.getWithMetadata(id, { type: 'json' });
          if (rec?.data && (!rec.data.ownerId || rec.data.ownerId === hostSession.account.data.accountId)) {
            await db.delete(id);
          }
        }

        await db.delete(hostSession.account.key);
        await db.delete(`sess:${hostSession.digest}`);

        return reply(
          { ok: true, accountDeleted: true, deletedLinksCount: ownedIds.length },
          200,
          { 'Set-Cookie': buildClearSessionCookie({ secure: isHttpsRequest(req) }) },
        );
      }

      // --- 5B. SAVE CHALLENGER SCORE ON ACCOUNT (replayed server-side for authenticity) ---
      if (action === 'save_challenger_score') {
        if (!hostSession) {
          return reply({ error: 'auth_required', message: 'Sign in with your email first.' }, 401);
        }
        if (!hasValidCsrf) {
          return reply({ error: 'csrf_invalid', message: 'Invalid or missing CSRF token.' }, 403);
        }
        const shape = validateAnswerShape(answers);
        if (!shape.valid) {
          return reply({ error: shape.error, message: shape.message }, 400);
        }
        const targetQId = typeof quizId === 'string' ? quizId : ACTIVE_QUIZ_ID;
        const targetQVer = Number.isInteger(quizVersion) ? quizVersion : ACTIVE_QUIZ_VERSION;
        if (!isActiveQuizVersion(targetQId, targetQVer)) {
          return reply({ error: 'inactive_quiz', message: 'Selected quiz version is not active.' }, 400);
        }
        const replayed = replayByVersion(targetQId, targetQVer, answers);
        if (!replayed.valid) {
          return reply({ error: replayed.code.toLowerCase(), message: replayed.message }, 400);
        }
        const challengerProfile = sanitizeChallengerPreview({
          displayName: body.displayName || hostSession.account.data.challengerProfile?.displayName || '',
          verdict: replayed.verdict,
          cashFormatted: replayed.cashFormatted,
          aura: replayed.aura,
          quizId: targetQId,
          quizVersion: targetQVer,
        });
        const updatedAcct = {
          ...hostSession.account.data,
          challengerProfile,
        };
        const write = await db.setJSON(hostSession.account.key, updatedAcct, { onlyIfMatch: hostSession.account.etag });
        if (!write?.modified) {
          return reply({ error: 'conflict', message: 'The account changed. Try saving the score again.' }, 409);
        }
        return reply({ ok: true, challengerProfile });
      }

      // --- 6. CREATE INVITATION (REQUIRES EMAIL LOGIN + MAX 3 ACTIVE LINKS CAP) ---
      if (action === 'create') {
        if (!hostSession) {
          return reply(
            { error: 'auth_required', message: 'Sign in with your email to create a quiz link.' },
            401,
          );
        }
        if (!hasValidCsrf) {
          return reply({ error: 'csrf_invalid', message: 'Invalid or missing CSRF token.' }, 403);
        }

        const requestedQuizId = typeof quizId === 'string' ? quizId : ACTIVE_QUIZ_ID;
        const requestedQuizVersion =
          Number.isInteger(quizVersion) ? quizVersion : ACTIVE_QUIZ_VERSION;

        if (!isActiveQuizVersion(requestedQuizId, requestedQuizVersion)) {
          return reply(
            { error: 'inactive_quiz', message: 'Selected quiz version is not active for new links.' },
            400,
          );
        }

        const rl = await checkRateLimit(db, `create:${hostSession.data.ownerId}`, rateLimits?.create, nowMs);
        if (!rl.allowed) {
          return reply(
            { error: 'rate_limited', message: 'Too many links created recently. Please wait a bit.' },
            429,
            { 'Retry-After': String(rl.retryAfterSec) },
          );
        }

        const cleanIdem =
          typeof idempotencyKey === 'string' && idempotencyKey.length >= 8 && idempotencyKey.length <= 128
            ? idempotencyKey
            : null;
        if (cleanIdem) {
          const idemKey = `idem:create:${hostSession.data.ownerId}:${sha256Hex(cleanIdem).slice(0, 24)}`;
          const prev = await db.getWithMetadata(idemKey, { type: 'json' });
          if (prev?.data) {
            return reply(prev.data, 200);
          }
        }

        const { activeCount } = await inspectAccountLinks(db, hostSession.account, now);
        if (activeCount >= maxActiveLinks) {
          return reply(
            {
              error: 'link_limit_reached',
              message: `You can have at most ${maxActiveLinks} active links at a time. Revoke or delete an existing link to create a new one.`,
              activeLinkCount: activeCount,
              maxActiveLinks,
            },
            403,
          );
        }

        const playerToken = hasLegacyKey ? sha256Hex(key) : randomBytes(32).toString('hex');
        const invId = playerToken;
        const initialMeta = sanitizeHostMeta(body.hostMeta || {});

        // Build verified public challengerPreview from either fresh answers or saved account score
        const savedProfile = sanitizeChallengerPreview(hostSession.account.data.challengerProfile);
        const matchesQuiz = savedProfile?.quizId === requestedQuizId && savedProfile.quizVersion === requestedQuizVersion;
        const displayName = typeof body.challengerName === 'string' ? body.challengerName : savedProfile?.displayName;
        let challengerPreview = matchesQuiz ? sanitizeChallengerPreview({ ...savedProfile, displayName }) : null;
        if (body.challengerAnswers !== undefined) {
          const shape = validateAnswerShape(body.challengerAnswers);
          if (!shape.valid) {
            return reply({ error: shape.error, message: shape.message }, 400);
          }
          const replayed = replayByVersion(requestedQuizId, requestedQuizVersion, body.challengerAnswers);
          if (!replayed.valid) {
            return reply({ error: replayed.code.toLowerCase(), message: replayed.message }, 400);
          }
          challengerPreview = sanitizeChallengerPreview({
            displayName,
            verdict: replayed.verdict,
            cashFormatted: replayed.cashFormatted,
            aura: replayed.aura,
            quizId: requestedQuizId,
            quizVersion: requestedQuizVersion,
          });
        }
        if (challengerPreview &&
            (body.challengerAnswers !== undefined || challengerPreview.displayName !== savedProfile?.displayName)) {
          const updatedAcct = { ...hostSession.account.data, challengerProfile: challengerPreview };
          const write = await db.setJSON(hostSession.account.key, updatedAcct, { onlyIfMatch: hostSession.account.etag });
          if (!write?.modified) {
            return reply({ error: 'conflict', message: 'The account changed. Try creating the link again.' }, 409);
          }
          hostSession.account.data = updatedAcct;
        }

        const record = createChallengeRecord({
          quizId: requestedQuizId,
          quizVersion: requestedQuizVersion,
          ownerId: hostSession.data.ownerId,
          invitationId: invId,
          idempotencyKey: cleanIdem,
          hostMeta: initialMeta,
          challengerPreview,
          now,
        });

        const write = await db.setJSON(invId, record, { onlyIfNew: true });
        if (!write || !write.modified) {
          return reply({ error: 'already_exists', message: 'Challenge already exists.' }, 409);
        }

        await appendInvitationToAccount(db, hostSession.account, invId);

        const responsePayload = {
          ok: true,
          invitationId: invId,
          playerToken,
          schemaVersion: record.schemaVersion,
          quizId: record.quizId,
          quizVersion: record.quizVersion,
          createdAt: record.createdAt,
          expiresAt: record.expiresAt,
          hostMeta: record.hostMeta,
          challengerPreview: record.challengerPreview,
          activeLinkCount: activeCount + 1,
          maxActiveLinks,
          csrfToken: hostSession.data.csrfToken,
        };

        if (cleanIdem) {
          const idemKey = `idem:create:${hostSession.data.ownerId}:${sha256Hex(cleanIdem).slice(0, 24)}`;
          await db.setJSON(idemKey, responsePayload);
        }

        return reply(responsePayload, 200);
      }

      // --- 7. CLAIM LEGACY #H INVITATION INTO EMAIL ACCOUNT ---
      if (action === 'claim') {
        if (!hostSession || !hasValidCsrf) {
          return reply({ error: 'unauthorized', message: 'Sign in with your email and include CSRF token to claim.' }, 403);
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

        const decodedTarget = decodeStoredRecord(item.data, { now });
        const { activeCount } = await inspectAccountLinks(db, hostSession.account, now);
        const alreadyOwned = (hostSession.account.data.invitationIds || []).includes(targetId);
        if (!alreadyOwned && isInvitationActive(decodedTarget) && activeCount >= maxActiveLinks) {
          return reply(
            {
              error: 'link_limit_reached',
              message: `You already have ${maxActiveLinks} active links. Revoke or delete one before claiming another.`,
              activeLinkCount: activeCount,
              maxActiveLinks,
            },
            403,
          );
        }

        const claimed = {
          ...item.data,
          ownerId: hostSession.data.ownerId,
          invitationId: targetId,
        };
        await db.setJSON(targetId, claimed, { onlyIfMatch: item.etag });
        await appendInvitationToAccount(db, hostSession.account, targetId);
        return reply({
          ok: true,
          claimed: true,
          invitationId: targetId,
          activeLinkCount: alreadyOwned ? activeCount : activeCount + (isInvitationActive(decodedTarget) ? 1 : 0),
          maxActiveLinks,
        });
      }

      // --- 8. LIST ACCOUNT INVITATIONS (cross-device sync, capped batch, owner-checked) ---
      if (action === 'list') {
        if (!hostSession) {
          return reply({ ok: true, authenticated: false, items: [], activeLinkCount: 0, maxActiveLinks });
        }
        const rl = await checkRateLimit(db, `list:${hostSession.data.ownerId}`, rateLimits?.list, nowMs);
        if (!rl.allowed) {
          return reply(
            { error: 'rate_limited', message: 'Too many refresh requests. Try again shortly.' },
            429,
            { 'Retry-After': String(rl.retryAfterSec) },
          );
        }

        const { activeCount, items } = await inspectAccountLinks(db, hostSession.account, now);
        return reply({
          ok: true,
          authenticated: true,
          items,
          activeLinkCount: activeCount,
          maxActiveLinks,
        });
      }

      // --- Resolve target record ID & verify ownership for read / update_meta / revoke / delete ---
      let targetId = null;
      let authorizedByLegacyKey = false;

      if (hasLegacyKey) {
        targetId = sha256Hex(key);
        authorizedByLegacyKey = true;
      } else if (isValidInvitationId(invitationId) && hostSession) {
        targetId = invitationId;
      } else if (!hostSession) {
        return reply({ error: 'auth_required', message: 'Sign in with your email to access this report.' }, 401);
      } else {
        return reply({ error: 'invalid_key', message: 'Malformed challenge key or invitation ID.' }, 400);
      }

      if (
        (action === 'revoke' || action === 'delete' || action === 'update_meta') &&
        !authorizedByLegacyKey &&
        !hasValidCsrf
      ) {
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

      if (action === 'update_meta') {
        if (!hostSession && !authorizedByLegacyKey) {
          return reply({ error: 'auth_required', message: 'Sign in to update link details.' }, 401);
        }
        const rlBucket = hostSession ? `meta:${hostSession.data.ownerId}` : `meta:${clientIpHash}`;
        const rl = await checkRateLimit(db, rlBucket, rateLimits?.update_meta, nowMs);
        if (!rl.allowed) {
          return reply(
            { error: 'rate_limited', message: 'Too many updates. Please wait a moment.' },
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

      if (!authorizedByLegacyKey) {
        if (!hostSession || !rawData.ownerId || rawData.ownerId !== hostSession.data.ownerId) {
          return reply({ error: 'not_found', message: 'Challenge not found or deleted.' }, 404);
        }
      }

      // --- 9. HOST READ ---
      if (action === 'read') {
        const decoded = decodeStoredRecord(rawData, { now });
        if (!decoded.valid) {
          return reply({ error: decoded.code.toLowerCase(), message: decoded.message }, 500);
        }
        return reply({
          invitationId: targetId,
          playerToken: targetId,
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
          hostMeta: decoded.hostMeta || null,
          challengerPreview: decoded.challengerPreview || null,
          legacyWarning: decoded.legacyWarning || null,
        });
      }

      // --- 10. HOST UPDATE CROSS-DEVICE METADATA ---
      if (action === 'update_meta') {
        const mergedMeta = sanitizeHostMeta(body.hostMeta || {}, rawData.hostMeta || {});
        const updatedRecord = { ...rawData, hostMeta: mergedMeta };
        const write = await db.setJSON(targetId, updatedRecord, { onlyIfMatch: item.etag });
        if (!write?.modified) {
          return reply({ error: 'conflict', message: 'This report changed. Refresh and try again.' }, 409);
        }
        return reply({
          ok: true,
          invitationId: targetId,
          hostMeta: mergedMeta,
        });
      }

      // --- 11. HOST REVOKE ---
      if (action === 'revoke') {
        const revoked = buildRevokedRecord(rawData, { now });
        await db.setJSON(targetId, revoked);
        let activeLinkCount = null;
        if (hostSession) {
          const stats = await inspectAccountLinks(db, hostSession.account, now);
          activeLinkCount = stats.activeCount;
        }
        return reply({
          ok: true,
          revoked: true,
          invitationId: targetId,
          revokedAt: revoked.revokedAt,
          activeLinkCount,
          maxActiveLinks,
        });
      }

      // --- 12. HOST DELETE ---
      if (action === 'delete') {
        await db.delete(targetId);
        let activeLinkCount = null;
        if (hostSession) {
          await removeInvitationFromAccount(db, hostSession.account, targetId);
          const stats = await inspectAccountLinks(db, hostSession.account, now);
          activeLinkCount = stats.activeCount;
        }
        return reply({
          ok: true,
          deleted: true,
          invitationId: targetId,
          activeLinkCount,
          maxActiveLinks,
        });
      }

      return reply({ error: 'invalid_action', message: 'Unsupported action.' }, 400);
    } catch {
      return reply({ error: 'storage_error', message: 'Server error while processing request.' }, 500);
    }
  };
}

export default createResultsHandler();
