import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { createResultsHandler } from '../netlify/functions/results.mjs';
import { simulateStrategy } from '../src/lib/broke-club-v1.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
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

test('HTTP integration: built dist/ routes, poster assets, and end-to-end API flow', async () => {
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
      ['/posters/aura-check.jpg', 'image/jpeg'],
      ['/posters/survival-mode.jpg', 'image/jpeg'],
      ['/posters/night-shift.jpg', 'image/jpeg'],
      ['/posters/main-character.jpg', 'image/jpeg'],
      ['/posters/gift-atelier-bg.jpg', 'image/jpeg'],
    ]) {
      const r = await fetch(`${base}${route}`);
      assert.equal(r.status, 200, `${route} should return 200`);
      assert.ok(r.headers.get('content-type').includes(expectedType), `${route} MIME check`);
      await r.arrayBuffer();
    }

    const hostKey = randomBytes(32).toString('hex');
    const playerKey = createHash('sha256').update(hostKey, 'utf8').digest('hex');
    const { answers } = simulateStrategy((q) => {
      let best = 0;
      for (let j = 1; j < 4; j++) {
        if (q.options[j].cost > q.options[best].cost) best = j;
      }
      return best;
    });

    const post = (body) =>
      fetch(`${base}/.netlify/functions/results`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

    assert.equal((await post({ action: 'create', key: hostKey })).status, 200);
    const pending = await (await post({ action: 'read', key: hostKey })).json();
    assert.equal(pending.status, 'pending');

    assert.equal((await post({ action: 'send', key: playerKey, answers })).status, 200);
    const submitted = await (await post({ action: 'read', key: hostKey })).json();
    assert.equal(submitted.status, 'submitted');
    assert.equal(submitted.outcome.endDay, 45);
    assert.equal(submitted.outcome.verdict, 'Calling Amma for money');

    assert.equal((await post({ action: 'delete', key: hostKey })).status, 200);
    assert.equal((await post({ action: 'read', key: hostKey })).status, 404);
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});
