// Pure, deterministic gift recommendation engine (host-only, NEVER imported by /play.html).
// Accepts an intermediate evidence packet from a quiz adapter OR future non-quiz sources (e.g. host_observation).

import {
  CATALOGUE_CURRENCY,
  CATALOGUE_VERSION,
  CATEGORY_LABELS,
  GIFT_CATALOGUE,
  formatInrRange,
  rupeesToPaise,
} from './gift-catalogue.js';

export const RECOMMENDATION_RULES_VERSION = '1.0.0';

export const BUDGET_OPTIONS = Object.freeze([
  { id: '500', label: 'Up to ₹500', maxInr: 500, maxPaise: rupeesToPaise(500) },
  { id: '1000', label: 'Up to ₹1,000', maxInr: 1000, maxPaise: rupeesToPaise(1000) },
  { id: '2500', label: 'Up to ₹2,500', maxInr: 2500, maxPaise: rupeesToPaise(2500) },
  { id: '5000', label: 'Up to ₹5,000', maxInr: 5000, maxPaise: rupeesToPaise(5000) },
  { id: 'flexible', label: 'Flexible', maxInr: null, maxPaise: null },
]);

export const REPLACEMENT_REASONS = Object.freeze([
  { id: 'already_owns', label: 'Already owns' },
  { id: 'too_expensive', label: 'Too expensive' },
  { id: 'wrong_taste', label: 'Wrong taste' },
]);

