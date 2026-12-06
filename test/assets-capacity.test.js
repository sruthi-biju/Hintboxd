import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { POSTER_MANIFEST } from '../src/lib/poster-manifest.js';
import { QUIZ_ART_MANIFEST } from '../src/lib/quiz-art-manifest.js';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');

test('04 capacity: every poster and quiz-art asset has AVIF, WebP, and compact fallback variants on disk', () => {
  const posterFiles = fs
    .readdirSync(path.join(PUBLIC_DIR, 'posters'))
    .filter((f) => /\.(jpe?g|png)$/i.test(f));
  const quizFiles = fs
    .readdirSync(path.join(PUBLIC_DIR, 'quiz-art'))
    .filter((f) => /\.(jpe?g|png)$/i.test(f));

  assert.equal(Object.keys(POSTER_MANIFEST).length, posterFiles.length);
  assert.equal(Object.keys(QUIZ_ART_MANIFEST).length, quizFiles.length);

  let avif320Total = 0;
  let webp320Total = 0;

  for (const manifest of [POSTER_MANIFEST, QUIZ_ART_MANIFEST]) {
    for (const [key, entry] of Object.entries(manifest)) {
      assert.ok(entry.w > 0 && entry.h > 0, `${key} must declare intrinsic dimensions`);
      assert.ok(entry.avif.includes('.avif'), `${key} must have AVIF srcSet`);
      assert.ok(entry.webp.includes('.webp'), `${key} must have WebP srcSet`);
      assert.ok(entry.fb.endsWith('-fallback.jpg'), `${key} must have JPEG fallback`);

      const fbPath = path.join(PUBLIC_DIR, entry.fb);
      assert.ok(fs.existsSync(fbPath), `missing fallback file ${entry.fb}`);

      const firstAvifUrl = entry.avif.split(',')[0].trim().split(' ')[0];
      const firstWebpUrl = entry.webp.split(',')[0].trim().split(' ')[0];
      const avifPath = path.join(PUBLIC_DIR, firstAvifUrl);
      const webpPath = path.join(PUBLIC_DIR, firstWebpUrl);
      assert.ok(fs.existsSync(avifPath), `missing AVIF file ${firstAvifUrl}`);
      assert.ok(fs.existsSync(webpPath), `missing WebP file ${firstWebpUrl}`);

      avif320Total += fs.statSync(avifPath).size;
      webp320Total += fs.statSync(webpPath).size;
    }
  }

  // Entire 59-image library at 320w AVIF must stay under 750 KB (vs 11.25 MiB raw JPEGs)
  assert.ok(
    avif320Total < 750_000,
    `Expected all 59 320w AVIF variants combined < 750 KB, got ${avif320Total} bytes`,
  );
  // Entire 59-image library at 320w WebP must stay under 1.2 MB
  assert.ok(
    webp320Total < 1_200_000,
    `Expected all 59 320w WebP variants combined < 1.2 MB, got ${webp320Total} bytes`,
  );
});

test('04 isolation: quiz-art-manifest contains ZERO poster or gift references', () => {
  const raw = fs.readFileSync(path.join(ROOT, 'src', 'lib', 'quiz-art-manifest.js'), 'utf8');
  assert.doesNotMatch(raw, /posters\//i);
  assert.doesNotMatch(raw, /gift|hintboxd|birthday|wishlist/i);
});
