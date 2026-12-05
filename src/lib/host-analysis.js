// Host-only gift clue analysis for Broke Club v1.
// NEVER import this module from player-facing routes (/ or /play.html).

import { QUIZ_ID, QUIZ_VERSION, replayRun } from './broke-club-v1.js';

export const ANALYSIS_VERSION = 2;

const CATEGORIES = Object.freeze({
  music: {
    id: 'music',
    name: 'Music',
    ideas: [
      'A vinyl-style custom playlist print or framed lyric art of an artist they actually listen to',
      'Concert or live-show tickets together if a favourite act is touring nearby',
      'A thoughtful audio accessory (protective case, cable organiser, or stand) rather than guessing headphones blindly',
    ],
    whatToCheck: 'Check their favourite artists/genres and whether they already own good headphones or earbuds.',
  },
  photography: {
    id: 'photography',
    name: 'Photography & memories',
    ideas: [
      'A printed mini photo album or curated scrapbook of shared memories',
      'Film packs, photo sleeves, or a compact strap if they already shoot instant or digital photos',
      'A portable phone lens or mini photo printer if they mostly take pictures on their phone',
    ],
    whatToCheck: 'Check whether they already own a camera (and need film/accessories) or prefer capturing moments on their phone.',
  },
  creative: {
    id: 'creative',
    name: 'Creative time',
    ideas: [
      'A quality sketchbook or dotted journal paired with fineliners or brush pens',
      'A hands-on pottery, painting, or craft workshop session you can do together',
      'Curated stationery, wax-seal/sticker sets, or desk craft supplies in colours they like',
    ],
    whatToCheck: 'Check which medium they actually dabble in right now (drawing, journaling, crafts) so you do not duplicate supplies.',
  },
  cosy: {
    id: 'cosy',
    name: 'Cosy evenings',
    ideas: [
      'A soft throw blanket, plush cushion, or warm ambient lamp for their room',
      'A special-edition book from an author or genre they already love, plus a bookmark or reading light',
      'A curated movie-night or reading-nook care package with snacks and tea/hot chocolate',
    ],
    whatToCheck: 'Check what they are currently reading or watching so you avoid books they already own.',
  },
  gaming: {
    id: 'gaming',
    name: 'Gaming',
    ideas: [
      'A desk mat, controller stand, or thumb-grip set in a colour they actually like',
      'An arcade outing or co-op game night together',
      'A platform gift card or expansion for a game they already play',
    ],
    whatToCheck: 'Check which platform they play on (mobile, PC, console) before picking any game or accessory.',
  },
  style: {
    id: 'style',
    name: 'Personal style & self-care',
    ideas: [
      'A minimal piece of silver jewellery, charm bracelet, or everyday crossbody/tote bag',
      'A skincare, lip-care, or fragrance discovery set from brands they already trust',
      'Clean sneaker-care accessories or an everyday piece matching their colour palette',
    ],
    whatToCheck: 'Check sizing, metal preference (silver vs gold), skin sensitivities, and what they already wear daily.',
  },
  food: {
    id: 'food',
    name: 'Food & treats',
    ideas: [
      'A curated snack box or gourmet dessert trail from local spots they have wanted to try',
      'A hands-on baking or pastry class together',
      'Specialty coffee, matcha, hot chocolate, or artisanal ingredients for cosy nights in',
    ],
    whatToCheck: 'Check allergies, dietary preferences, and whether they prefer eating out or making treats at home.',
  },
  experiences: {
    id: 'experiences',
    name: 'Experiences & outings',
    ideas: [
      'Plan a surprise day out tailored to their pace (picnic, arcade, workshop, or scenic trip)',
      'A shared outing voucher you redeem together so there is no awkward planning pressure',
      'Travel-friendly accessories (compact organiser, pouch, or luggage tag) if a trip is coming up',
    ],
    whatToCheck: 'Check their energy level and schedule — an introverted sibling may prefer a low-key 1-on-1 outing over a crowded event.',
  },
  tech: {
    id: 'tech',
    name: 'Tech & desk setup',
    ideas: [
      'A clean desk upgrade (wrist rest, laptop stand, ambient light bar, or cable organiser)',
      'Everyday carry tech accessories (compact power bank, sleek pouch, or MagSafe/phone stand)',
      'A custom keycap set or desk mat matching their favourite colour',
    ],
    whatToCheck: 'Check their device ecosystem (iOS/Android, laptop model) and current desk setup before buying hardware.',
  },
});

