// Versioned record schema (v3 storage) with 30-day expiry, revocation, withdrawal,
// idempotent submission tracking, and non-mutating legacy v1/v2 decoding.

import {
  ACTIVE_QUIZ_ID,
  ACTIVE_QUIZ_VERSION,
  getAllowedSubmissionUpgrade,
  isSupportedQuizVersion,
  replayByRegistry,
} from './quiz-registry.js';

export { ACTIVE_QUIZ_ID, ACTIVE_QUIZ_VERSION };

export const RECORD_SCHEMA_VERSION = 3;
export const DEFAULT_EXPIRY_DAYS = 30;
export const CONSENT_VERSION = 'v1.1';
export const TOKEN_REGEX = /^[a-f0-9]{64}$/;
export const INVITATION_ID_REGEX = /^[a-f0-9]{32,64}$/;

export function isValidToken(value) {
  return typeof value === 'string' && TOKEN_REGEX.test(value);
}

export function isValidInvitationId(value) {
  return typeof value === 'string' && INVITATION_ID_REGEX.test(value);
}

export function replayByVersion(quizId, quizVersion, answers) {
  return replayByRegistry(quizId, quizVersion, answers);
}

export function computeExpiryIso(now = new Date(), days = DEFAULT_EXPIRY_DAYS) {
  const baseMs = now instanceof Date ? now.getTime() : Date.parse(now);
  return new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();
}

export function isRecordExpired(decoded, now = new Date()) {
  if (!decoded || !decoded.expiresAt) return false;
  const expMs = Date.parse(decoded.expiresAt);
  if (Number.isNaN(expMs)) return false;
  const nowMs = now instanceof Date ? now.getTime() : Date.parse(now);
  return nowMs >= expMs;
}

export function createChallengeRecord({
  quizId = ACTIVE_QUIZ_ID,
  quizVersion = ACTIVE_QUIZ_VERSION,
  ownerId = null,
  invitationId = null,
  idempotencyKey = null,
  now = new Date(),
  expiryDays = DEFAULT_EXPIRY_DAYS,
} = {}) {
  const createdAt = now instanceof Date ? now.toISOString() : String(now);
  const expiresAt = computeExpiryIso(createdAt, expiryDays);
  return {
    schemaVersion: RECORD_SCHEMA_VERSION,
    quizId,
    quizVersion,
    ownerId,
    invitationId,
    idempotencyKey,
    createdAt,
    expiresAt,
    status: 'waiting',
    startedAt: null,
    revokedAt: null,
    withdrawnAt: null,
    answers: null,
    submittedAt: null,
    consentVersion: null,
    submitIdempotencyKey: null,
    requestDigest: null,
    withdrawalDigest: null,
  };
}

export function buildStartedRecord(existingRecord, { now = new Date() } = {}) {
  const startedAt = now instanceof Date ? now.toISOString() : String(now);
  const decoded = decodeStoredRecord(existingRecord, { now });
  return {
    ...existingRecord,
    schemaVersion: decoded.schemaVersion >= 2 ? decoded.schemaVersion : RECORD_SCHEMA_VERSION,
    quizId: decoded.quizId,
    quizVersion: decoded.quizVersion,
    createdAt: decoded.createdAt,
    expiresAt: decoded.expiresAt,
    startedAt: decoded.startedAt || startedAt,
  };
}

export function buildSubmittedRecord(
  existingRecord,
  answers,
  {
    now = new Date(),
    submitIdempotencyKey = null,
    requestDigest = null,
    withdrawalDigest = null,
    consentVersion = CONSENT_VERSION,
    quizIdOverride = null,
    quizVersionOverride = null,
  } = {},
) {
  const submittedAt = now instanceof Date ? now.toISOString() : String(now);
  const decoded = decodeStoredRecord(existingRecord, { now });
  return {
    schemaVersion: RECORD_SCHEMA_VERSION,
    quizId: quizIdOverride || decoded.quizId,
    quizVersion: quizVersionOverride || decoded.quizVersion,
    ownerId: decoded.ownerId,
    invitationId: decoded.invitationId,
    idempotencyKey: existingRecord?.idempotencyKey || null,
    createdAt: decoded.createdAt,
    expiresAt: decoded.expiresAt || computeExpiryIso(decoded.createdAt || submittedAt),
    status: 'submitted',
    startedAt: decoded.startedAt || null,
    revokedAt: null,
    withdrawnAt: null,
    answers: [...answers],
    submittedAt,
    consentVersion,
    submitIdempotencyKey,
    requestDigest,
    withdrawalDigest,
  };
}

export function buildRevokedRecord(existingRecord, { now = new Date() } = {}) {
  const revokedAt = now instanceof Date ? now.toISOString() : String(now);
  const decoded = decodeStoredRecord(existingRecord, { now });
  return {
    schemaVersion: RECORD_SCHEMA_VERSION,
    quizId: decoded.quizId,
    quizVersion: decoded.quizVersion,
    ownerId: decoded.ownerId,
    invitationId: decoded.invitationId,
    idempotencyKey: existingRecord?.idempotencyKey || null,
    createdAt: decoded.createdAt,
    expiresAt: decoded.expiresAt,
    status: 'revoked',
    startedAt: null,
    revokedAt,
    withdrawnAt: decoded.withdrawnAt,
    answers: null,
    submittedAt: null,
    consentVersion: null,
    submitIdempotencyKey: null,
    requestDigest: null,
    withdrawalDigest: null,
  };
}

