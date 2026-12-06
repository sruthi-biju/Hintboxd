// Allowlisted immutable quiz & version registry.
// Contains ONLY public gameplay metadata and replay dispatch — ZERO host/gift copy.

import {
  QUIZ_ID as BC_V1_ID,
  QUIZ_VERSION as BC_V1_VERSION,
  TOTAL_QUESTIONS as BC_V1_TOTAL,
  replayRun as replayBrokeClubV1,
} from './broke-club-v1.js';
import {
  QUIZ_ID as BC_V2_ID,
  QUIZ_VERSION as BC_V2_VERSION,
  TOTAL_QUESTIONS as BC_V2_TOTAL,
  replayRun as replayBrokeClubV2,
} from './broke-club-v2.js';

export const ACTIVE_QUIZ_ID = BC_V2_ID;
export const ACTIVE_QUIZ_VERSION = BC_V2_VERSION;

export const QUIZ_REGISTRY = Object.freeze({
  'broke-club/1': Object.freeze({
    key: 'broke-club/1',
    quizId: BC_V1_ID,
    quizVersion: BC_V1_VERSION,
    active: false,
    legacy: true,
    title: 'Broke Club',
    publicSubtitle: 'Can you make ₹100 crore last 100 days?',
    durationLabel: '30 questions · 5 min',
    currencySymbol: '₹',
    startingAmountLabel: '₹100 Cr',
    questionCount: BC_V1_TOTAL,
    maxAnswers: BC_V1_TOTAL,
    replay: replayBrokeClubV1,
  }),
  'broke-club/2': Object.freeze({
    key: 'broke-club/2',
    quizId: BC_V2_ID,
    quizVersion: BC_V2_VERSION,
    active: true,
    legacy: false,
    title: 'Broke Club',
    publicSubtitle: 'Can you make $10M last longer than me?',
    sharePrompt: '$10M and zero supervision. How long do you last?',
    durationLabel: '15 visual questions · 2 min',
    currencySymbol: '$',
    startingAmountLabel: '$10M',
    questionCount: BC_V2_TOTAL,
    maxAnswers: BC_V2_TOTAL,
    replay: replayBrokeClubV2,
  }),
});

export function makeQuizVersionKey(quizId, quizVersion) {
  if (typeof quizId !== 'string' || !Number.isInteger(quizVersion)) return null;
  return `${quizId}/${quizVersion}`;
}

export function getQuizEntry(quizId, quizVersion) {
  const key = makeQuizVersionKey(quizId, quizVersion);
  return key ? QUIZ_REGISTRY[key] || null : null;
}

export function isSupportedQuizVersion(quizId, quizVersion) {
  return Boolean(getQuizEntry(quizId, quizVersion));
}

export function isActiveQuizVersion(quizId, quizVersion) {
  const entry = getQuizEntry(quizId, quizVersion);
  return Boolean(entry && entry.active);
}

export function getPublicQuizConfig(quizId, quizVersion) {
  const entry = getQuizEntry(quizId, quizVersion);
  if (!entry) return null;
  return {
    quizId: entry.quizId,
    quizVersion: entry.quizVersion,
    title: entry.title,
    publicSubtitle: entry.publicSubtitle,
    durationLabel: entry.durationLabel,
    questionCount: entry.questionCount,
  };
}

export function replayByRegistry(quizId, quizVersion, answers) {
  const entry = getQuizEntry(quizId, quizVersion);
  if (!entry) {
    return {
      valid: false,
      code: 'UNSUPPORTED_QUIZ_VERSION',
      message: `Unsupported quiz version: ${quizId}@${quizVersion}`,
    };
  }
  return entry.replay(answers);
}

/**
 * Only explicitly pending legacy Broke Club v1 records may upgrade on submission
 * to Broke Club v2 (because play.html renders v2). Other quizzes never cross-upgrade.
 */
export function getAllowedSubmissionUpgrade(quizId, quizVersion) {
  if (quizId === BC_V1_ID && quizVersion === BC_V1_VERSION) {
    return { quizId: BC_V2_ID, quizVersion: BC_V2_VERSION };
  }
  return null;
}