// Explicit per-choice signal tables for Broke Club v2 (15Q) and v1 (30Q).
// Rules from 02-Gift-engine.md:
// - Equal-cost direct preferences: weight 3
// - Routine activities / meaningful preferences: weight 2
// - Aspirational / splurge choices: weight 1
// - Competitive / joke / screenshot choices: weight 0 (omitted)
const BROKE_CLUB_V2_SIGNALS = Object.freeze({
  '0:2': [{ context: 'first-splurge', tag: 'food', weight: 1 }],
  '1:0': [{ context: 'living-vibe', tag: 'experiences', weight: 1 }],
  '1:1': [{ context: 'living-vibe', tag: 'cosy', weight: 2 }],
  '1:3': [{ context: 'living-vibe', tag: 'room-comfort', weight: 1 }],
  '2:0': [{ context: 'daily-habit', tag: 'music', weight: 3 }],
  '2:1': [{ context: 'daily-habit', tag: 'photography', weight: 3 }],
  '2:2': [{ context: 'daily-habit', tag: 'gaming', weight: 3 }],
  '3:1': [{ context: 'aesthetic', tag: 'streetwear', weight: 2 }],
  '4:0': [
    { context: 'sponsor-drop', tag: 'music', weight: 3 },
    { context: 'sponsor-drop', tag: 'headphones', weight: 3 },
  ],
  '4:1': [
    { context: 'sponsor-drop', tag: 'tech', weight: 3 },
    { context: 'sponsor-drop', tag: 'wearable', weight: 3 },
  ],
  '4:2': [
    { context: 'sponsor-drop', tag: 'photography', weight: 3 },
    { context: 'sponsor-drop', tag: 'camera', weight: 3 },
  ],
  '4:3': [
    { context: 'sponsor-drop', tag: 'style', weight: 3 },
    { context: 'sponsor-drop', tag: 'accessories', weight: 3 },
  ],
  '5:0': [
    { context: 'hangout-spot', tag: 'cosy', weight: 2 },
    { context: 'hangout-spot', tag: 'cafe', weight: 2 },
  ],
  '5:1': [{ context: 'hangout-spot', tag: 'thrills', weight: 1 }],
  '5:2': [{ context: 'hangout-spot', tag: 'books', weight: 2 }],
  '5:3': [{ context: 'hangout-spot', tag: 'footwear', weight: 2 }],
  '6:0': [{ context: 'dream-room', tag: 'night-in', weight: 2 }],
  '6:1': [{ context: 'dream-room', tag: 'art', weight: 2 }],
  '6:2': [{ context: 'dream-room', tag: 'vinyl', weight: 2 }],
  '6:3': [{ context: 'dream-room', tag: 'baking', weight: 2 }],
  '7:0': [
    { context: 'airport-stop', tag: 'beauty-selfcare', weight: 3 },
    { context: 'airport-stop', tag: 'fragrance', weight: 3 },
  ],
  '7:1': [{ context: 'airport-stop', tag: 'snacks', weight: 3 }],
  '7:2': [
    { context: 'airport-stop', tag: 'books', weight: 3 },
    { context: 'airport-stop', tag: 'stationery', weight: 2 },
  ],
  '7:3': [{ context: 'airport-stop', tag: 'gadgets', weight: 3 }],
  '9:0': [
    { context: 'travel', tag: 'arcade', weight: 2 },
    { context: 'travel', tag: 'travel', weight: 2 },
  ],
  '9:1': [{ context: 'travel', tag: 'cosy', weight: 2 }],
  '9:2': [{ context: 'travel', tag: 'travel', weight: 1 }],
  '9:3': [
    { context: 'travel', tag: 'street-food', weight: 2 },
    { context: 'travel', tag: 'travel', weight: 2 },
  ],
  '11:0': [
    { context: 'replace-first', tag: 'jewellery', weight: 3 },
    { context: 'replace-first', tag: 'silver', weight: 3 },
  ],
  '11:1': [{ context: 'replace-first', tag: 'beauty-selfcare', weight: 3 }],
  '11:2': [
    { context: 'replace-first', tag: 'audio', weight: 3 },
    { context: 'replace-first', tag: 'headphones', weight: 3 },
  ],
  '11:3': [{ context: 'replace-first', tag: 'journaling', weight: 3 }],
  '12:0': [{ context: 'quiet-flex', tag: 'diy-craft', weight: 3 }],
  '13:0': [
    { context: 'weekend-vibe', tag: 'photography', weight: 2 },
    { context: 'weekend-vibe', tag: 'outing', weight: 2 },
  ],
  '13:1': [
    { context: 'weekend-vibe', tag: 'thrills', weight: 2 },
    { context: 'weekend-vibe', tag: 'competitive', weight: 1 },
  ],
  '13:2': [
    { context: 'weekend-vibe', tag: 'workshop', weight: 2 },
    { context: 'weekend-vibe', tag: 'creative', weight: 2 },
  ],
  '13:3': [
    { context: 'weekend-vibe', tag: 'night-in', weight: 2 },
    { context: 'weekend-vibe', tag: 'snacks', weight: 2 },
  ],
  '14:0': [{ context: 'final-upgrade', tag: 'room-comfort', weight: 3 }],
  '14:1': [
    { context: 'final-upgrade', tag: 'workspace', weight: 3 },
    { context: 'final-upgrade', tag: 'gaming', weight: 1 },
  ],
  '14:2': [{ context: 'final-upgrade', tag: 'wardrobe', weight: 3 }],
  '14:3': [
    { context: 'final-upgrade', tag: 'camera', weight: 3 },
    { context: 'final-upgrade', tag: 'memories', weight: 3 },
  ],
});

