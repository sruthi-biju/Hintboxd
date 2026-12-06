import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createResultsHandler } from '../netlify/functions/results.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};

function createTestServer() {
  const entries = new Map();
  let seq = 0;
  const store = {
    async getWithMetadata(key, opts = {}) {
      const item = entries.get(key);
      if (!item) return null;
      return {
        data: opts.type === 'json' ? structuredClone(item.data) : JSON.stringify(item.data),
        etag: item.etag,
        metadata: {},
      };
    },
    async setJSON(key, data, opts = {}) {
      const existing = entries.get(key);
      if (opts.onlyIfNew && existing) return { modified: false };
      if (opts.onlyIfMatch !== undefined && (!existing || existing.etag !== opts.onlyIfMatch)) {
        return { modified: false };
      }
      seq += 1;
      const etag = `e-${seq}`;
      entries.set(key, { data: structuredClone(data), etag });
      return { modified: true, etag };
    },
    async delete(key) {
      entries.delete(key);
    },
  };

  const handler = createResultsHandler({ getStoreFn: () => store });
  const distDir = path.resolve('dist');

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');

    if (url.pathname === '/.netlify/functions/results') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const rawBody = Buffer.concat(chunks);
      const webReq = new Request(url.toString(), {
        method: req.method,
        headers: req.headers,
        body: req.method === 'GET' || req.method === 'HEAD' ? undefined : rawBody,
      });
      const webRes = await handler(webReq);
      res.writeHead(webRes.status, Object.fromEntries(webRes.headers.entries()));
      res.end(Buffer.from(await webRes.arrayBuffer()));
      return;
    }

    let relPath = url.pathname === '/' ? '/index.html' : url.pathname;
    if (relPath.endsWith('/')) relPath += 'index.html';
    const filePath = path.join(distDir, relPath);
    if (!filePath.startsWith(distDir) || !fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });

  return server;
}

test('HTTP integration: built dist/ routes, optimized assets, email OTP login, cross-device sync, and end-to-end API flow', async () => {
  assert.equal(fs.existsSync('dist/index.html'), true, 'Run npm run build before HTTP integration test');

  const server = createTestServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    for (const [route, expectedType] of [
      ['/', 'text/html'],
      ['/play.html', 'text/html'],
      ['/host/', 'text/html'],
      ['/posters/broke-club.jpg', 'image/jpeg'],
      ['/optimized/posters/broke-club-320w.avif', 'image/avif'],
      ['/optimized/posters/broke-club-320w.webp', 'image/webp'],
      ['/quiz-art/verdict-broke.jpg', 'image/jpeg'],
      ['/optimized/quiz-art/music-headphones-320w.webp', 'image/webp'],
    ]) {
      const r = await fetch(`${base}${route}`);
      assert.equal(r.status, 200, `${route} should return 200`);
      assert.ok(r.headers.get('content-type').includes(expectedType), `${route} MIME check`);
      await r.arrayBuffer();
    }

    const post = (body, extraHeaders = {}) =>
      fetch(`${base}/.netlify/functions/results`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...extraHeaders },
        body: JSON.stringify(body),
      });

    // Unauthenticated create must fail with 401
    assert.equal((await post({ action: 'create' })).status, 401);

    // Localhost email OTP login
    const reqOtp = await post({ action: 'auth_request', email: 'giver@example.com', acceptedPolicies: true });
    assert.equal(reqOtp.status, 200);
    const { devCode } = await reqOtp.json();
    assert.match(devCode, /^\d{6}$/);

    const verRes = await post({
      action: 'auth_verify',
      email: 'giver@example.com',
      code: devCode,
      acceptedPolicies: true,
    });
    assert.equal(verRes.status, 200);
    const cookie = (verRes.headers.get('set-cookie') || '').split(';')[0];
    const { csrfToken } = await verRes.json();

    const authHeaders = { Cookie: cookie, 'X-CSRF-Token': csrfToken };

    // Create link with recipient metadata
    const createRes = await post(
      { action: 'create', hostMeta: { recipientName: 'Aarav', budgetMaxInr: 2500 } },
      authHeaders,
    );
    assert.equal(createRes.status, 200);
    const created = await createRes.json();
    assert.equal(created.activeLinkCount, 1);

    const pending = await (
      await post({ action: 'read', invitationId: created.invitationId }, authHeaders)
    ).json();
    assert.equal(pending.status, 'waiting');
    assert.equal(pending.hostMeta.recipientName, 'Aarav');

    // Player submits without logging in
    const answers = [1, 0, 0, 0, 0, 1]; // v2 negative bankruptcy (-$1.7M)
    assert.equal((await post({ action: 'send', key: created.playerToken, answers })).status, 200);

    const submitted = await (
      await post({ action: 'read', invitationId: created.invitationId }, authHeaders)
    ).json();
    assert.equal(submitted.status, 'submitted');
    assert.equal(submitted.outcome.cash, -1_700_000);
    assert.equal(submitted.outcome.verdict, 'Overdraft Main Character');

    // Delete frees slot
    const delRes = await post({ action: 'delete', invitationId: created.invitationId }, authHeaders);
    assert.equal(delRes.status, 200);
    assert.equal((await delRes.json()).activeLinkCount, 0);
    assert.equal((await post({ action: 'read', invitationId: created.invitationId }, authHeaders)).status, 404);
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});
