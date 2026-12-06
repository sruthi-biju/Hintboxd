import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPublicAnalytics } from '../src/lib/public-analytics.js';

test('analytics loads only on public entries and leaves invite sessions untouched', () => {
  const privateSessionKey = 'qp_active_invite_token';
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;

  function load(url, sessionKey, getItem = () => null) {
    const tags = [];
    globalThis.window = {
      location: new URL(url, 'https://hintboxd.test'),
      sessionStorage: { getItem },
    };
    globalThis.document = {
      createElement: (tagName) => ({ tagName, dataset: {} }),
      head: { append: (tag) => tags.push(tag) },
    };
    loadPublicAnalytics(sessionKey);
    return tags;
  }

  try {
    for (const [url, sessionKey] of [['/'], ['/play.html', privateSessionKey]]) {
      const [referrer, beacon] = load(url, sessionKey);
      assert.equal(referrer.content, 'strict-origin');
      assert.equal(beacon.type, 'module');
      assert.equal(beacon.src, 'https://static.cloudflareinsights.com/beacon.min.js');
      assert.equal(JSON.parse(beacon.dataset.cfBeacon).spa, false);
    }

    assert.deepEqual(load(`/#${'a'.repeat(64)}`), []);
    assert.deepEqual(load('/host/'), []);
    assert.deepEqual(load('/?private=value'), []);
    assert.deepEqual(load('/play.html#invite', privateSessionKey), []);
    assert.deepEqual(load('/play.html', privateSessionKey, (key) => {
      assert.equal(key, privateSessionKey);
      return 'b'.repeat(64);
    }), []);
    assert.deepEqual(load('/play.html', privateSessionKey, () => {
      throw new Error('Session storage unavailable');
    }), []);
  } finally {
    globalThis.window = previousWindow;
    globalThis.document = previousDocument;
  }
});