const BROKE_CLUB_V1_SIGNALS = Object.freeze({
  // Note: 0:0 "Screenshot it" intentionally has ZERO signals (no photography false positive!)
  '0:2': [{ context: 'first-splurge', tag: 'food', weight: 1 }],
  '1:0': [{ context: 'living-vibe', tag: 'experiences', weight: 1 }],
  '1:1': [{ context: 'living-vibe', tag: 'cosy', weight: 1 }],
  '2:1': [{ context: 'bedroom', tag: 'room-comfort', weight: 2 }],
  '2:2': [{ context: 'bedroom', tag: 'gaming', weight: 2 }],
  '2:3': [{ context: 'bedroom', tag: 'reading', weight: 2 }],
  '4:0': [{ context: 'daily-habit', tag: 'music', weight: 3 }],
  '4:1': [{ context: 'daily-habit', tag: 'photography', weight: 3 }],
  '4:2': [{ context: 'daily-habit', tag: 'gaming', weight: 3 }],
  '5:0': [
    { context: 'business', tag: 'cosy', weight: 1 },
    { context: 'business', tag: 'cafe', weight: 1 },
  ],
  '5:1': [{ context: 'business', tag: 'thrills', weight: 1 }],
  '5:2': [{ context: 'business', tag: 'books', weight: 1 }],
  '5:3': [{ context: 'business', tag: 'footwear', weight: 2 }],
  '8:0': [{ context: 'dream-room', tag: 'night-in', weight: 1 }],
  '8:1': [{ context: 'dream-room', tag: 'art', weight: 2 }],
  '8:2': [{ context: 'dream-room', tag: 'music', weight: 1 }],
  '8:3': [{ context: 'dream-room', tag: 'baking', weight: 2 }],
  '9:0': [
    { context: 'sponsor-drop', tag: 'music', weight: 3 },
    { context: 'sponsor-drop', tag: 'headphones', weight: 3 },
  ],
  '9:1': [{ context: 'sponsor-drop', tag: 'wearable', weight: 3 }],
  '9:2': [
    { context: 'sponsor-drop', tag: 'photography', weight: 3 },
    { context: 'sponsor-drop', tag: 'camera', weight: 3 },
  ],
  '9:3': [{ context: 'sponsor-drop', tag: 'accessories', weight: 3 }],
  '11:0': [{ context: 'learn-skill', tag: 'music', weight: 2 }],
  '11:1': [{ context: 'learn-skill', tag: 'experiences', weight: 2 }],
  '11:2': [{ context: 'learn-skill', tag: 'art', weight: 2 }],
  '11:3': [{ context: 'learn-skill', tag: 'photography', weight: 1 }],
  '12:0': [{ context: 'airport-stop', tag: 'beauty-selfcare', weight: 3 }],
  '12:1': [{ context: 'airport-stop', tag: 'snacks', weight: 3 }],
  '12:2': [{ context: 'airport-stop', tag: 'books', weight: 3 }],
  '12:3': [{ context: 'airport-stop', tag: 'gadgets', weight: 3 }],
  '13:0': [
    { context: 'travel', tag: 'arcade', weight: 2 },
    { context: 'travel', tag: 'travel', weight: 1 },
  ],
  '13:1': [{ context: 'travel', tag: 'cosy', weight: 1 }],
  '13:2': [{ context: 'travel', tag: 'travel', weight: 1 }],
  '13:3': [
    { context: 'travel', tag: 'street-food', weight: 2 },
    { context: 'travel', tag: 'travel', weight: 2 },
  ],
  '14:0': [{ context: 'replace-first', tag: 'footwear', weight: 3 }],
  '14:1': [{ context: 'replace-first', tag: 'beauty-selfcare', weight: 3 }],
  '14:2': [{ context: 'replace-first', tag: 'audio', weight: 3 }],
  '14:3': [{ context: 'replace-first', tag: 'journaling', weight: 3 }],
  '17:0': [{ context: 'stadium', tag: 'concert', weight: 2 }],
  '17:1': [{ context: 'stadium', tag: 'experiences', weight: 2 }],
  '17:2': [{ context: 'stadium', tag: 'gaming', weight: 2 }],
  '17:3': [{ context: 'stadium', tag: 'night-in', weight: 1 }],
  '19:0': [
    { context: 'collect', tag: 'silver', weight: 2 },
    { context: 'collect', tag: 'jewellery', weight: 2 },
  ],
  '19:1': [{ context: 'collect', tag: 'cosy', weight: 2 }],
  '19:2': [{ context: 'collect', tag: 'books', weight: 2 }],
  '19:3': [{ context: 'collect', tag: 'footwear', weight: 1 }],
  '20:1': [{ context: 'food-plan', tag: 'food', weight: 2 }],
  '20:2': [{ context: 'food-plan', tag: 'baking', weight: 2 }],
  '20:3': [{ context: 'food-plan', tag: 'food', weight: 1 }],
  '21:0': [{ context: 'free-pass', tag: 'concert', weight: 3 }],
  '21:1': [{ context: 'free-pass', tag: 'night-in', weight: 3 }],
  '21:2': [{ context: 'free-pass', tag: 'gaming', weight: 3 }],
  '21:3': [{ context: 'free-pass', tag: 'experiences', weight: 3 }],
  '23:0': [{ context: 'quiet-flex', tag: 'diy-craft', weight: 3 }],
  '24:0': [{ context: 'mall', tag: 'accessories', weight: 2 }],
  '24:1': [{ context: 'mall', tag: 'stationery', weight: 2 }],
  '24:2': [{ context: 'mall', tag: 'fragrance', weight: 1 }],
  '24:3': [{ context: 'mall', tag: 'gadgets', weight: 2 }],
  '25:0': [
    { context: 'surprise-day', tag: 'photography', weight: 2 },
    { context: 'surprise-day', tag: 'outing', weight: 2 },
  ],
  '25:1': [{ context: 'surprise-day', tag: 'thrills', weight: 1 }],
  '25:2': [
    { context: 'surprise-day', tag: 'workshop', weight: 2 },
    { context: 'surprise-day', tag: 'creative', weight: 2 },
  ],
  '25:3': [
    { context: 'surprise-day', tag: 'night-in', weight: 2 },
    { context: 'surprise-day', tag: 'snacks', weight: 1 },
  ],
  '26:0': [
    { context: 'souvenir', tag: 'scrapbook', weight: 2 },
    { context: 'souvenir', tag: 'creative', weight: 1 },
  ],
  '26:1': [{ context: 'souvenir', tag: 'room-comfort', weight: 1 }],
  '26:2': [{ context: 'souvenir', tag: 'jewellery', weight: 2 }],
  '26:3': [{ context: 'souvenir', tag: 'memories', weight: 2 }],
  '28:0': [{ context: 'final-upgrade', tag: 'room-comfort', weight: 3 }],
  '28:1': [{ context: 'final-upgrade', tag: 'workspace', weight: 3 }],
  '28:2': [{ context: 'final-upgrade', tag: 'wardrobe', weight: 3 }],
  '28:3': [{ context: 'final-upgrade', tag: 'camera', weight: 3 }],
  '29:1': [{ context: 'day-100', tag: 'cosy', weight: 1 }],
  '29:2': [{ context: 'day-100', tag: 'experiences', weight: 1 }],
});

