import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';
import { QUIZ_ID, QUIZ_VERSION, replayRun } from '../../public/lib/broke-club-v1.js';
import {
  buildSubmittedRecord,
  createChallengeRecord,
  decodeStoredRecord,
  isValidToken,
} from '../../public/lib/record-codec.js';

const ALLOWED_ACTIONS = new Set(['create', 'read', 'send', 'delete']);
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

    // Validate answers and replay gameplay BEFORE querying storage.
    if (action === 'send') {
      const replayed = replayRun(answers);
      if (!replayed.valid) {
        return reply(
          {
            error: replayed.code.toLowerCase(),
            message: replayed.message,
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

    const id = action === 'send' ? key : sha256Hex(key);

    try {
      if (action === 'create') {
        const record = createChallengeRecord({
          quizId: QUIZ_ID,
          quizVersion: QUIZ_VERSION,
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

      // action === 'send'
      const decoded = decodeStoredRecord(rawData);
      if (!decoded.valid) {
        return reply({ error: 'corrupt_record', message: 'Stored challenge is unreadable.' }, 500);
      }
      if (decoded.answers !== null) {
        return reply(
          { error: 'already_submitted', message: 'A response has already been submitted for this challenge.' },
          409,
        );
      }

      const updated = buildSubmittedRecord(rawData, answers, { now: nowFn() });
      const write = await db.setJSON(id, updated, { onlyIfMatch: item.etag });
      if (!write || !write.modified) {
        return reply(
          { error: 'already_submitted', message: 'A response was already recorded for this challenge.' },
          409,
        );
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
