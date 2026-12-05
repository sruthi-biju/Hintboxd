import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';
import {
  ACTIVE_QUIZ_ID,
  ACTIVE_QUIZ_VERSION,
  buildStartedRecord,
  buildSubmittedRecord,
  createChallengeRecord,
  decodeStoredRecord,
  isValidToken,
  replayByVersion,
} from '../../src/lib/record-codec.js';

const ALLOWED_ACTIONS = new Set(['create', 'read', 'start', 'send', 'delete']);
const MAX_BODY_BYTES = 16 * 1024;

function reply(payload, status = 200) {
  return Response.json(payload, {
    status,
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}

function sha256Hex(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function validateAnswerShape(answers) {
  if (!Array.isArray(answers) || answers.length === 0 || answers.length > 30) {
    return { valid: false, error: 'invalid_answers', message: 'Answers must be a non-empty array.' };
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

export function createResultsHandler({
  getStoreFn = () => getStore({ name: 'rounds', consistency: 'strong' }),
  nowFn = () => new Date(),
} = {}) {
  return async function handleResults(req) {
    if (req.method !== 'POST') {
      return reply({ error: 'method_not_allowed', message: 'Only POST requests are supported.' }, 405);
    }

    const contentLength = Number(req.headers?.get?.('content-length') || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return reply({ error: 'payload_too_large', message: 'Request payload is too large.' }, 413);
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return reply({ error: 'invalid_json', message: 'Request body must be valid JSON.' }, 400);
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return reply({ error: 'invalid_body', message: 'Request body must be a JSON object.' }, 400);
    }

    const { key, action, answers } = body;

    if (typeof action !== 'string' || !ALLOWED_ACTIONS.has(action)) {
      return reply({ error: 'invalid_action', message: 'Unsupported action.' }, 400);
    }

    if (!isValidToken(key)) {
      return reply({ error: 'invalid_key', message: 'Malformed challenge key.' }, 400);
    }

    if (action === 'send') {
      const shape = validateAnswerShape(answers);
      if (!shape.valid) {
        return reply({ error: shape.error, message: shape.message }, 400);
      }
      const v2Check = replayByVersion(ACTIVE_QUIZ_ID, 2, answers);
      const v1Check = replayByVersion(ACTIVE_QUIZ_ID, 1, answers);
      if (!v2Check.valid && !v1Check.valid) {
        return reply(
          {
            error: v2Check.code.toLowerCase(),
            message: v2Check.message,
          },
          400,
        );
      }
    }

    let db;
    try {
      db = getStoreFn();
    } catch {
      return reply({ error: 'storage_unavailable', message: 'Storage is temporarily unavailable.' }, 503);
    }

    const isPlayerAction = action === 'send' || action === 'start';
    const id = isPlayerAction ? key : sha256Hex(key);

    try {
      if (action === 'create') {
        const record = createChallengeRecord({
          quizId: ACTIVE_QUIZ_ID,
          quizVersion: ACTIVE_QUIZ_VERSION,
          now: nowFn(),
        });
        const write = await db.setJSON(id, record, { onlyIfNew: true });
        if (!write || !write.modified) {
          return reply({ error: 'already_exists', message: 'Challenge already exists.' }, 409);
        }
        return reply({
          ok: true,
          schemaVersion: record.schemaVersion,
          quizId: record.quizId,
          quizVersion: record.quizVersion,
          createdAt: record.createdAt,
        });
      }

      const item = await db.getWithMetadata(id, { type: 'json' });
      const rawData = item?.data;
      if (!rawData) {
        return reply({ error: 'not_found', message: 'Challenge not found or deleted.' }, 404);
      }

      if (action === 'read') {
        const decoded = decodeStoredRecord(rawData);
        if (!decoded.valid) {
          return reply({ error: decoded.code.toLowerCase(), message: decoded.message }, 500);
        }
        return reply({
          schemaVersion: decoded.schemaVersion,
          isLegacy: decoded.isLegacy,
          quizId: decoded.quizId,
          quizVersion: decoded.quizVersion,
          createdAt: decoded.createdAt,
          startedAt: decoded.startedAt,
          submittedAt: decoded.submittedAt,
          status: decoded.status,
          answers: decoded.answers,
          outcome: decoded.outcome,
          legacyWarning: decoded.legacyWarning || null,
        });
      }

      if (action === 'delete') {
        await db.delete(id);
        return reply({ ok: true, deleted: true });
      }

      const decoded = decodeStoredRecord(rawData);
      if (!decoded.valid) {
        return reply({ error: 'corrupt_record', message: 'Stored challenge is unreadable.' }, 500);
      }

      // action === 'start': mark quiz as actively in progress without overwriting answers
      if (action === 'start') {
        if (decoded.answers !== null || decoded.startedAt !== null) {
          return reply({ ok: true, status: decoded.status });
        }
        const started = buildStartedRecord(rawData, { now: nowFn() });
        await db.setJSON(id, started, { onlyIfMatch: item.etag });
        return reply({ ok: true, status: 'in_progress', startedAt: started.startedAt });
      }

      // action === 'send': validate answers against this record's version,
      // and allow pending legacy v1 records to accept valid v2 submissions seamlessly.
      if (decoded.answers !== null) {
        return reply(
          { error: 'already_submitted', message: 'A response has already been submitted for this challenge.' },
          409,
        );
      }

      let targetVersion = decoded.quizVersion;
      let replayed = replayByVersion(decoded.quizId, targetVersion, answers);
      if (!replayed.valid && targetVersion !== ACTIVE_QUIZ_VERSION) {
        const activeCheck = replayByVersion(ACTIVE_QUIZ_ID, ACTIVE_QUIZ_VERSION, answers);
        if (activeCheck.valid) {
          targetVersion = ACTIVE_QUIZ_VERSION;
          replayed = activeCheck;
        }
      }
      if (!replayed.valid) {
        return reply(
          { error: replayed.code.toLowerCase(), message: replayed.message },
          400,
        );
      }

      const baseRecord =
        targetVersion !== decoded.quizVersion
          ? { ...rawData, quizId: ACTIVE_QUIZ_ID, quizVersion: targetVersion }
          : rawData;
      let updated = buildSubmittedRecord(baseRecord, answers, { now: nowFn() });
      let write = await db.setJSON(id, updated, { onlyIfMatch: item.etag });

      // Handle transient CAS mismatch (e.g., concurrent `start` ping updating etag while `send` arrived)
      if (!write || !write.modified) {
        const latestItem = await db.getWithMetadata(id, { type: 'json' });
        const latestDecoded = latestItem?.data ? decodeStoredRecord(latestItem.data) : null;
        if (!latestDecoded || !latestDecoded.valid || latestDecoded.answers !== null) {
          return reply(
            { error: 'already_submitted', message: 'A response was already recorded for this challenge.' },
            409,
          );
        }
        const retryBase =
          targetVersion !== latestDecoded.quizVersion
            ? { ...latestItem.data, quizId: ACTIVE_QUIZ_ID, quizVersion: targetVersion }
            : latestItem.data;
        updated = buildSubmittedRecord(retryBase, answers, { now: nowFn() });
        write = await db.setJSON(id, updated, { onlyIfMatch: latestItem.etag });
        if (!write || !write.modified) {
          return reply(
            { error: 'already_submitted', message: 'A response was already recorded for this challenge.' },
            409,
          );
        }
      }

      return reply({
        ok: true,
        submitted: true,
        quizId: updated.quizId,
        quizVersion: updated.quizVersion,
        submittedAt: updated.submittedAt,
      });
    } catch {
      return reply({ error: 'storage_error', message: 'Server error while processing request.' }, 500);
    }
  };
}

export default createResultsHandler();
