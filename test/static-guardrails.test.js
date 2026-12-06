import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Hintboxd V1.1 giver flow communicates Find a gift, shortlist controls, and preserves legacy /#H redirects', () => {
  const homeHtml = fs.readFileSync('index.html', 'utf8');
  const hero = fs.readFileSync('src/hintboxd/GiftHero.jsx', 'utf8');
  const hostApp = fs.readFileSync('src/hintboxd/HostApp.jsx', 'utf8');
  const shortlist = fs.readFileSync('src/hintboxd/ShortlistReport.jsx', 'utf8');
  const loginModal = fs.readFileSync('src/hintboxd/LoginModal.jsx', 'utf8');
  const accountModal = fs.readFileSync('src/hintboxd/AccountModal.jsx', 'utf8');
  const policies = fs.readFileSync('src/hintboxd/PoliciesView.jsx', 'utf8');
  const howItWorks = fs.readFileSync('src/hintboxd/HowItWorksTutorial.jsx', 'utf8');

  assert.match(homeHtml, /Gift Discovery/i);
  assert.match(hero, /Explore our gift discovery platform disguised as a collection of fun, shareable quizzes/i);
  assert.match(hero, /Find a gift/);
  assert.match(howItWorks, /Sign in or create a free Hintboxd account/i);
  assert.match(howItWorks, /up to five gift picks/i);
  assert.match(howItWorks, /play a quiz of your choice/i);
  assert.doesNotMatch(howItWorks, /Broke Club|Overdraft Main Character/);
  assert.doesNotMatch(howItWorks, /guest session/i, 'HowItWorksTutorial must not mention guest session cookies');
  assert.doesNotMatch(howItWorks, /No contact details or accounts are needed/i, 'HowItWorksTutorial must not say no account is needed');
  assert.match(loginModal, /Create account & continue/);
  assert.match(loginModal, /Privacy Policy/);
  assert.match(loginModal, /Terms of Service/);
  assert.match(accountModal, /Change password/);
  assert.match(accountModal, /Sign out all devices/);
  assert.match(accountModal, /Delete my account & all links/);
  assert.match(policies, /Privacy Policy/);
  assert.match(policies, /Terms of Service/);
  assert.match(policies, /Security Practices/);
  assert.match(policies, /Cookie (&amp;|&) Browser Storage Notice/);
  assert.match(hostApp, /Share quiz/);
  assert.match(hostApp, /record\.challengerPreview\.verdict.*record\.challengerPreview\.cashFormatted/);
  assert.match(hostApp, /Copy link/);
  assert.match(hostApp, /Forget on this device/);
  assert.match(hostApp, /Delete report everywhere/);
  assert.match(shortlist, /I’ll pick this/);
  assert.match(shortlist, /Why it fits/);
  assert.match(shortlist, /Result title they told you/);
  assert.match(hostApp, /<ReportProgress hasSharedChoices=\{record\.status === 'submitted'\}/);
  assert.match(hostApp, />Beta version</);
  assert.doesNotMatch(hostApp, /setInterval\s*\(/, 'HostApp must not run unbounded setInterval polling');
  assert.match(
    homeHtml,
    /location\.replace\(['"]\/host\/#['"]\s*\+\s*hash\)/,
    'Legacy /#H redirect must route to /host/#H without query params',
  );
});

test('QuizPop player route is independent, decoupled from verdict, has zero pre-consent pings, and zero gift/Hintboxd copy', () => {
  const playHtml = fs.readFileSync('play.html', 'utf8');
  const playApp = fs.readFileSync('src/quizpop/QuizPopApp.jsx', 'utf8');
  const feedback = fs.readFileSync('src/quizpop/QuizFeedback.jsx', 'utf8');
  const playCss = fs.readFileSync('src/quizpop/quizpop.css', 'utf8');
  const engine = fs.readFileSync('src/lib/broke-club-v2.js', 'utf8');
  const utils = fs.readFileSync('src/lib/client-utils.js', 'utf8');
  const registry = fs.readFileSync('src/lib/quiz-registry.js', 'utf8');

  for (const [name, content] of [
    ['play.html', playHtml],
    ['QuizPopApp.jsx', playApp],
    ['QuizFeedback.jsx', feedback],
    ['quizpop.css', playCss],
    ['broke-club-v2.js', engine],
    ['client-utils.js', utils],
    ['quiz-registry.js', registry],
  ]) {
    assert.doesNotMatch(content, /gift|birthday|wishlist/i, `${name} must contain no gift copy`);
    assert.doesNotMatch(content, /hintboxd/i, `${name} must not mention Hintboxd brand`);
    assert.doesNotMatch(content, /host-analysis|gift-catalogue|gift-engine/i, `${name} must never import host analysis`);
  }

  assert.match(playHtml, /Broke Club · QuizPop/);
  assert.match(playApp, /Accept challenge & play/, 'Player intro must present upfront 18+ challenge acceptance');
  assert.match(playApp, /Challenge mode \(18\+\).*When you finish, your score and quiz choices will be shared/);
  assert.match(playApp, /Play offline/, 'Player intro must offer offline play for under-18 or private users');
  assert.match(playApp, /Remove my answers/, 'Player must be able to remove shared answers after finishing');
  assert.match(playApp, /Download scorecard/, 'Player must have allowlisted scorecard download');
  assert.match(playApp, /This challenge is unavailable\./, 'Unavailable invite must stay in QuizPop');
  assert.doesNotMatch(playApp, /action:\s*['"]start['"]/, 'Player must never send pre-consent start pings');
  assert.doesNotMatch(playApp, /qp_sync_event/, 'Player must not persist invite tokens in localStorage');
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
      /gift clues|before buying|competing explanation|gift_catalogue|recommendGifts/i,
      `Built player asset ${ref} must not contain host report code`,
    );
    assert.doesNotMatch(content, /wishlist|birthday/i, `Built player asset ${ref} must not contain surprise-spoiling words`);
  }
});

test('global platform has no Malayalam words, no sibling references, and host entry keeps noindex', () => {
  const hostHtml = fs.readFileSync('host/index.html', 'utf8');
  assert.match(hostHtml, /noindex,\s*nofollow/i);
  assert.equal(fs.existsSync('public/questions.js'), false, 'Duplicate public/questions.js should remain removed');

  const srcFiles = [
    'src/hintboxd/GiftHero.jsx',
    'src/hintboxd/HowItWorksTutorial.jsx',
    'src/hintboxd/HostApp.jsx',
    'src/hintboxd/ShortlistReport.jsx',
    'src/hintboxd/CreateLinkModal.jsx',
    'src/hintboxd/ClueArcShowcase.jsx',
    'src/hintboxd/HintboxdFooter.jsx',
    'src/hintboxd/PreviewModal.jsx',
    'src/hintboxd/LoginModal.jsx',
    'src/hintboxd/AccountModal.jsx',
    'src/hintboxd/PoliciesView.jsx',
    'src/lib/challenges-catalog.js',
    'src/lib/broke-club-v1.js',
    'src/lib/broke-club-v2.js',
    'src/lib/host-analysis.js',
    'src/lib/gift-catalogue.js',
    'src/lib/gift-engine.js',
    'src/quizpop/QuizPopApp.jsx',
  ];
  for (const file of srcFiles) {
    const text = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /\bamma\b|\bedi+\b/i, `${file} must not contain regional Malayalam words`);
    assert.doesNotMatch(text, /sibling/i, `${file} must not contain sibling references`);
  }
});