export function detectSignalConflicts(signals) {
  const conflicts = [];
  const tags = new Set(signals.map((s) => s.tag));

  if (tags.has('sweet') && tags.has('clean')) {
    conflicts.push(
      'Mixed sweet and clean fragrance clues appeared — avoid guessing a single signature perfume; a sampler or non-scented gift is safer.',
    );
  }
  if ((tags.has('night-in') || tags.has('room-comfort')) && tags.has('thrills')) {
    conflicts.push(
      'Choices mixed cosy homebody picks with high-energy thrill outings — keep outings flexible or pair a cosy item with an optional day out.',
    );
  }
  return conflicts;
}

/**
 * Quiz adapter: converts a replayed Broke Club v1 or v2 outcome into the normalized
 * intermediate evidence packet consumed by `recommendGifts`.
 */
export function buildQuizEvidence(outcome) {
  if (!outcome || !outcome.valid) {
    return {
      source: 'quiz',
      sourceVersion: 'unknown/0',
      signals: [],
      conflicts: [],
      answeredCount: 0,
    };
  }

  const isV2 = outcome.quizVersion === 2;
  const table = isV2 ? BROKE_CLUB_V2_SIGNALS : BROKE_CLUB_V1_SIGNALS;
  const signals = [];

  for (const step of outcome.steps) {
    const mapped = table[`${step.questionIndex}:${step.choiceIndex}`];
    if (!mapped) continue;
    const ref = `${String(step.round).padStart(2, '0')}${String(step.optionId || 'a').toUpperCase()}`;
    for (const sig of mapped) {
      signals.push({
        context: sig.context,
        ref,
        tag: sig.tag,
        weight: sig.weight,
        label: step.label,
        prompt: step.prompt,
        round: step.round,
        isCheapestInRound: Boolean(step.isCheapestInRound),
        isFreeRound: Boolean(step.isFreeRound),
      });
    }
  }

  return {
    source: 'quiz',
    sourceVersion: `${outcome.quizId}/${outcome.quizVersion}`,
    signals,
    conflicts: detectSignalConflicts(signals),
    answeredCount: outcome.answeredCount,
  };
}

/**
 * Future non-quiz adapter for reserved recipients (02-Gift-engine.md).
 * Kept behind interface/tests in v1 (UI remains quiz-only until validated).
 */