// Explicit per-(questionIndex, choiceIndex) clue mappings for broke-club v1.
// Roast-only rounds (Q0 screenshot/island/supercar, Q3, Q7, Q10, Q15, Q22, Q27) intentionally carry 0 weight.
// Complaints (Q18) and style/flex context (Q6, Q16, Q23) are tracked separately so complaints are never misread as hobbies.
const OPTION_SIGNALS = Object.freeze({
  '0:2': [{ category: 'food', weight: 1, context: 'first-splurge' }], // Order a feast (low-cost)
  '1:0': [{ category: 'experiences', weight: 1, context: 'living-vibe' }], // Beach villa
  '1:1': [{ category: 'cosy', weight: 1, context: 'living-vibe' }], // Garden cottage
  '2:0': [{ category: 'cosy', weight: 1, context: 'room-vibe' }], // Galaxy ceiling
  '2:1': [{ category: 'cosy', weight: 2, context: 'room-comfort' }], // Giant plush pile
  '2:2': [{ category: 'gaming', weight: 2, context: 'room-setup' }], // Gaming den
  '2:3': [{ category: 'cosy', weight: 2, context: 'reading' }], // Window reading nook
  '4:0': [{ category: 'music', weight: 3, context: 'daily-habit' }], // Music cut off (FREE)
  '4:1': [{ category: 'photography', weight: 3, context: 'daily-habit' }], // Lost the shot (FREE)
  '4:2': [{ category: 'gaming', weight: 3, context: 'daily-habit' }], // Lost my streak (FREE)
  '5:0': [
    { category: 'cosy', weight: 1, context: 'hangout' },
    { category: 'food', weight: 1, context: 'cafe' },
  ], // Cat café
  '5:1': [{ category: 'experiences', weight: 2, context: 'thrills' }], // Theme park
  '5:2': [{ category: 'cosy', weight: 1, context: 'books' }], // Bookshop (cheapest in round)
  '5:3': [{ category: 'style', weight: 2, context: 'footwear' }], // Sneaker store
  '8:0': [{ category: 'cosy', weight: 1, context: 'entertainment' }], // Private cinema
  '8:1': [{ category: 'creative', weight: 2, context: 'making' }], // Art studio
  '8:2': [{ category: 'music', weight: 1, context: 'singing' }], // Karaoke lounge (cheapest in round)
  '8:3': [{ category: 'food', weight: 2, context: 'baking' }], // Baking lab
  '9:0': [{ category: 'music', weight: 3, context: 'audio-gear' }], // Noise cancelling headphones (FREE)
  '9:1': [{ category: 'tech', weight: 3, context: 'wearable' }], // Smartwatch (FREE)
  '9:2': [{ category: 'photography', weight: 3, context: 'camera-gear' }], // Instant camera (FREE)
  '9:3': [{ category: 'style', weight: 3, context: 'accessories' }], // Crossbody bag (FREE)
  '11:0': [{ category: 'music', weight: 2, context: 'learning' }], // Guitar
  '11:1': [{ category: 'experiences', weight: 2, context: 'outdoor-skill' }], // Surfing
  '11:2': [{ category: 'creative', weight: 2, context: 'learning' }], // Illustration
  '11:3': [{ category: 'photography', weight: 1, context: 'video-craft' }], // Filmmaking (cheapest in round)
  '12:0': [{ category: 'style', weight: 3, context: 'beauty-selfcare' }], // Beauty aisle (FREE)
  '12:1': [{ category: 'food', weight: 3, context: 'snacks' }], // Snack counter (FREE)
  '12:2': [{ category: 'cosy', weight: 3, context: 'books' }], // Bookshop (FREE)
  '12:3': [{ category: 'tech', weight: 3, context: 'gadgets' }], // Tech store (FREE)
  '13:0': [
    { category: 'gaming', weight: 2, context: 'travel' },
    { category: 'experiences', weight: 1, context: 'travel' },
  ], // Tokyo arcades
  '13:1': [{ category: 'cosy', weight: 1, context: 'travel' }], // Mountain cabin (cheapest in round)
  '13:2': [{ category: 'experiences', weight: 2, context: 'travel' }], // Private yacht
  '13:3': [
    { category: 'experiences', weight: 2, context: 'travel' },
    { category: 'food', weight: 1, context: 'street-food' },
  ], // Seoul night markets
  '14:0': [{ category: 'style', weight: 3, context: 'footwear' }], // Favourite shoes (FREE)
  '14:1': [{ category: 'style', weight: 3, context: 'beauty-selfcare' }], // Skincare kit (FREE)
  '14:2': [{ category: 'music', weight: 3, context: 'audio-gear' }], // Earbuds (FREE)
  '14:3': [{ category: 'creative', weight: 3, context: 'journaling' }], // Journal and pens (FREE)
  '17:0': [{ category: 'music', weight: 2, context: 'live-events' }], // K-pop concert
  '17:1': [{ category: 'experiences', weight: 2, context: 'sports-live' }], // Cricket final
  '17:2': [{ category: 'gaming', weight: 2, context: 'live-events' }], // Esports tournament
  '17:3': [{ category: 'cosy', weight: 1, context: 'movies' }], // Movie marathon (cheapest in round)
  '19:0': [{ category: 'style', weight: 2, context: 'jewellery' }], // Silver jewellery
  '19:1': [{ category: 'cosy', weight: 2, context: 'collectibles' }], // Tiny figurines
  '19:2': [{ category: 'cosy', weight: 2, context: 'books' }], // Special editions
  '19:3': [{ category: 'style', weight: 1, context: 'footwear' }], // Rare sneakers (cheapest in round)
  '20:1': [{ category: 'food', weight: 2, context: 'dining' }], // Fly in a chef
  '20:2': [{ category: 'food', weight: 2, context: 'baking' }], // Learn pastry
  '20:3': [{ category: 'food', weight: 1, context: 'comfort-food' }], // Buy a pizza chain
  '21:0': [{ category: 'music', weight: 3, context: 'live-events' }], // Concerts (FREE)
  '21:1': [{ category: 'cosy', weight: 3, context: 'watching' }], // Streaming (FREE)
  '21:2': [{ category: 'gaming', weight: 3, context: 'playing' }], // Games (FREE)
  '21:3': [{ category: 'experiences', weight: 3, context: 'outings' }], // Adventures (FREE)
  '23:0': [{ category: 'creative', weight: 3, context: 'diy-craft' }], // Made it myself (FREE)
  '24:0': [{ category: 'style', weight: 2, context: 'accessories' }], // Bags
  '24:1': [{ category: 'creative', weight: 2, context: 'stationery' }], // Stationery
  '24:2': [{ category: 'style', weight: 1, context: 'beauty-selfcare' }], // Fragrances (cheapest in round)
  '24:3': [{ category: 'tech', weight: 2, context: 'gadgets' }], // Gadgets
  '25:0': [
    { category: 'photography', weight: 2, context: 'outing' },
    { category: 'experiences', weight: 2, context: 'outing' },
  ], // Picnic and photos
  '25:1': [{ category: 'experiences', weight: 1, context: 'thrills' }], // Go-kart race (cheapest in round)
  '25:2': [
    { category: 'creative', weight: 2, context: 'workshop' },
    { category: 'experiences', weight: 1, context: 'workshop' },
  ], // Pottery workshop
  '25:3': [
    { category: 'cosy', weight: 2, context: 'night-in' },
    { category: 'food', weight: 1, context: 'snacks' },
  ], // Snacks and a series
  '26:0': [
    { category: 'photography', weight: 1, context: 'memories' },
    { category: 'creative', weight: 1, context: 'keepsake' },
  ], // Scrapbook (cheapest in round)
  '26:1': [{ category: 'cosy', weight: 1, context: 'room-decor' }], // Custom neon sign
  '26:2': [{ category: 'style', weight: 2, context: 'jewellery' }], // Engraved bracelet
  '26:3': [{ category: 'photography', weight: 2, context: 'video-memories' }], // Video diary
  '28:0': [{ category: 'cosy', weight: 3, context: 'room-comfort' }], // Cosier bed (FREE)
  '28:1': [{ category: 'tech', weight: 3, context: 'workspace' }], // Better desk setup (FREE)
  '28:2': [{ category: 'style', weight: 3, context: 'wardrobe' }], // Dream wardrobe (FREE)
  '28:3': [{ category: 'photography', weight: 3, context: 'camera-gear' }], // Camera kit (FREE)
  '29:1': [
    { category: 'food', weight: 1, context: 'celebration' },
    { category: 'cosy', weight: 1, context: 'low-key' },
  ], // Cake at home (cheapest in round)
  '29:2': [{ category: 'experiences', weight: 1, context: 'celebration' }], // Rooftop party
});

