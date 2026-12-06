import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GIFT_CATALOGUE,
  formatInrAmount,
  formatInrRange,
  rupeesToPaise,
  validateCatalogue,
} from '../src/lib/gift-catalogue.js';
import {
  BUDGET_OPTIONS,
  MAX_RECOMMENDATIONS,
  RECOMMENDATION_RULES_VERSION,
  buildHostObservationEvidence,
  buildQuizEvidence,
  recommendGifts,
  replaceGiftSlot,
} from '../src/lib/gift-engine.js';
import { replayRun as replayV1 } from '../src/lib/broke-club-v1.js';
import { replayRun as replayV2 } from '../src/lib/broke-club-v2.js';
import { getReportVerdicts, getVerdictIdeas } from '../src/lib/verdict-ideas.js';

test('a result title alone yields three general ideas within standard budgets', () => {
  const current = getReportVerdicts('broke-club', 2);
  assert.equal(current.length, 5);
  assert.deepEqual(getReportVerdicts('broke-club', 1), current);
  assert.deepEqual(getReportVerdicts('other-quiz', 1), []);
  assert.deepEqual(getVerdictIdeas('unknown', 500), []);

  for (const result of current) {
    const unrestricted = getVerdictIdeas(result.id, null);
    assert.equal(new Set(unrestricted.map((idea) => idea.category)).size, 3);
    const lowBudget = getVerdictIdeas(result.id, 500);
    assert.equal(lowBudget.length, 3);
    assert.ok(lowBudget.every((idea) => idea.priceRangePaise[1] + idea.mandatoryExtrasPaise <= rupeesToPaise(500)));
    assert.ok(lowBudget.every((idea) => !Object.hasOwn(idea, 'matchedSignals')));
  }
});

test('curated INR catalogue passes CI validation (no duplicates, missing fields, or stale estimates)', () => {
  const report = validateCatalogue(GIFT_CATALOGUE, new Date('2026-12-06T12:00:00Z'));
  assert.equal(report.valid, true, `Catalogue errors: ${report.errors.join('; ')}`);
  assert.ok(report.count >= 27, 'Catalogue should cover all 9 live interests across price bands + DIY');

  // Verify every live interest has at least one option fitting <= ₹500 (50,000 paise)
  const categories = new Set(GIFT_CATALOGUE.map((i) => i.category));
  for (const cat of categories) {
    const budgetItem = GIFT_CATALOGUE.find(
      (i) => i.category === cat && i.priceRangePaise[1] + i.mandatoryExtrasPaise <= rupeesToPaise(500),
    );
    assert.ok(budgetItem, `Category "${cat}" should have an option fitting <= ₹500`);
  }

  // Verify stale estimate detection catches old dates
  const staleCheck = validateCatalogue(GIFT_CATALOGUE, new Date('2027-09-01T00:00:00Z'));
  assert.equal(staleCheck.valid, false);
  assert.ok(staleCheck.errors.some((e) => /stale estimateDate/i.test(e)));

  assert.equal(rupeesToPaise(1000), 100000);
  assert.equal(formatInrAmount(rupeesToPaise(1000)), '₹1,000');
  assert.equal(formatInrRange([35000, 70000]), '₹350–₹700 estimate');
});

test('02 test case: sponsor camera alone -> tentative photography; screenshot earns zero photography points', () => {
  // Synthetic evidence: ONLY Q0 screenshot (0 weight) -> empty
  const screenshotOnly = recommendGifts({
    source: 'quiz',
    sourceVersion: 'broke-club/1',
    signals: [],
  });
  assert.equal(screenshotOnly.picks.length, 0);
  assert.equal(screenshotOnly.status, 'empty');

  // Sponsor camera alone (1 direct preference, weight 3) -> tentative photography hint
  const cameraAlone = recommendGifts({
    source: 'quiz',
    sourceVersion: 'broke-club/2',
    signals: [
      { context: 'sponsor-drop', ref: '05C', tag: 'camera', weight: 3, label: 'Vintage instant film camera' },
    ],
  });
  assert.equal(cameraAlone.status, 'tentative');
  assert.equal(cameraAlone.primary.category, 'photography');
  assert.equal(cameraAlone.primary.confidence, 'tentative');
  // Must prefer compatible memory/album option over camera-prerequisite accessory when ownership is unknown
  assert.equal(cameraAlone.primary.prerequisites.length, 0);

  // Repeated camera + scrapbook evidence -> strong repeated memory album under ₹1,000 cap
  const repeatedPhoto = recommendGifts(
    {
      source: 'quiz',
      sourceVersion: 'broke-club/1',
      signals: [
        { context: 'sponsor-drop', ref: '10C', tag: 'camera', weight: 3, label: 'Instant camera' },
        { context: 'souvenir', ref: '27A', tag: 'scrapbook', weight: 2, label: 'Scrapbook' },
      ],
    },
    { currency: 'INR', maxPaise: rupeesToPaise(1000) },
  );
  assert.equal(repeatedPhoto.status, 'strong');
  assert.equal(repeatedPhoto.primary.category, 'photography');
  assert.equal(repeatedPhoto.primary.confidence, 'repeated');
  assert.ok(repeatedPhoto.primary.priceRangePaise[1] <= rupeesToPaise(1000));
});

