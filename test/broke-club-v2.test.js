import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MAX_QUESTIONS,
  QUESTIONS,
  QUIZ_ID,
  QUIZ_VERSION,
  STARTING_CASH,
  TOTAL_QUESTIONS,
  formatMoney,
  getVerdictMeta,
  replayRun,
  simulateStrategy,
} from '../src/lib/broke-club-v2.js';
import { analyzeSubmission } from '../src/lib/host-analysis.js';

test('Broke Club v2 has 15 questions (<= 20 max), USD pricing, and verified local images on every option', () => {
  assert.equal(QUIZ_ID, 'broke-club');
  assert.equal(QUIZ_VERSION, 2);
  assert.equal(TOTAL_QUESTIONS, 15);
  assert.ok(TOTAL_QUESTIONS <= MAX_QUESTIONS);
  assert.equal(STARTING_CASH, 10_000_000);
  assert.equal(QUESTIONS.length, 15);

  const freeRounds = QUESTIONS.filter((q) => q.isFreeRound);
  assert.equal(freeRounds.length, 1, 'Quiz should include exactly one free choice round');
  assert.equal(freeRounds[0].id, 'q05');

  for (const q of QUESTIONS) {
    assert.equal(q.options.length, 4);
    for (const opt of q.options) {
      if (!q.isFreeRound) {
        assert.ok(opt.cost > 0, `Non-free question ${q.id}:${opt.id} should not have a $0 free option`);
      }
      assert.ok(opt.image.startsWith('/quiz-art/'), `Option ${q.id}:${opt.id} should use a local vibe image`);
      const diskPath = path.resolve('public', opt.image.slice(1));
      assert.equal(fs.existsSync(diskPath), true, `Missing image file ${diskPath}`);
      assert.equal(typeof opt.aura, 'number');
    }
  }

  for (const cashVal of [-1_000_000, 0, 1_500_000, 5_000_000, 9_000_000]) {
    const meta = getVerdictMeta(cashVal);
    const diskPath = path.resolve('public', meta.image.slice(1));
    assert.equal(fs.existsSync(diskPath), true, `Missing verdict image ${diskPath}`);
  }
});

test('USD currency formatting handles $0, thousands, millions, and negatives cleanly', () => {
  assert.equal(formatMoney(0), '$0');
  assert.equal(formatMoney(10_000), '$10,000');
  assert.equal(formatMoney(650_000), '$650K');
  assert.equal(formatMoney(10_000_000), '$10M');
  assert.equal(formatMoney(4_500_000), '$4.5M');
  assert.equal(formatMoney(-1_500_000), '−$1.5M');
  assert.equal(formatMoney(-50_000), '−$50,000');
});

test('Broke Club v2 supports BOTH exact $0 and negative balance scenarios', () => {
  // Exact $0: Q1 $4M + Q2 $3M + Q3 $50K + Q4 $150K + Q5 $0 + Q6 $2.8M = $10M -> $0
  const exactZeroAnswers = [1, 0, 0, 0, 0, 3];
  const zeroOutcome = replayRun(exactZeroAnswers);
  assert.equal(zeroOutcome.valid, true);
  assert.equal(zeroOutcome.cash, 0);
  assert.equal(zeroOutcome.cashFormatted, '$0');
  assert.equal(zeroOutcome.bankrupt, true);
  assert.equal(zeroOutcome.verdictId, 'exact-zero');
  assert.ok(zeroOutcome.personalityParagraph.length > 120);
  assert.equal(replayRun([...exactZeroAnswers, 0]).code, 'CHOICES_AFTER_BANKRUPTCY');

  // Negative balance: Q1 $4M + Q2 $3M + Q3 $50K + Q4 $150K + Q5 $0 + Q6 $4.5M = $11.7M -> -$1.7M
  const negativeAnswers = [1, 0, 0, 0, 0, 1];
  const negOutcome = replayRun(negativeAnswers);
  assert.equal(negOutcome.valid, true);
  assert.equal(negOutcome.cash, -1_700_000);
  assert.equal(negOutcome.cashFormatted, '−$1.7M');
  assert.equal(negOutcome.bankrupt, true);
  assert.equal(negOutcome.verdictId, 'overdraft');
  assert.ok(negOutcome.personalityParagraph.includes('−$1.7M'));
  assert.equal(replayRun([...negativeAnswers, 0]).code, 'CHOICES_AFTER_BANKRUPTCY');
});

test('Context-appropriate aura rewards thoughtful picks and penalizes chaotic/flashy moves', () => {
  assert.equal(QUESTIONS[0].options[3].aura < 0, true, 'Supercar convoy should lose aura');
  assert.equal(QUESTIONS[5].options[0].aura > 0, true, 'Cozy cat cafe should gain aura');
  assert.equal(QUESTIONS[5].options[1].aura < 0, true, 'Private neon theme park should lose aura');
  assert.equal(QUESTIONS[12].options[3].aura, 35, 'Sentimental remembered flex should earn high aura');
});

test('Broke Club v2 produces a full beginner Gift-Picking Guide in host-analysis', () => {
  const { outcome } = simulateStrategy((q) => {
    let best = 0;
    for (let j = 1; j < 4; j++) {
      if (q.options[j].cost < q.options[best].cost) best = j;
    }
    return best;
  });
  assert.equal(outcome.valid, true);
  assert.equal(outcome.answeredCount, 15);

  const guide = analyzeSubmission(outcome);
  assert.equal(guide.valid, true);
  assert.equal(guide.quizVersion, 2);
  assert.ok(guide.profile.archetype.length > 0);
  assert.ok(guide.bundles.length >= 1);
  assert.ok(guide.beginnerChecklist.length >= 2);
  assert.ok(guide.strongClues.length >= 1 || guide.isolatedHints.length >= 1);
});
