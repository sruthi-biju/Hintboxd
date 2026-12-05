// Versioned record schema (v2) and non-mutating legacy v1 decoder.

import { QUIZ_ID, QUIZ_VERSION, replayRun } from './broke-club-v1.js';

export const RECORD_SCHEMA_VERSION = 2;
export const TOKEN_REGEX = /^[a-f0-9]{64}$/;

export function isValidToken(value) {
  return typeof value === 'string' && TOKEN_REGEX.test(value);
}

export function createChallengeRecord({
  quizId = QUIZ_ID,
  quizVersion = QUIZ_VERSION,
  now = new Date(),
} = {}) {
  const createdAt = now instanceof Date ? now.toISOString() : String(now);
  return {
    schemaVersion: RECORD_SCHEMA_VERSION,
    quizId,
    quizVersion,
    createdAt,
    answers: null,
    submittedAt: null,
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
    answers: [...answers],
    submittedAt,
  };
}

/**
 * Decodes either a legacy record (`{ answers: null | number[] }`) or a v2 record
 * WITHOUT mutating the input object.
 */
export function decodeStoredRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, code: 'CORRUPT_RECORD', message: 'Stored record is malformed.' };
  }

  const isLegacy = raw.schemaVersion === undefined && raw.quizId === undefined;
  const schemaVersion = isLegacy ? 1 : raw.schemaVersion;
  const quizId = isLegacy ? QUIZ_ID : raw.quizId;
  const quizVersion = isLegacy ? QUIZ_VERSION : raw.quizVersion;
  const createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : null;
  const submittedAt = typeof raw.submittedAt === 'string' ? raw.submittedAt : null;

  // Support both top-level `answers` (legacy & v2) and future `submission.answers`
  const rawAnswers =
    raw.answers !== undefined
      ? raw.answers
      : raw.submission && typeof raw.submission === 'object'
        ? raw.submission.answers
        : null;

  if (quizId !== QUIZ_ID || quizVersion !== QUIZ_VERSION) {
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
      submittedAt: null,
      status: 'pending',
      answers: null,
      outcome: null,
    };
  }

  const outcome = replayRun(rawAnswers);
  if (!outcome.valid) {
    // Legacy records before server-side replay validation may have unusual lengths;
    // still surface them cleanly if every choice index is valid 0-3 and within 1..30.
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
    submittedAt,
    status: 'submitted',
    answers: [...rawAnswers],
    outcome,
  };
}
