import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  QUESTIONS,
  QUIZ_ID,
  QUIZ_VERSION,
  STARTING_CASH,
  TOTAL_QUESTIONS,
  formatMoney,
  getAuraDelta,
  getDayForQuestion,
  getQuestionPrices,
  getReaction,
  getVerdict,
  replayRun,
  simulateStrategy,
} from '../public/lib/broke-club-v1.js';

test('v1 question bank snapshot is frozen with 30 questions and 4 options each', () => {
  assert.equal(QUIZ_ID, 'broke-club');
  assert.equal(QUIZ_VERSION, 1);
  assert.equal(QUESTIONS.length, 30);
  assert.equal(TOTAL_QUESTIONS, 30);
  assert.equal(STARTING_CASH, 100000);

  for (let i = 0; i < 30; i++) {
    const q = QUESTIONS[i];
    assert.equal(q.index, i);
    assert.equal(q.id, `q${String(i + 1).padStart(2, '0')}`);
    assert.equal(q.options.length, 4);
    assert.deepEqual(q.prices, getQuestionPrices(i));
    assert.equal(q.day, getDayForQuestion(i));
  }

  // Deterministic snapshot digest of exact prompts, option labels, and prices
  const canonical = QUESTIONS.map((q) => ({
    id: q.id,
    prompt: q.prompt,
    options: q.options.map((o) => [o.id, o.label, o.cost]),
  }));
  const digest = createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
  assert.equal(
    digest,
    '811687cecb8a0321a0c485be36ad58d6f33f0bb83832f2c4aa6467a60a0a1be7',
    `Question bank snapshot changed! If intentional, bump version instead of mutating v1. Actual digest: ${digest}`,
  );
});

test('regression path: always cheapest matches handoff baseline', () => {
  const { outcome } = simulateStrategy((q) => {
    let best = 0;
    for (let j = 1; j < 4; j++) {
      if (q.options[j].cost < q.options[best].cost) best = j;
    }
    return best;
  });

  assert.equal(outcome.valid, true);
  assert.equal(outcome.answeredCount, 30);
  assert.equal(outcome.endDay, 100);
  assert.equal(outcome.cash, 99108);
  assert.equal(outcome.cashFormatted, '₹99.108 Cr');
  assert.equal(outcome.aura, 160);
  assert.equal(outcome.verdict, 'Family finance minister');
  assert.equal(outcome.topBill.label, '📖 Bookshop');
  assert.equal(outcome.topBill.cost, 500);
});

test('regression path: always most expensive matches handoff baseline', () => {
  const { outcome } = simulateStrategy((q) => {
    let best = 0;
    for (let j = 1; j < 4; j++) {
      if (q.options[j].cost > q.options[best].cost) best = j;
    }
    return best;
  });

  assert.equal(outcome.valid, true);
  assert.equal(outcome.answeredCount, 14);
  assert.equal(outcome.endDay, 45);
  assert.equal(outcome.cash, -10600);
  assert.equal(outcome.cashFormatted, '−₹10.6 Cr');
  assert.equal(outcome.aura, 280);
  assert.equal(outcome.bankrupt, true);
  assert.equal(outcome.verdict, 'Calling Amma for money');
  assert.equal(outcome.topBill.label, '🏦 Buy their bank');
  assert.equal(outcome.topBill.cost, 22000);
});

test('verdict thresholds cover exact boundaries', () => {
  assert.equal(getVerdict(-1), 'Calling Amma for money');
  assert.equal(getVerdict(0), 'Calling Amma for money');
  assert.equal(getVerdict(1), 'One bad brunch from bankruptcy');
  assert.equal(getVerdict(30000), 'One bad brunch from bankruptcy');
  assert.equal(getVerdict(30001), 'Rich with supervision');
  assert.equal(getVerdict(70000), 'Rich with supervision');
  assert.equal(getVerdict(70001), 'Family finance minister');
  assert.equal(getVerdict(100000), 'Family finance minister');
});

