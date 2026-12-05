import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS, replayRun, simulateStrategy } from '../src/lib/broke-club-v1.js';
import { analyzeSubmission } from '../src/lib/host-analysis.js';

function makeFullRun(overrides = {}) {
  // Default to roast/low-signal picks where possible, then apply overrides
  const base = [
    0, // Q0: 📸 Screenshot it (must NOT trigger Photography!)
    3, // Q1: 🛏️ Same room, better lock
    0, // Q2: 🌌 Galaxy ceiling
    0, // Q3: 🤐 Change the subject (roast)
    3, // Q4: 💬 Mid-gossip blackout (joke)
    0, // Q5: ☕ Cat café
    0, // Q6: 🖤 All black (vibe note)
    0, // Q7: 📵 Block them (roast)
    0, // Q8: 🍿 Private cinema
    1, // Q9: ⌚ Smartwatch
    0, // Q10: 😂 Repost it (roast)
    1, // Q11: 🏄 Surfing
    1, // Q12: 🍫 Snack counter
    2, // Q13: 🛥️ Private yacht
    2, // Q14: 🎧 Earbuds
    1, // Q15: 🦴 Pay in biscuits (roast)
    2, // Q16: 🌲 Forest green (colour note)
    1, // Q17: 🏏 Cricket final
    0, // Q18: 🔋 Dead batteries (practical note, NOT hobby!)
    1, // Q19: 🧸 Tiny figurines
    0, // Q20: 🍜 Make noodles (free)
    3, // Q21: 🎢 Adventures
    0, // Q22: 🐈 Rescue cat (roast)
    3, // Q23: 🫶 Someone remembered (flex note)
    3, // Q24: 📱 Gadgets
    1, // Q25: 🏎️ Go-kart race
    1, // Q26: 🪩 Custom neon sign
    1, // Q27: 😇 Let them cook (roast)
    1, // Q28: 🖥️ Better desk setup
    0, // Q29: 🎆 Citywide fireworks (roast)
  ];
  for (const [k, v] of Object.entries(overrides)) {
    base[Number(k)] = v;
  }
  return base;
}

test('Screenshot it does NOT cause a Photography false positive', () => {
  const answers = makeFullRun({
    0: 0, // 📸 Screenshot it
    4: 3, // 💬 Mid-gossip blackout
    9: 0, // 🎧 Noise cancelling headphones
    11: 0, // 🎸 Guitar
    25: 3, // 🛋️ Snacks and a series
    26: 1, // 🪩 Custom neon sign
    28: 0, // 🛏️ Cosier bed
  });
  const outcome = replayRun(answers);
  assert.equal(outcome.valid, true);

  const analysis = analyzeSubmission(outcome);
  const allClues = [...analysis.strongClues, ...analysis.isolatedHints];
  const photo = allClues.find((c) => c.id === 'photography');
  assert.equal(photo, undefined, 'Screenshot it must not contribute to Photography');
});

test('multi-context photography choices surface a strong evidence-linked clue', () => {
  const answers = makeFullRun({
    9: 2, // 📸 Instant camera (FREE round)
    25: 0, // 🧺 Picnic and photos (outing)
    28: 3, // 📷 Camera kit (FREE round)
  });
  const outcome = replayRun(answers);
  assert.equal(outcome.valid, true);

  const analysis = analyzeSubmission(outcome);
  const photo = analysis.strongClues.find((c) => c.id === 'photography');
  assert.ok(photo, 'Photography should appear as a strong clue');
  assert.equal(photo.distinctContexts >= 2, true);
  assert.equal(photo.evidence.length, 3);
  assert.ok(photo.whatToCheck.length > 0);
  assert.ok(photo.competingExplanation.length > 0);
  assert.ok(photo.ideas.length > 0);
});

test('Q18 annoyance goes to practicalNotes and never inflates hobby clues', () => {
  const answers = makeFullRun({ 18: 2 }); // 🧹 Messy desk
  const analysis = analyzeSubmission(answers);
  assert.equal(analysis.practicalNotes.length, 1);
  assert.equal(analysis.practicalNotes[0].label, '🧹 Messy desk');
  assert.equal(analysis.vibeNotes.length, 3); // Q6, Q16, Q23
});