const PRACTICAL_ANNOYANCES = Object.freeze({
  0: {
    label: '🔋 Dead batteries',
    suggestion: 'Practical hint (not a hobby): a compact fast-charging power bank or extra braided cable could solve a real annoyance.',
  },
  1: {
    label: '🪮 Bad hair days',
    suggestion: 'Practical hint (not a hobby): a gentle hair-care upgrade (silk scrunchie, claw clip, or leave-in they already like) might be useful.',
  },
  2: {
    label: '🧹 Messy desk',
    suggestion: 'Practical hint (not a hobby): a minimalist desk tray, cable clip, or desktop organiser could be a thoughtful practical add-on.',
  },
  3: {
    label: '🔊 Noisy neighbours',
    suggestion: 'Practical hint (not a hobby): quiet-comfort gear (soft earplugs or noise-reducing audio) may be appreciated.',
  },
});

const FLEX_VIBE_NOTES = Object.freeze({
  0: 'Values handmade / DIY effort ("Made it myself").',
  1: 'Likes rare or one-of-a-kind pieces ("Only one exists").',
  2: 'Appreciates practical value over flashy spending ("Got it half price").',
  3: 'Responds strongly to personal, thoughtful touches ("Someone remembered").',
});

function buildCompetingExplanation(evidence) {
  const allCheapest = evidence.every((e) => e.isCheapestInRound);
  const anyCheapest = evidence.some((e) => e.isCheapestInRound);
  const freeCount = evidence.filter((e) => e.isFreeRound).length;

  if (allCheapest) {
    return 'Every choice supporting this clue was the cheapest option in its round — they may have been playing to protect their ₹100 Cr balance.';
  }
  if (freeCount >= 2) {
    return 'Multiple choices came from free rounds with no cash penalty, though humour or curiosity can still shape fictional answers.';
  }
  if (anyCheapest) {
    return 'Includes at least one cheapest-in-round choice, which could reflect saving cash rather than strong preference.';
  }
  return 'A fictional purchase can reflect strategy, humour, or curiosity — treat this as a conversation clue rather than a certainty.';
}