export function buildHostObservationEvidence(observations = []) {
  const safeObs = Array.isArray(observations) ? observations.slice(0, 3) : [];
  const signals = [];

  safeObs.forEach((obs, idx) => {
    if (!obs || !obs.tag || obs.tag === 'unsure') return;
    signals.push({
      context: obs.context || `observation-${idx + 1}`,
      ref: `OBS${idx + 1}`,
      tag: String(obs.tag).toLowerCase(),
      weight: Number.isFinite(obs.weight) ? Math.max(1, Math.min(3, obs.weight)) : 2,
      label: obs.label || `Giver observation: ${obs.tag}`,
      prompt: 'Observed directly by the giver (not from a quiz)',
      isGiverGuess: true,
    });
  });

  return {
    source: 'host_observation',
    sourceVersion: 'host-observation/1',
    signals,
    conflicts: detectSignalConflicts(signals),
    answeredCount: signals.length,
  };
}

function buildReasonText(item, matchedSignals, source) {
  const uniqueLabels = [];
  for (const sig of matchedSignals) {
    const lbl = sig.label || sig.tag;
    if (!uniqueLabels.includes(lbl)) uniqueLabels.push(lbl);
  }
  const topTwo = uniqueLabels.slice(0, 2);
  if (source === 'host_observation') {
    return `Based on your own observation (${topTwo.join(' & ')}) — labelled as your guess, not quiz answers.`;
  }
  if (topTwo.length >= 2) {
    return `They chose “${topTwo[0]}” and “${topTwo[1]}”.`;
  }
  if (topTwo.length === 1) {
    return `Tentative hint from choosing “${topTwo[0]}”.`;
  }
  return 'Matches preferences from their shared choices.';
}

function fitsHardBudget(catalogueItem, maxPaise) {
  if (maxPaise === null || maxPaise === undefined) return true;
  if (!Array.isArray(catalogueItem.priceRangePaise)) return false;
  const upperWithExtras =
    catalogueItem.priceRangePaise[1] + (catalogueItem.mandatoryExtrasPaise || 0);
  return upperWithExtras <= maxPaise;
}

/**
 * Score all eligible catalogue items against an evidence packet + constraints.
 * Pure, deterministic, counts each question/ref ONCE per distinct context per item.
 */