test('early bankruptcy run with roast/non-hobby picks yields honest no-strong-evidence fallback', () => {
  // Bankrupt fast on mostly roast/island/villa/supercar/theme-park/bank/channel choices
  const answers = [
    1, // Q0: Buy an island (19000) -> 81000 (0 weight)
    2, // Q1: City penthouse (12000) -> 69000 (0 weight)
    0, // Q2: Galaxy ceiling (5) -> 68995 (cosy 1)
    3, // Q3: Documentary (3500) -> 65495 (0 weight)
    3, // Q4: Mid-gossip blackout (0) -> 65495 (0 weight)
    1, // Q5: Theme park (20000) -> 45495 (experiences 1)
    0, // Q6: All black (5) -> 45490 (vibe note)
    3, // Q7: Buy their bank (22000) -> 23490 (0 weight)
    0, // Q8: Private cinema (10) -> 23480 (cosy 2nd context)
    1, // Q9: Smartwatch (0) -> 23480
    1, // Q10: Buy the channel (18000) -> 5480 (0 weight)
    1, // Q11: Surfing (10) -> 5470
    1, // Q12: Snack counter (0) -> 5470
    2, // Q13: Private yacht (13000) -> -7530 (bankrupt!)
  ];
  const outcome = replayRun(answers);
  assert.equal(outcome.valid, true);
  assert.equal(outcome.bankrupt, true);

  // Also test a pure zero-strong-clue run by swapping Q8 to 1 (creative) and Q11 to 3 (photo)
  const thinAnswers = [...answers];
  thinAnswers[2] = 0; // cosy (1 context)
  thinAnswers[5] = 3; // style (1500) -> adjust Q15 to go bankrupt
  // Simpler: construct a fast bankrupt run hitting ONLY 0-weight options except 1 single hit
  const bankruptZero = [
    1, // 19000 (0 weight) -> 81000
    2, // 12000 (0 weight) -> 69000
    0, // 5 (cosy:1) -> 68995
    3, // 3500 (0 weight) -> 65495
    3, // 0 (0 weight) -> 65495
    1, // 20000 (experiences:1) -> 45495
    0, // 5 (vibe) -> 45490
    3, // 22000 (0 weight) -> 23490
    1, // 25 (creative:1) -> 23465
    0, // 0 (music:1) -> 23465
    1, // 18000 (0 weight) -> 5465
    3, // 5 (photography:1) -> 5460
    1, // 0 (food:1) -> 5460
    0, // 200 (gaming:1, exp:2 -> wait: exp would have 2 contexts; pick Q5=3? Q5=3 only costs 1500)
  ];
  // Use Q13=2 (13000 -> bankrupt) with Q5=1 replaced? Let's verify using simulateStrategy:
  // If Q5=1 (20000) AND Q13=2 (13000) both map to experiences, pick Q13=2 and Q15=2 (16000) with Q5=3 (1500):
  const thinRun = [
    1, // Q0: 19000 (0) -> 81000
    2, // Q1: 12000 (0) -> 69000
    2, // Q2: 10 (gaming:1) -> 68990
    3, // Q3: 3500 (0) -> 65490
    3, // Q4: 0 (0) -> 65490
    3, // Q5: 1500 (style:1) -> 63990
    0, // Q6: 5 (vibe) -> 63985
    3, // Q7: 22000 (0) -> 41985
    1, // Q8: 25 (creative:1) -> 41960
    0, // Q9: 0 (music:1) -> 41960
    1, // Q10: 18000 (0) -> 23960
    3, // Q11: 5 (photo:1) -> 23955
    1, // Q12: 0 (food:1) -> 23955
    2, // Q13: 13000 (exp:1) -> 10955
    2, // Q14: 0 (music:2 -> swap to 3? creative:2 -> wait, keep distinct!)
    2, // Q15: 16000 (0) -> -5045 (bankrupt!)
  ];
  // Set Q9=1 (tech:1) and Q14=2 (music:1) so every single category has at most 1 context!
  thinRun[9] = 1;
  thinRun[14] = 2;

  const thinOutcome = replayRun(thinRun);
  assert.equal(thinOutcome.valid, true);
  assert.equal(thinOutcome.bankrupt, true);

  const thinAnalysis = analyzeSubmission(thinOutcome);
  assert.equal(thinAnalysis.hasStrongEvidence, false);
  assert.equal(thinAnalysis.strongClues.length, 0);
  assert.ok(thinAnalysis.isolatedHints.length > 0);
  assert.match(thinAnalysis.evidenceNote, /Thin evidence/i);
});

test('cheapest-in-round picks carry strategy caution in competingExplanation', () => {
  const { outcome } = simulateStrategy((q) => {
    let best = 0;
    for (let j = 1; j < 4; j++) {
      if (q.options[j].cost < q.options[best].cost) best = j;
    }
    return best;
  });
  const analysis = analyzeSubmission(outcome);
  assert.equal(analysis.valid, true);
  assert.ok(
    analysis.strongClues.some((c) => c.evidence.some((e) => e.isCheapestInRound)),
    'Always-cheapest run should flag cheapest-in-round picks',
  );
  assert.ok(analysis.profile && analysis.profile.archetype.length > 0, 'Should include gifting archetype');
  assert.ok(analysis.profile.wrappingTip.length > 0, 'Should include wrapping/presentation advice');
  assert.ok(analysis.bundles.length >= 1, 'Should build ready-made beginner gift bundles');
  assert.ok(analysis.beginnerChecklist.length >= 2, 'Should include beginner pre-buy checklist');
  for (const clue of [...analysis.strongClues, ...analysis.isolatedHints]) {
    assert.ok(clue.tiers.small && clue.tiers.medium && clue.tiers.statement && clue.tiers.experience);
    assert.ok(clue.tiers.safeAddOn && clue.tiers.avoid);
  }
  assert.equal(QUESTIONS.length, 30);
});