export function analyzeSubmission(answersOrOutcome) {
  const outcome =
    Array.isArray(answersOrOutcome) ? replayRun(answersOrOutcome) : answersOrOutcome;

  if (!outcome || !outcome.valid) {
    return {
      analysisVersion: ANALYSIS_VERSION,
      quizId: QUIZ_ID,
      quizVersion: QUIZ_VERSION,
      valid: false,
      strongClues: [],
      isolatedHints: [],
      practicalNotes: [],
      vibeNotes: [],
      hasStrongEvidence: false,
      hasAnyEvidence: false,
      evidenceNote: 'Cannot analyse an invalid or incomplete run.',
    };
  }

  const buckets = new Map();
  const practicalNotes = [];
  const vibeNotes = [];

  for (const step of outcome.steps) {
    // Separate practical complaints (Q18) from hobby enthusiasm
    if (step.questionIndex === 18) {
      const note = PRACTICAL_ANNOYANCES[step.choiceIndex];
      if (note) {
        practicalNotes.push({
          round: step.round,
          prompt: step.prompt,
          label: step.label,
          suggestion: note.suggestion,
        });
      }
      continue;
    }

    // Separate aesthetic/colour/flex context notes
    if (step.questionIndex === 6) {
      vibeNotes.push({
        round: step.round,
        topic: 'Style vibe',
        label: step.label,
        detail: `Picked ${step.label} for their film-crew uniform (${step.costFormatted}).`,
      });
    } else if (step.questionIndex === 16) {
      vibeNotes.push({
        round: step.round,
        topic: 'Colour palette',
        label: step.label,
        detail: `Picked ${step.label} for their private jet (free round — useful colour cue).`,
      });
    } else if (step.questionIndex === 23) {
      vibeNotes.push({
        round: step.round,
        topic: 'Gift sensibility',
        label: step.label,
        detail: FLEX_VIBE_NOTES[step.choiceIndex],
      });
    }

    const signals = OPTION_SIGNALS[`${step.questionIndex}:${step.choiceIndex}`];
    if (!signals) continue;

    // Count each question at most once per category
    const seenCategoriesForStep = new Set();
    for (const sig of signals) {
      if (seenCategoriesForStep.has(sig.category)) continue;
      seenCategoriesForStep.add(sig.category);

      if (!buckets.has(sig.category)) {
        buckets.set(sig.category, {
          category: CATEGORIES[sig.category],
          score: 0,
          contexts: new Set(),
          evidence: [],
        });
      }
      const bucket = buckets.get(sig.category);
      bucket.score += sig.weight;
      bucket.contexts.add(sig.context);
      bucket.evidence.push({
        round: step.round,
        day: step.day,
        prompt: step.prompt,
        label: step.label,
        cost: step.cost,
        costFormatted: step.costFormatted,
        isFreeRound: step.isFreeRound,
        isCheapestInRound: step.isCheapestInRound,
        weight: sig.weight,
        context: sig.context,
      });
    }
  }

  const allClues = Array.from(buckets.values())
    .map((b) => {
      const distinctContexts = b.contexts.size;
      const freeHits = b.evidence.filter((e) => e.isFreeRound).length;
      const evidenceCount = b.evidence.length;
      const isStrong = distinctContexts >= 2;
      return {
        id: b.category.id,
        name: b.category.name,
        score: b.score,
        evidenceCount,
        distinctContexts,
        freeHits,
        isStrong,
        evidence: b.evidence,
        whyItFits:
          distinctContexts >= 2
            ? `Showed up across ${distinctContexts} different situations (${evidenceCount} choice${evidenceCount === 1 ? '' : 's'}${freeHits ? `, including ${freeHits} free preference round${freeHits === 1 ? '' : 's'}` : ''}).`
            : `Single hint from round ${b.evidence[0].round} (${b.evidence[0].isFreeRound ? 'free preference round' : b.evidence[0].costFormatted}).`,
        competingExplanation: buildCompetingExplanation(b.evidence),
        whatToCheck: b.category.whatToCheck,
        ideas: b.category.ideas,
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.distinctContexts !== a.distinctContexts) return b.distinctContexts - a.distinctContexts;
      if (b.evidenceCount !== a.evidenceCount) return b.evidenceCount - a.evidenceCount;
      return a.name.localeCompare(b.name);
    });

  const strongClues = allClues.filter((c) => c.isStrong).slice(0, 3);
  const isolatedHints = allClues.filter((c) => !c.isStrong).slice(0, 4);
  const hasStrongEvidence = strongClues.length > 0;
  const hasAnyEvidence = strongClues.length > 0 || isolatedHints.length > 0;

  let evidenceNote;
  if (hasStrongEvidence) {
    evidenceNote = `Based on ${outcome.answeredCount} of 30 decisions. Strong clues appeared across at least two different rounds; skipped rounds from early bankruptcy do not mean dislike.`;
  } else if (isolatedHints.length > 0) {
    evidenceNote = `Thin evidence: only single-round hints appeared across ${outcome.answeredCount} decisions. Use the itemised receipt and your own knowledge before deciding.`;
  } else {
    evidenceNote = `No clear gift clues surfaced from these ${outcome.answeredCount} decisions (mostly joke, roast, or cash-saving picks). Check the itemised receipt below or try another round later.`;
  }

  return {
    analysisVersion: ANALYSIS_VERSION,
    quizId: QUIZ_ID,
    quizVersion: QUIZ_VERSION,
    valid: true,
    strongClues,
    isolatedHints,
    practicalNotes,
    vibeNotes,
    hasStrongEvidence,
    hasAnyEvidence,
    evidenceNote,
  };
}