export function scoreCatalogueCandidates(
  evidencePacket,
  constraints = {},
  catalogue = GIFT_CATALOGUE,
) {
  const signals = Array.isArray(evidencePacket?.signals) ? evidencePacket.signals : [];
  const maxPaise =
    constraints.maxPaise !== undefined
      ? constraints.maxPaise
      : constraints.max !== undefined && constraints.max !== null
        ? rupeesToPaise(constraints.max)
        : null;
  const excludedSet = new Set(constraints.excludedIds || constraints.excluded || []);
  const conflicts =
    evidencePacket?.conflicts && evidencePacket.conflicts.length > 0
      ? evidencePacket.conflicts
      : detectSignalConflicts(signals);

  const scored = [];
  let matchedBeforeExclusions = 0;
  let matchedBeforeBudget = 0;

  for (const entry of catalogue) {
    const entryTags = new Set(entry.tags);

    // Group matching signals by distinct context; within each context take the strongest single ref weight.
    // Also guarantee each ref (question) is counted at most once for this item.
    const bestByContext = new Map();
    const seenRefs = new Set();

    for (const sig of signals) {
      if (!sig || sig.weight <= 0) continue;
      if (!entryTags.has(sig.tag) && sig.tag !== entry.category) continue;

      const ctxKey = sig.context || sig.ref || sig.tag;
      const prev = bestByContext.get(ctxKey);
      if (!prev || sig.weight > prev.weight) {
        bestByContext.set(ctxKey, sig);
      }
    }

    const dedupedSignals = [];
    for (const sig of bestByContext.values()) {
      const refKey = sig.ref || `${sig.context}:${sig.tag}`;
      if (seenRefs.has(refKey)) continue;
      seenRefs.add(refKey);
      dedupedSignals.push(sig);
    }

    if (dedupedSignals.length === 0) continue;

    const totalScore = dedupedSignals.reduce((sum, s) => sum + s.weight, 0);
    const distinctContexts = bestByContext.size;
    const maxSingleWeight = Math.max(...dedupedSignals.map((s) => s.weight));

    const isRepeated = distinctContexts >= 2 && totalScore >= 4;
    const isTentative = !isRepeated && (maxSingleWeight >= 3 || (distinctContexts >= 2 && totalScore >= 3));

    // Suppress purely speculative matches (e.g. one low-weight splurge or joke)
    if (!isRepeated && !isTentative) continue;

    // Special conflict safety: if sweet & clean scent conflict exists, never recommend a single-scent bottle
    if (
      conflicts.some((c) => /fragrance/i.test(c)) &&
      entry.tags.includes('signature-perfume')
    ) {
      continue;
    }

    matchedBeforeBudget += 1;
    if (!fitsHardBudget(entry, maxPaise)) continue;

    matchedBeforeExclusions += 1;
    if (excludedSet.has(entry.id)) continue;

    const confidence = isRepeated ? 'repeated' : 'tentative';
    const hasPrerequisiteRisk = entry.prerequisites && entry.prerequisites.length > 0;
    const compatibilityPenalty = hasPrerequisiteRisk ? 0.25 : 0;

    scored.push({
      id: entry.id,
      title: entry.title,
      category: entry.category,
      categoryName: CATEGORY_LABELS[entry.category] || entry.category,
      confidence,
      confidenceLabel: isRepeated ? 'Strong clue' : 'Tentative hint',
      score: totalScore,
      effectiveScore: totalScore - compatibilityPenalty,
      distinctContexts,
      priceRangePaise: entry.priceRangePaise,
      mandatoryExtrasPaise: entry.mandatoryExtrasPaise || 0,
      estimateDisplay: formatInrRange(entry.priceRangePaise, { isDiy: entry.isDiy }),
      isDiy: entry.isDiy,
      reason: buildReasonText(entry, dedupedSignals, evidencePacket?.source || 'quiz'),
      matchedSignals: dedupedSignals,
      personalTouch: entry.personalTouch,
      shortAction: entry.shortAction,
      checkBeforeBuying: entry.checkBeforeBuying,
      prerequisites: entry.prerequisites,
      verifiedUrl: entry.verifiedUrl,
    });
  }

  // Deterministic ranking: repeated before tentative, total score, distinct contexts, compatibility, stable ID
  scored.sort((a, b) => {
    if (a.confidence !== b.confidence) return a.confidence === 'repeated' ? -1 : 1;
    if (b.effectiveScore !== a.effectiveScore) return b.effectiveScore - a.effectiveScore;
    if (b.score !== a.score) return b.score - a.score;
    if (b.distinctContexts !== a.distinctContexts) return b.distinctContexts - a.distinctContexts;
    return a.id.localeCompare(b.id);
  });

  return {
    scored,
    matchedBeforeBudget,
    matchedBeforeExclusions,
    conflicts,
    maxPaise,
  };
}

export const MAX_RECOMMENDATIONS = 4;

/**
 * Main pure recommendation entry point (02-Gift-engine.md + 4-pick shortlist).
 * Picks up to 4 ideas: strongest first, then distinct categories when supported.
 * Never pads just to reach 4; never silently raises a hard budget cap.
 */
