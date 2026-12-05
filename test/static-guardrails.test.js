import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

test('neutral homepage has no gift copy and preserves legacy /#H redirects', () => {
  const home = fs.readFileSync('public/index.html', 'utf8');
  assert.doesNotMatch(home, /gift|birthday|wishlist/i, 'Homepage must not expose gift-finder concept');
  assert.doesNotMatch(home, /href=["']\/host/i, 'Homepage should not advertise /host/ navigation');
  assert.match(home, /location\.replace\(['"]\/host\/#['"]\s*\+\s*hash\)/, 'Legacy /#H redirect must route to /host/#H without query params');
});

test('player route contains no gift copy and never imports host analysis', () => {
  const play = fs.readFileSync('public/play.html', 'utf8');
  const engine = fs.readFileSync('public/lib/broke-club-v1.js', 'utf8');
  const utils = fs.readFileSync('public/lib/client-utils.js', 'utf8');
  const css = fs.readFileSync('public/styles.css', 'utf8');

  assert.doesNotMatch(play, /gift|birthday|wishlist/i, 'Player page must contain no gift copy');
  assert.doesNotMatch(play, /host-analysis/i, 'Player page must never load host analysis module');
  assert.doesNotMatch(engine, /gift|birthday|wishlist/i, 'Shared v1 engine must contain no gift copy');
  assert.doesNotMatch(utils, /gift|birthday|wishlist/i, 'Client utils must contain no gift copy');
  assert.doesNotMatch(css, /gift|birthday|wishlist/i, 'Stylesheet must contain no gift copy');
  assert.match(play, /Play without sharing/, 'Player verdict must offer explicit Play without sharing option');
  assert.match(play, /Share all choices with challenger/, 'Player verdict must keep optional share action');
});

test('host dashboard is under /host/, has noindex, and keeps duplicate questions.js removed', () => {
  const host = fs.readFileSync('public/host/index.html', 'utf8');
  assert.match(host, /noindex,\s*nofollow/i);
  assert.match(host, /Copy player link/);
  assert.match(host, /Copy private host link/);
  assert.equal(fs.existsSync('public/questions.js'), false, 'Duplicate public/questions.js should be removed');
});

test('all HTML inline scripts parse cleanly and every /lib/ import resolves to exported symbols', async () => {
  for (const file of ['public/index.html', 'public/play.html', 'public/host/index.html']) {
    const html = fs.readFileSync(file, 'utf8');
    const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
    assert.ok(scripts.length >= 1, `${file} should have at least one script`);

    for (const match of scripts) {
      const code = match[1];
      // Verify every ES import specifier and named symbol exists on disk
      const imports = [...code.matchAll(/import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]\s*;/g)];
      for (const imp of imports) {
        const names = imp[1]
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const specifier = imp[2];
        assert.ok(specifier.startsWith('/lib/'), `Unexpected module specifier ${specifier} in ${file}`);
        const diskPath = path.resolve('public', specifier.slice(1));
        assert.equal(fs.existsSync(diskPath), true, `Missing module ${diskPath} imported by ${file}`);
        const mod = await import(pathToFileURL(diskPath).href);
        for (const name of names) {
          assert.ok(name in mod, `Missing export "${name}" in ${specifier} (imported by ${file})`);
        }
      }

      // Strip import statements and verify valid JS syntax
      const stripped = code.replace(/import\s*\{[\s\S]*?\}\s*from\s*['"][^'"]+['"]\s*;/g, '');
      assert.doesNotThrow(() => new vm.Script(stripped, { filename: file }), `Syntax error in ${file}`);
    }
  }
});