test('02 test case: Aura 03C, 06A (2 matching tags counted ONCE), 13C -> silver jewellery across 3 contexts', () => {
  const res = recommendGifts(
    {
      source: 'quiz',
      sourceVersion: 'aura-check/1',
      signals: [
        { context: 'outfit', ref: '03C', tag: 'silver', weight: 2, label: 'Silver accents' },
        { context: 'accessory', ref: '06A', tag: 'silver', weight: 3, label: 'Layered silver chain' },
        { context: 'accessory', ref: '06A', tag: 'necklace', weight: 3, label: 'Layered silver chain' },
        { context: 'splurge', ref: '13C', tag: 'jewellery', weight: 1, label: 'Minimal jewellery piece' },
      ],
    },
    { currency: 'INR', maxPaise: rupeesToPaise(2500) },
  );
  assert.equal(res.status, 'strong');
  assert.equal(res.primary.id, 'style-silver-jewellery');
  assert.equal(res.primary.distinctContexts, 3);
  // 2 + 3 (counted once for 06A!) + 1 = 6, NOT 9
  assert.equal(res.primary.score, 6);
});

test('02 test case: mixed sweet + clean fragrance clues surface conflict and avoid signature bottle claim', () => {
  const res = recommendGifts({
    source: 'quiz',
    sourceVersion: 'aura-check/1',
    signals: [
      { context: 'scent-a', ref: '04A', tag: 'sweet', weight: 3, label: 'Warm vanilla scent' },
      { context: 'scent-b', ref: '09D', tag: 'clean', weight: 3, label: 'Fresh linen scent' },
    ],
  });
  assert.ok(res.conflicts.some((c) => /sweet and clean/i.test(c)));
  assert.equal(res.primary.id, 'style-fragrance-discovery');
});

test('02 test case: hard INR budget cap strictly filters upper estimate and never silently raises budget', () => {
  const answersV2 = [0, 3, 1, 0, 2, 2, 1, 2, 2, 1, 0, 3, 0, 0, 3];
  const outcome = replayV2(answersV2);
  assert.equal(outcome.valid, true);
  const originalAura = outcome.aura;

  const evidence = buildQuizEvidence(outcome);
  const cap500 = recommendGifts(evidence, { maxPaise: rupeesToPaise(500) });
  assert.ok(cap500.picks.length >= 1 && cap500.picks.length <= MAX_RECOMMENDATIONS);
  for (const pick of cap500.picks) {
    assert.ok(
      pick.priceRangePaise[1] + pick.mandatoryExtrasPaise <= rupeesToPaise(500),
      `${pick.id} exceeds ₹500 cap`,
    );
  }

  // Budget changes never mutate or change game aura; same input yields identical deterministic order
  const cap500Repeat = recommendGifts(evidence, { maxPaise: rupeesToPaise(500) });
  assert.deepEqual(
    cap500.picks.map((p) => p.id),
    cap500Repeat.picks.map((p) => p.id),
  );
  assert.equal(outcome.aura, originalAura);
  assert.equal(cap500.rulesVersion, RECOMMENDATION_RULES_VERSION);
  assert.equal(BUDGET_OPTIONS.length, 5);
});

