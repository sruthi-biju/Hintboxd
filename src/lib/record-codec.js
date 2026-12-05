// Versioned record schema (v2 storage) supporting Broke Club v2 (15Q USD), live progress states, and legacy v1 decoding without mutation.

import {
  QUIZ_ID as V1_QUIZ_ID,
  QUIZ_VERSION as V1_VERSION,
  replayRun as replayRunV1,
} from './broke-club-v1.js';
import {
  QUIZ_ID as V2_QUIZ_ID,
  QUIZ_VERSION as V2_VERSION,
  replayRun as replayRunV2,
} from './broke-club-v2.js';

export const RECORD_SCHEMA_VERSION = 2;
export const ACTIVE_QUIZ_ID = V2_QUIZ_ID;
export const ACTIVE_QUIZ_VERSION = V2_VERSION;
export const TOKEN_REGEX = /^[a-f0-9]{64}$/;

export function isValidToken(value) {
  return typeof value === 'string' && TOKEN_REGEX.test(value);
}

export function replayByVersion(quizId, quizVersion, answers) {
  if (quizId === V2_QUIZ_ID && quizVersion === V2_VERSION) {
    return replayRunV2(answers);
  }
  if (quizId === V1_QUIZ_ID && quizVersion === V1_VERSION) {
    return replayRunV1(answers);
  }
  return {
    valid: false,
    code: 'UNSUPPORTED_QUIZ_VERSION',
    message: `Unsupported quiz version: ${quizId}@${quizVersion}`,
  };
}

export function createChallengeRecord({
  quizId = ACTIVE_QUIZ_ID,
  quizVersion = ACTIVE_QUIZ_VERSION,
  now = new Date(),
} = {}) {
  const createdAt = now instanceof Date ? now.toISOString() : String(now);
  return {
    schemaVersion: RECORD_SCHEMA_VERSION,
    quizId,
    quizVersion,
    createdAt,
    startedAt: null,
    answers: null,
    submittedAt: null,
  };
}

export function buildStartedRecord(existingRecord, { now = new Date() } = {}) {
  const startedAt = now instanceof Date ? now.toISOString() : String(now);
  const decoded = decodeStoredRecord(existingRecord);
  return {
    schemaVersion: RECORD_SCHEMA_VERSION,
    quizId: decoded.quizId,
    quizVersion: decoded.quizVersion,
    createdAt: decoded.createdAt,
    startedAt: decoded.startedAt || startedAt,
    answers: decoded.answers ? [...decoded.answers] : null,
    submittedAt: decoded.submittedAt,
  };
}

export function buildSubmittedRecord(existingRecord, answers, { now = new Date() } = {}) {
  const submittedAt = now instanceof Date ? now.toISOString() : String(now);
  const decoded = decodeStoredRecord(existingRecord);
  return {
    schemaVersion: RECORD_SCHEMA_VERSION,
    quizId: decoded.quizId,
    quizVersion: decoded.quizVersion,
    createdAt: decoded.createdAt,
    startedAt: decoded.startedAt || submittedAt,
    answers: [...answers],
    submittedAt,
  };
}

/**
 * Decodes either a legacy v1 record (`{ answers: null | number[] }`) or a v2 record
 * (pointing to broke-club v1 or v2) WITHOUT mutating the input object.
 */
export function decodeStoredRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, code: 'CORRUPT_RECORD', message: 'Stored record is malformed.' };
  }

  const isLegacy = raw.schemaVersion === undefined && raw.quizId === undefined;
  const schemaVersion = isLegacy ? 1 : raw.schemaVersion;
  const quizId = isLegacy ? V1_QUIZ_ID : raw.quizId;
  const quizVersion = isLegacy ? V1_VERSION : raw.quizVersion;
  const createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : null;
  const startedAt = typeof raw.startedAt === 'string' ? raw.startedAt : null;
  const submittedAt = typeof raw.submittedAt === 'string' ? raw.submittedAt : null;

  const rawAnswers =
    raw.answers !== undefined
      ? raw.answers
      : raw.submission && typeof raw.submission === 'object'
        ? raw.submission.answers
        : null;

  if (
    quizId !== V1_QUIZ_ID ||
    (quizVersion !== V1_VERSION && quizVersion !== V2_VERSION)
  ) {
    return {
      valid: false,
      code: 'UNSUPPORTED_QUIZ_VERSION',
      message: `Unsupported quiz version: ${quizId}@${quizVersion}`,
    };
  }

  if (rawAnswers === null || rawAnswers === undefined) {
    return {
      valid: true,
      isLegacy,
      schemaVersion,
      quizId,
      quizVersion,
      createdAt,
      startedAt,
      submittedAt: null,
      status: startedAt ? 'in_progress' : 'pending',
      answers: null,
      outcome: null,
    };
  }

  const outcome = replayByVersion(quizId, quizVersion, rawAnswers);
  if (!outcome.valid) {
    if (
      isLegacy &&
      Array.isArray(rawAnswers) &&
      rawAnswers.length >= 1 &&
      rawAnswers.length <= 30 &&
      rawAnswers.every((n) => Number.isInteger(n) && n >= 0 && n <= 3)
    ) {
      return {
        valid: true,
        isLegacy: true,
        schemaVersion: 1,
        quizId,
        quizVersion,
        createdAt,
        startedAt,
        submittedAt,
        status: 'submitted',
        answers: [...rawAnswers],
        outcome: null,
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
    valid: true,
    isLegacy,
    schemaVersion,
    quizId,
    quizVersion,
    createdAt,
    startedAt,
    submittedAt,
    status: 'submitted',
    answers: [...rawAnswers],
    outcome,
  };
}