test('currency formatting handles zero, small, crore, and negative values cleanly', () => {
  assert.equal(formatMoney(0), '₹0');
  assert.equal(formatMoney(1), '₹10,000');
  assert.equal(formatMoney(5), '₹50,000');
  assert.equal(formatMoney(10), '₹1,00,000');
  assert.equal(formatMoney(50), '₹5,00,000');
  assert.equal(formatMoney(500), '₹50,00,000');
  assert.equal(formatMoney(1000), '₹1 Cr');
  assert.equal(formatMoney(99108), '₹99.108 Cr');
  assert.equal(formatMoney(100000), '₹100 Cr');
  assert.equal(formatMoney(-5), '−₹50,000');
  assert.equal(formatMoney(-500), '−₹50,00,000');
  assert.equal(formatMoney(-10600), '−₹10.6 Cr');
});

test('tied maximum bills select the earliest occurrence', () => {
  // Choose 0-cost options everywhere except Q3 (cost 500 at index 1) and Q5 (cost 500 at index 2)
  // and Q20 (cost 500 at index 1) and Q27 (cost 500 at index 2).
  // Use cheapest elsewhere (max other cost is 5 in default rounds).
  const answers = QUESTIONS.map((q, i) => {
    if (i === 3) return 1; // 🎤 Press conference (500)
    if (i === 5) return 2; // 📖 Bookshop (500)
    if (i === 20) return 1; // 🍣 Fly in a chef (500)
    if (i === 27) return 2; // 🤡 Hire a clown army (500)
    let minJ = 0;
    for (let j = 1; j < 4; j++) {
      if (q.options[j].cost < q.options[minJ].cost) minJ = j;
    }
    return minJ;
  });

  const outcome = replayRun(answers);
  assert.equal(outcome.valid, true);
  assert.equal(outcome.topBill.cost, 500);
  assert.equal(outcome.topBill.round, 4); // Q3 (round 4) is earlier than Q5 (round 6)
  assert.equal(outcome.topBill.label, '🎤 Press conference');
});

test('reactions preserve exact sibling humour and fallback rules', () => {
  assert.equal(getReaction(7, 0, 0, 10), 'Family reunion cancelled.');
  assert.equal(getReaction(7, 1, 5, 30), 'Screenshot saved. Expect another request.');
  assert.equal(getReaction(7, 2, 0, -10), 'Shark Tank, dining table edition.');
  assert.equal(getReaction(7, 3, 22000, 20), 'You could have just said no.');
  assert.equal(getReaction(0, 1, 19000, 30), 'Your accountant has left the group.');
  assert.equal(getReaction(0, 0, 0, 10), '₹0 spent. Suspiciously competent.');
  assert.equal(getReaction(0, 2, 1, -10), 'The family group is typing…');
  assert.equal(getReaction(1, 3, 1, 10), 'Approved by absolutely nobody.');
  assert.equal(getAuraDelta(0, 0), 10);
  assert.equal(getAuraDelta(0, 2), -10);
});

test('replayRun rejects invalid, incomplete, overlong, and post-bankruptcy runs', () => {
  assert.equal(replayRun(null).code, 'INVALID_TYPE');
  assert.equal(replayRun([]).code, 'EMPTY_ANSWERS');
  assert.equal(replayRun(new Array(31).fill(0)).code, 'TOO_MANY_ANSWERS');
  assert.equal(replayRun([0, 4]).code, 'INVALID_CHOICE');
  assert.equal(replayRun([0, -1]).code, 'INVALID_CHOICE');
  assert.equal(replayRun([0, 1.5]).code, 'INVALID_CHOICE');
  assert.equal(replayRun(['0']).code, 'INVALID_CHOICE');

  // Impossible partial run (cash still > 0 after 5 cheap rounds)
  assert.equal(replayRun([0, 3, 0, 0, 0]).code, 'INCOMPLETE_RUN');

  // Choices after bankruptcy: always-most-expensive goes bankrupt on round 14; adding a 15th fails
  const { answers: bankruptAnswers } = simulateStrategy((q) => {
    let best = 0;
    for (let j = 1; j < 4; j++) {
      if (q.options[j].cost > q.options[best].cost) best = j;
    }
    return best;
  });
  assert.equal(bankruptAnswers.length, 14);
  assert.equal(replayRun(bankruptAnswers).valid, true);
  assert.equal(replayRun([...bankruptAnswers, 0]).code, 'CHOICES_AFTER_BANKRUPTCY');
});