export function recommendGifts(
  evidencePacket,
  constraints = {},
  catalogue = GIFT_CATALOGUE,
) {
  const { scored, matchedBeforeBudget, matchedBeforeExclusions, conflicts, maxPaise } =
    scoreCatalogueCandidates(evidencePacket, constraints, catalogue);

  const selected = [];
  const usedCategories = new Set();

  // Restore the visible order after a single-slot replacement on another device.
  for (const id of constraints.shortlistIds || []) {
    if (selected.length >= MAX_RECOMMENDATIONS) break;
    const candidate = scored.find((item) => item.id === id);
    if (!candidate || selected.includes(candidate)) continue;
    selected.push(candidate);
    usedCategories.add(candidate.category);
  }

  // Pass 1: pick highest-ranked item per distinct category (up to 4)
  for (const candidate of scored) {
    if (selected.length >= MAX_RECOMMENDATIONS) break;
    if (usedCategories.has(candidate.category)) continue;
    selected.push(candidate);
    usedCategories.add(candidate.category);
  }

  // Pass 2: if strong/repeated categories have additional distinct eligible items (different ID/format)
  // and we still have fewer than 4 picks, fill up to MAX_RECOMMENDATIONS without inventing unsupported categories.
  if (selected.length < MAX_RECOMMENDATIONS) {
    const selectedIds = new Set(selected.map((s) => s.id));
    for (const candidate of scored) {
      if (selected.length >= MAX_RECOMMENDATIONS) break;
      if (selectedIds.has(candidate.id)) continue;
      if (candidate.confidence !== 'repeated') continue;
      selected.push(candidate);
      selectedIds.add(candidate.id);
    }
  }

  let status = 'empty';
  if (selected.length > 0) {
    status = selected[0].confidence === 'repeated' ? 'strong' : 'tentative';
  } else if (matchedBeforeExclusions > 0) {
    status = 'all_excluded';
  } else if (matchedBeforeBudget > 0 && maxPaise !== null) {
    status = 'budget_filtered';
  }

  return {
    rulesVersion: RECOMMENDATION_RULES_VERSION,
    catalogueVersion: CATALOGUE_VERSION,
    source: evidencePacket?.source || 'quiz',
    sourceVersion: evidencePacket?.sourceVersion || 'unknown/0',
    constraints: {
      currency: constraints.currency || CATALOGUE_CURRENCY,
      maxPaise,
      excludedIds: [...(constraints.excludedIds || constraints.excluded || [])],
    },
    status,
    primary: selected[0] || null,
    alternatives: selected.slice(1, MAX_RECOMMENDATIONS),
    picks: selected,
    allEligibleCount: scored.length,
    conflicts,
  };
}

/**
 * Single-slot replacement (01 & 02):
 * Excludes ONLY the rejected item ID and fills ONLY that slot with the next best eligible item
 * without changing any other visible pick.
 */
export function replaceGiftSlot(
  evidencePacket,
  currentPicks,
  slotIndex,
  constraints = {},
  catalogue = GIFT_CATALOGUE,
) {
  if (!Array.isArray(currentPicks) || slotIndex < 0 || slotIndex >= currentPicks.length) {
    return recommendGifts(evidencePacket, constraints, catalogue);
  }

  const rejected = currentPicks[slotIndex];
  const nextExcluded = Array.from(
    new Set([...(constraints.excludedIds || constraints.excluded || []), rejected.id]),
  );

  const { scored, matchedBeforeBudget, matchedBeforeExclusions, conflicts, maxPaise } =
    scoreCatalogueCandidates(
      evidencePacket,
      { ...constraints, excludedIds: nextExcluded },
      catalogue,
    );

  const keptIds = new Set(currentPicks.filter((_, idx) => idx !== slotIndex).map((p) => p.id));
  const keptCategories = new Set(
    currentPicks.filter((_, idx) => idx !== slotIndex).map((p) => p.category),
  );

  // Prefer an unused category first, then any unused eligible candidate
  const replacement =
    scored.find((c) => !keptIds.has(c.id) && !keptCategories.has(c.category)) ||
    scored.find((c) => !keptIds.has(c.id)) ||
    null;

  const nextPicks = [...currentPicks];
  if (replacement) {
    nextPicks[slotIndex] = replacement;
  } else {
    nextPicks.splice(slotIndex, 1);
  }

  let status = 'empty';
  if (nextPicks.length > 0) {
    status = nextPicks[0].confidence === 'repeated' ? 'strong' : 'tentative';
  } else if (matchedBeforeExclusions > 0) {
    status = 'all_excluded';
  } else if (matchedBeforeBudget > 0 && maxPaise !== null) {
    status = 'budget_filtered';
  }

  return {
    rulesVersion: RECOMMENDATION_RULES_VERSION,
    catalogueVersion: CATALOGUE_VERSION,
    source: evidencePacket?.source || 'quiz',
    sourceVersion: evidencePacket?.sourceVersion || 'unknown/0',
    constraints: {
      currency: constraints.currency || CATALOGUE_CURRENCY,
      maxPaise,
      excludedIds: nextExcluded,
    },
    status,
    primary: nextPicks[0] || null,
    alternatives: nextPicks.slice(1, MAX_RECOMMENDATIONS),
    picks: nextPicks,
    replacedId: rejected.id,
    replacement,
    allEligibleCount: scored.length,
    conflicts,
  };
}