test('02 test case: single-slot replacement replaces ONLY that slot and preserves exclusions & undo', () => {
  const answersV2 = [1, 1, 3, 2, 2, 0, 2, 3, 1, 3, 0, 3, 0, 2, 0];
  const outcome = replayV2(answersV2);
  const evidence = buildQuizEvidence(outcome);
  const initial = recommendGifts(evidence, { maxPaise: rupeesToPaise(2500) });
  assert.equal(initial.picks.length, 5);
  assert.equal(initial.alternatives.length, 4);
  assert.equal(new Set(initial.picks.map((pick) => pick.category)).size, 5);
  assert.ok(initial.morePicks.length >= 3);
  for (const idea of initial.morePicks) {
    assert.ok(idea.priceRangePaise[1] + idea.mandatoryExtrasPaise <= rupeesToPaise(2500));
    assert.ok(!initial.picks.some((pick) => pick.id === idea.id));
  }

  const originalSlot0 = initial.picks[0].id;
  const originalSlot2 = initial.picks[2].id;
  const originalSlot3 = initial.picks[3].id;

  const replaced = replaceGiftSlot(evidence, initial.picks, 1, {
    maxPaise: rupeesToPaise(2500),
  });
  assert.equal(replaced.picks.length, 5);
  assert.equal(replaced.alternatives.length, 4);
  assert.equal(replaced.picks[0].id, originalSlot0, 'Slot 0 must stay unchanged');
  assert.equal(replaced.picks[2].id, originalSlot2, 'Slot 2 must stay unchanged');
  assert.equal(replaced.picks[3].id, originalSlot3, 'Slot 3 must stay unchanged');
  assert.notEqual(replaced.picks[1]?.id, initial.picks[1].id, 'Slot 1 must change');
  assert.ok(replaced.constraints.excludedIds.includes(initial.picks[1].id));
  const fifthSlot = replaceGiftSlot(evidence, initial.picks, 4, {
    maxPaise: rupeesToPaise(2500),
  });
  assert.deepEqual(fifthSlot.picks.slice(0, 4), initial.picks.slice(0, 4));
  assert.notEqual(fifthSlot.picks[4].id, initial.picks[4].id);

  const restored = recommendGifts(evidence, {
    ...replaced.constraints,
    shortlistIds: replaced.picks.map((pick) => pick.id),
  });
  assert.deepEqual(restored.picks, replaced.picks);

  // Excluding ALL eligible picks returns all_excluded cleanly without raising budget
  const allIds = GIFT_CATALOGUE.map((g) => g.id);
  const allExcluded = recommendGifts(evidence, {
    maxPaise: rupeesToPaise(500),
    excludedIds: allIds,
  });
  assert.equal(allExcluded.picks.length, 0);
  assert.equal(allExcluded.status, 'all_excluded');
});

test('02 test case: early valid Broke Club v1 bankruptcy ranks only answered rounds', () => {
  // Bankrupt at round 14 (always most expensive in v1)
  const bankruptV1 = [1, 0, 1, 3, 0, 1, 3, 3, 1, 0, 1, 2, 0, 2];
  const outcome = replayV1(bankruptV1);
  assert.equal(outcome.valid, true);
  assert.equal(outcome.bankrupt, true);
  const evidence = buildQuizEvidence(outcome);
  assert.equal(evidence.sourceVersion, 'broke-club/1');
  const rec = recommendGifts(evidence, { maxPaise: rupeesToPaise(2500) });
  assert.ok(rec.picks.length >= 1);
});

test('02 future adapter: synthetic host_observation works without quiz answers and labels giver guesses', () => {
  const obsEvidence = buildHostObservationEvidence([
    { context: 'repair', tag: 'books', weight: 2, label: 'Repairs an old favourite paperback' },
    { context: 'hobby', tag: 'reading', weight: 3, label: 'Mentions reading every evening' },
    { context: 'skip', tag: 'unsure', weight: 2, label: 'Unsure' },
  ]);
  assert.equal(obsEvidence.source, 'host_observation');
  assert.equal(obsEvidence.signals.length, 2);

  const rec = recommendGifts(obsEvidence, { maxPaise: rupeesToPaise(1000) });
  assert.equal(rec.source, 'host_observation');
  assert.equal(rec.primary.category, 'cosy');
  assert.match(rec.primary.reason, /your own observation/i);
});
