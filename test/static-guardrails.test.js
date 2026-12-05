import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('neutral homepage has no gift copy and preserves legacy /#H redirects', () => {
  const homeHtml = fs.readFileSync('index.html', 'utf8');
  const homeApp = fs.readFileSync('src/hintboxd/HintboxdHomeApp.jsx', 'utf8');
  const catalog = fs.readFileSync('src/lib/challenges-catalog.js', 'utf8');

  assert.doesNotMatch(homeHtml, /gift|birthday|wishlist/i, 'index.html must not expose gift-finder concept');
  assert.doesNotMatch(homeApp, /gift|birthday|wishlist/i, 'Neutral home app must not expose gift-finder copy');
  assert.doesNotMatch(homeApp, /href=["']\/host/i, 'Neutral home app should not link to /host/');
  assert.doesNotMatch(catalog, /gift|birthday|wishlist/i, 'Shared catalog must stay gift-free');
  assert.match(
    homeHtml,
    /location\.replace\(['"]\/host\/#['"]\s*\+\s*hash\)/,
    'Legacy /#H redirect must route to /host/#H without query params',
  );
});

test('player route uses completely separate BuzzFeed QuizPop identity with zero gift or Hintboxd copy', () => {
  const playHtml = fs.readFileSync('play.html', 'utf8');
  const playApp = fs.readFileSync('src/quizpop/QuizPopApp.jsx', 'utf8');
  const playCss = fs.readFileSync('src/quizpop/quizpop.css', 'utf8');
  const engine = fs.readFileSync('src/lib/broke-club-v1.js', 'utf8');
  const utils = fs.readFileSync('src/lib/client-utils.js', 'utf8');

  for (const [name, content] of [
    ['play.html', playHtml],
    ['QuizPopApp.jsx', playApp],
    ['quizpop.css', playCss],
    ['broke-club-v1.js', engine],
    ['client-utils.js', utils],
  ]) {
    assert.doesNotMatch(content, /gift|birthday|wishlist/i, `${name} must contain no gift copy`);
    assert.doesNotMatch(content, /hintboxd/i, `${name} must not mention Hintboxd brand`);
    assert.doesNotMatch(content, /host-analysis/i, `${name} must never import host analysis`);
  }

  assert.match(playApp, /Play without sharing/, 'Player verdict must offer explicit Play without sharing option');
  assert.match(playApp, /Share all choices with challenger/, 'Player verdict must keep optional share action');
});

test('built dist/play.html and all of its JS/CSS chunks are completely isolated from host & Hintboxd code', () => {
  assert.equal(fs.existsSync('dist/play.html'), true, 'dist/play.html must exist after build');
  const builtPlayHtml = fs.readFileSync('dist/play.html', 'utf8');
  assert.doesNotMatch(builtPlayHtml, /gift|birthday|wishlist|hintboxd/i);

  const assetRefs = [...builtPlayHtml.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map((m) => m[1]);
  assert.ok(assetRefs.length >= 2, 'dist/play.html should reference built JS and CSS assets');

  for (const ref of assetRefs) {
    const diskPath = path.resolve('dist', ref.slice(1));
    assert.equal(fs.existsSync(diskPath), true, `Missing built asset ${diskPath}`);
    const content = fs.readFileSync(diskPath, 'utf8');
    assert.doesNotMatch(content, /hintboxd/i, `Built player asset ${ref} must not contain Hintboxd branding`);
    assert.doesNotMatch(content, /gift clues|before buying|competing explanation/i, `Built player asset ${ref} must not contain host report code`);
    assert.doesNotMatch(content, /wishlist|birthday/i, `Built player asset ${ref} must not contain surprise-spoiling words`);
  }
});

test('host entry has noindex, distinct copy controls, and duplicate public/questions.js stays removed', () => {
  const hostHtml = fs.readFileSync('host/index.html', 'utf8');
  const hostApp = fs.readFileSync('src/hintboxd/HostApp.jsx', 'utf8');
  assert.match(hostHtml, /noindex,\s*nofollow/i);
  assert.match(hostApp, /Copy player link/);
  assert.match(hostApp, /Copy private host link/);
  assert.equal(fs.existsSync('public/questions.js'), false, 'Duplicate public/questions.js should remain removed');
});
