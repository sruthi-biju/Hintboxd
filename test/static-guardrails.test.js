import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Hintboxd homepage communicates secret gift discovery and preserves legacy /#H redirects', () => {
  const homeHtml = fs.readFileSync('index.html', 'utf8');
  const hero = fs.readFileSync('src/hintboxd/GiftHero.jsx', 'utf8');
  const hostApp = fs.readFileSync('src/hintboxd/HostApp.jsx', 'utf8');

  assert.match(homeHtml, /Gift Discovery/i, 'index.html title should clearly reflect Hintboxd gift discovery');
  assert.match(hero, /gift discovery platform disguised as/i, 'Hero hook should clearly explain Hintboxd');
  assert.match(hostApp, /Copy player link/);
  assert.match(hostApp, /Copy private host link/);
  assert.match(
    homeHtml,
    /location\.replace\(['"]\/host\/#['"]\s*\+\s*hash\)/,
    'Legacy /#H redirect must route to /host/#H without query params',
  );
});

test('player route uses BuzzFeed QuizPop identity with images, 1-paragraph verdict, and zero gift/Hintboxd copy', () => {
  const playHtml = fs.readFileSync('play.html', 'utf8');
  const playApp = fs.readFileSync('src/quizpop/QuizPopApp.jsx', 'utf8');
  const playCss = fs.readFileSync('src/quizpop/quizpop.css', 'utf8');
  const engine = fs.readFileSync('src/lib/broke-club-v2.js', 'utf8');
  const utils = fs.readFileSync('src/lib/client-utils.js', 'utf8');

  for (const [name, content] of [
    ['play.html', playHtml],
    ['QuizPopApp.jsx', playApp],
    ['quizpop.css', playCss],
    ['broke-club-v2.js', engine],
    ['client-utils.js', utils],
  ]) {
    assert.doesNotMatch(content, /gift|birthday|wishlist/i, `${name} must contain no gift copy`);
    assert.doesNotMatch(content, /hintboxd/i, `${name} must not mention Hintboxd brand`);
    assert.doesNotMatch(content, /host-analysis/i, `${name} must never import host analysis`);
  }

  // Player results page should show personality paragraph + image + Get my result trigger, without removed widgets
  assert.match(playApp, /verdictImage/, 'Player result should render verdict situation image');
  assert.match(playApp, /personalityParagraph/, 'Player result should render 1-paragraph personality summary');
  assert.match(playApp, /Get my result/, 'Player quiz should submit and reveal on Get my result');
  assert.doesNotMatch(playApp, /Ending day|Decisions made|Biggest bill|Copy score|Play without sharing/i);
});

test('host dashboard renders 4-stage live progress tracker labels', () => {
  const hostApp = fs.readFileSync('src/hintboxd/HostApp.jsx', 'utf8');
  assert.match(hostApp, /Link shared/);
  assert.match(hostApp, /Quizzing in process/);
  assert.match(hostApp, /Results given/);
  assert.match(hostApp, /Get your gift recommendations/);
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
    assert.doesNotMatch(
      content,
      /gift clues|before buying|competing explanation/i,
      `Built player asset ${ref} must not contain host report code`,
    );
    assert.doesNotMatch(content, /wishlist|birthday/i, `Built player asset ${ref} must not contain surprise-spoiling words`);
  }
});

test('global platform has no Malayalam words, no sibling references, and no hero dust helper text', () => {
  const hostHtml = fs.readFileSync('host/index.html', 'utf8');
  assert.match(hostHtml, /noindex,\s*nofollow/i);
  assert.equal(fs.existsSync('public/questions.js'), false, 'Duplicate public/questions.js should remain removed');

  const srcFiles = [
    'src/hintboxd/GiftHero.jsx',
    'src/hintboxd/HowItWorksTutorial.jsx',
    'src/hintboxd/HostApp.jsx',
    'src/hintboxd/ClueArcShowcase.jsx',
    'src/hintboxd/HintboxdFooter.jsx',
    'src/hintboxd/PreviewModal.jsx',
    'src/lib/challenges-catalog.js',
    'src/lib/broke-club-v1.js',
    'src/lib/broke-club-v2.js',
    'src/lib/host-analysis.js',
    'src/quizpop/QuizPopApp.jsx',
  ];
  for (const file of srcFiles) {
    const text = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /\bamma\b|\bedi+\b/i, `${file} must not contain regional Malayalam words`);
    assert.doesNotMatch(text, /sibling/i, `${file} must not contain sibling references`);
  }
  const hero = fs.readFileSync('src/hintboxd/GiftHero.jsx', 'utf8');
  assert.doesNotMatch(hero, /scatter gold dust/i, 'Hero helper text should be removed');
});