export function buildWithdrawnRecord(existingRecord, { now = new Date() } = {}) {
  const withdrawnAt = now instanceof Date ? now.toISOString() : String(now);
  const decoded = decodeStoredRecord(existingRecord, { now });
  return {
    schemaVersion: RECORD_SCHEMA_VERSION,
    quizId: decoded.quizId,
    quizVersion: decoded.quizVersion,
    ownerId: decoded.ownerId,
    invitationId: decoded.invitationId,
    idempotencyKey: existingRecord?.idempotencyKey || null,
    createdAt: decoded.createdAt,
    expiresAt: decoded.expiresAt,
    status: 'withdrawn',
    startedAt: null,
    revokedAt: decoded.revokedAt,
    withdrawnAt,
    answers: null,
    submittedAt: null,
    consentVersion: null,
    submitIdempotencyKey: null,
    requestDigest: null,
    withdrawalDigest: null,
  };
}

export { getAllowedSubmissionUpgrade };

/**
 * Decodes legacy v1 (`{ answers }`), v2, or v3 records WITHOUT mutating input.
 */
export function decodeStoredRecord(raw, { now = new Date() } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, code: 'CORRUPT_RECORD', message: 'Stored record is malformed.' };
  }

  const isLegacy = raw.schemaVersion === undefined && raw.quizId === undefined;
  const schemaVersion = isLegacy ? 1 : raw.schemaVersion;
  const quizId = isLegacy ? 'broke-club' : raw.quizId;
  const quizVersion = isLegacy ? 1 : raw.quizVersion;
  const ownerId = typeof raw.ownerId === 'string' ? raw.ownerId : null;
  const invitationId = typeof raw.invitationId === 'string' ? raw.invitationId : null;
  const createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : null;
  const expiresAt = typeof raw.expiresAt === 'string' ? raw.expiresAt : null;
  const startedAt = typeof raw.startedAt === 'string' ? raw.startedAt : null;
  const revokedAt = typeof raw.revokedAt === 'string' ? raw.revokedAt : null;
  const withdrawnAt = typeof raw.withdrawnAt === 'string' ? raw.withdrawnAt : null;
  const submittedAt = typeof raw.submittedAt === 'string' ? raw.submittedAt : null;
  const consentVersion = typeof raw.consentVersion === 'string' ? raw.consentVersion : null;
  const submitIdempotencyKey =
    typeof raw.submitIdempotencyKey === 'string' ? raw.submitIdempotencyKey : null;
  const requestDigest = typeof raw.requestDigest === 'string' ? raw.requestDigest : null;
  const withdrawalDigest = typeof raw.withdrawalDigest === 'string' ? raw.withdrawalDigest : null;

  const rawAnswers =
    raw.answers !== undefined
      ? raw.answers
      : raw.submission && typeof raw.submission === 'object'
        ? raw.submission.answers
        : null;

  if (!isSupportedQuizVersion(quizId, quizVersion)) {
    return {
      valid: false,
      code: 'UNSUPPORTED_QUIZ_VERSION',
      message: `Unsupported quiz version: ${quizId}@${quizVersion}`,
    };
  }

  const base = {
    valid: true,
    isLegacy,
    schemaVersion,
    quizId,
    quizVersion,
    ownerId,
    invitationId,
    createdAt,
    expiresAt,
    startedAt,
    revokedAt,
    withdrawnAt,
    submittedAt,
    consentVersion,
    submitIdempotencyKey,
    requestDigest,
    withdrawalDigest,
  };

  if (raw.status === 'revoked' || revokedAt) {
    return { ...base, status: 'revoked', answers: null, outcome: null, expired: false };
  }

  if (raw.status === 'withdrawn' || withdrawnAt) {
    return { ...base, status: 'withdrawn', answers: null, outcome: null, expired: false };
  }

  const expired = isRecordExpired(base, now);
  if (expired) {
    return { ...base, status: 'expired', answers: null, outcome: null, expired: true };
  }

  if (rawAnswers === null || rawAnswers === undefined) {
    return {
      ...base,
      status: 'waiting',
      answers: null,
      outcome: null,
      expired: false,
    };
  }

  const outcome = replayByRegistry(quizId, quizVersion, rawAnswers);
  if (!outcome.valid) {
    if (
      isLegacy &&
      Array.isArray(rawAnswers) &&
      rawAnswers.length >= 1 &&
      rawAnswers.length <= 30 &&
      rawAnswers.every((n) => Number.isInteger(n) && n >= 0 && n <= 3)
    ) {
      return {
        ...base,
        schemaVersion: 1,
        status: 'submitted',
        answers: [...rawAnswers],
        outcome: null,
        expired: false,
        legacyWarning: outcome.message,
      };
    }
    return {
      valid: false,
      code: outcome.code,
      message: outcome.message,
    };
  }

  return {
    ...base,
    status: 'submitted',
    answers: [...rawAnswers],
    outcome,
    expired: false,
  };
}
