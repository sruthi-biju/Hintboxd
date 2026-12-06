// Broke Club v2 — 15-question USD ($10,000,000) empathetic visual edition.
// Pure standalone quiz engine (zero emojis, global English).

export const QUIZ_ID = 'broke-club';
export const QUIZ_VERSION = 2;
export const STARTING_CASH = 10_000_000; // exact USD dollars ($10M)
export const TOTAL_QUESTIONS = 15;
export const MAX_QUESTIONS = 20;

const OPTION_IDS = Object.freeze(['a', 'b', 'c', 'd']);

const RAW_QUESTIONS = [
  {
    id: 'q01',
    prompt: 'Your bank app suddenly shows $10,000,000. What is your very first move?',
    options: [
      { text: 'Screenshot it quietly over coffee', cost: 50_000, aura: 15, image: '/quiz-art/calm-coffee.jpg' },
      { text: 'Buy a private tropical island', cost: 4_000_000, aura: 20, image: '/quiz-art/tropical-island.jpg' },
      { text: 'Order an absurd gourmet feast', cost: 100_000, aura: 15, image: '/quiz-art/gourmet-feast.jpg' },
      { text: 'Rent a supercar convoy for the drama', cost: 2_500_000, aura: -20, image: '/quiz-art/supercar.jpg' },
    ],
  },
  {
    id: 'q02',
    prompt: 'Time to upgrade where you live. Pick your dream headquarters.',
    options: [
      { text: 'Sunlit oceanfront villa', cost: 3_000_000, aura: 20, image: '/quiz-art/beach-villa.jpg' },
      { text: 'Ivy-covered garden cottage', cost: 1_200_000, aura: 25, image: '/quiz-art/garden-cottage.jpg' },
      { text: 'Glass-walled city penthouse', cost: 3_000_000, aura: 10, image: '/quiz-art/city-penthouse.jpg' },
      { text: 'Same space, just way cosier', cost: 100_000, aura: 20, image: '/quiz-art/cosy-bedroom.jpg' },
    ],
  },
  {
    id: 'q03',
    prompt: 'Your phone hits 2% battery. Pay for an instant rescue — what hurts most to lose?',
    options: [
      { text: 'My playlist cutting off mid-song', cost: 50_000, aura: 15, image: '/quiz-art/music-headphones.jpg' },
      { text: 'Missing the golden-hour photo', cost: 50_000, aura: 20, image: '/quiz-art/instant-camera.jpg' },
      { text: 'Losing my daily game streak', cost: 50_000, aura: -10, image: '/quiz-art/gaming-neon.jpg' },
      { text: 'Getting cut off mid-group-chat drama', cost: 50_000, aura: -15, image: '/quiz-art/cafe-chat.jpg' },
    ],
  },
  {
    id: 'q04',
    prompt: 'A documentary crew follows your week. Book a stylist for your signature aesthetic.',
    options: [
      { text: 'Sleek all-black minimalist', cost: 150_000, aura: 25, image: '/quiz-art/all-black-style.jpg' },
      { text: 'Relaxed oversized streetwear', cost: 150_000, aura: 20, image: '/quiz-art/streetwear.jpg' },
      { text: 'Soft pastels & warm knits', cost: 150_000, aura: 20, image: '/quiz-art/pastel-knits.jpg' },
      { text: 'Full red-carpet main character', cost: 150_000, aura: -10, image: '/quiz-art/red-carpet.jpg' },
    ],
  },
  {
    id: 'q05',
    prompt: 'Your one free sponsor drop arrives at your doorstep today. Pick yours.',
    options: [
      { text: 'Studio noise-cancelling headphones', cost: 0, aura: 20, image: '/quiz-art/music-headphones.jpg' },
      { text: 'Sleek smartwatch & tech kit', cost: 0, aura: 15, image: '/quiz-art/smartwatch-tech.jpg' },
      { text: 'Vintage instant film camera', cost: 0, aura: 25, image: '/quiz-art/instant-camera.jpg' },
      { text: 'Structured everyday crossbody bag', cost: 0, aura: 20, image: '/quiz-art/designer-bag.jpg' },
    ],
  },
  {
    id: 'q06',
    prompt: 'Buy one business you would genuinely hang out at every single week.',
    options: [
      { text: 'Cozy cat cafe & bakery', cost: 800_000, aura: 30, image: '/quiz-art/cat-cafe.jpg' },
      { text: 'Private neon theme park', cost: 4_500_000, aura: -15, image: '/quiz-art/theme-park.jpg' },
      { text: 'Hidden indie bookshop', cost: 600_000, aura: 25, image: '/quiz-art/indie-bookshop.jpg' },
      { text: 'Limited-edition sneaker & fashion loft', cost: 2_800_000, aura: 10, image: '/quiz-art/sneaker-loft.jpg' },
    ],
  },
  {
    id: 'q07',
    prompt: 'Add one wildly unnecessary dream room to your place.',
    options: [
      { text: 'Velvet private cinema', cost: 400_000, aura: 20, image: '/quiz-art/private-cinema.jpg' },
      { text: 'Sunlit art & pottery studio', cost: 250_000, aura: 30, image: '/quiz-art/art-studio.jpg' },
      { text: 'Midnight vinyl & karaoke lounge', cost: 350_000, aura: 25, image: '/quiz-art/vinyl-lounge.jpg' },
      { text: 'Dream pastry & baking lab', cost: 300_000, aura: 25, image: '/quiz-art/baking-lab.jpg' },
    ],
  },
  {
    id: 'q08',
    prompt: 'You have 20 minutes before boarding a flight. Where do you do a mini shopping spree?',
    options: [
      { text: 'Skincare & fragrance boutique', cost: 25_000, aura: 15, image: '/quiz-art/skincare-beauty.jpg' },
      { text: 'Gourmet snack & coffee bar', cost: 25_000, aura: 10, image: '/quiz-art/snack-coffee.jpg' },
      { text: 'Airport bookshop & stationery wall', cost: 25_000, aura: 25, image: '/quiz-art/stationery-books.jpg' },
      { text: 'Gadget & tech accessories store', cost: 25_000, aura: 15, image: '/quiz-art/desk-setup.jpg' },
    ],
  },
  {
    id: 'q09',
    prompt: 'Commission a custom paint finish for your dream weekend car.',
    options: [
      { text: 'Soft blush rose', cost: 250_000, aura: 20, image: '/quiz-art/blush-pink.jpg' },
      { text: 'Brushed silver chrome', cost: 250_000, aura: 20, image: '/quiz-art/silver-chrome.jpg' },
      { text: 'Deep forest green', cost: 250_000, aura: 25, image: '/quiz-art/forest-green.jpg' },
      { text: 'Matte midnight black', cost: 250_000, aura: 25, image: '/quiz-art/midnight-black.jpg' },
    ],
  },
  {
    id: 'q10',
    prompt: 'Spin the globe and book a spontaneous getaway tonight.',
    options: [
      { text: 'Tokyo neon arcades & street culture', cost: 650_000, aura: 25, image: '/quiz-art/tokyo-arcades.jpg' },
      { text: 'Misty mountain cabin with a fireplace', cost: 450_000, aura: 25, image: '/quiz-art/mountain-cabin.jpg' },
      { text: 'Private Mediterranean yacht week', cost: 3_500_000, aura: -15, image: '/quiz-art/yacht.jpg' },
      { text: 'Seoul night markets & street food', cost: 550_000, aura: 30, image: '/quiz-art/seoul-market.jpg' },
    ],
  },
  {
    id: 'q11',
    prompt: 'Pay a luxury concierge to eliminate one tiny everyday annoyance forever.',
    options: [
      { text: 'Phone battery always dying', cost: 100_000, aura: 15, image: '/quiz-art/phone-battery.jpg' },
      { text: 'Uncooperative bad hair days', cost: 100_000, aura: 15, image: '/quiz-art/hair-care.jpg' },
      { text: 'Cluttered, tangled desk', cost: 100_000, aura: 20, image: '/quiz-art/messy-desk.jpg' },
      { text: 'Loud, noisy surroundings', cost: 100_000, aura: 20, image: '/quiz-art/noisy-street.jpg' },
    ],
  },
  {
    id: 'q12',
    prompt: 'Your luggage vanishes at the airport. What do you replace first with VIP delivery?',
    options: [
      { text: 'My favourite jewellery or shoes', cost: 75_000, aura: 15, image: '/quiz-art/jewellery-style.jpg' },
      { text: 'Skincare & fragrance essentials', cost: 75_000, aura: 20, image: '/quiz-art/skincare-beauty.jpg' },
      { text: 'My everyday headphones or earbuds', cost: 75_000, aura: 20, image: '/quiz-art/music-headphones.jpg' },
      { text: 'My journal and favourite pens', cost: 75_000, aura: 25, image: '/quiz-art/journal-pens.jpg' },
    ],
  },
  {
    id: 'q13',
    prompt: 'Fund one quiet flex that secretly makes you happiest.',
    options: [
      { text: '“I made this myself”', cost: 50_000, aura: 30, image: '/quiz-art/art-studio.jpg' },
      { text: '“Only one of these exists”', cost: 50_000, aura: 25, image: '/quiz-art/jewellery-style.jpg' },
      { text: '“Got it half price, still top quality”', cost: 50_000, aura: 20, image: '/quiz-art/designer-bag.jpg' },
      { text: '“Someone remembered I mentioned this”', cost: 50_000, aura: 35, image: '/quiz-art/scrapbook-memories.jpg' },
    ],
  },
  {
    id: 'q14',
    prompt: 'Your closest friend plans a surprise Saturday for you. Pick the vibe.',
    options: [
      { text: 'Golden-hour picnic & film photos', cost: 150_000, aura: 30, image: '/quiz-art/picnic-photos.jpg' },
      { text: 'High-speed go-kart tournament', cost: 200_000, aura: 20, image: '/quiz-art/gokart-race.jpg' },
      { text: 'Hands-on pottery & craft workshop', cost: 180_000, aura: 30, image: '/quiz-art/pottery-workshop.jpg' },
      { text: 'Giant snack spread & movie marathon', cost: 80_000, aura: 20, image: '/quiz-art/movie-snacks.jpg' },
    ],
  },
  {
    id: 'q15',
    prompt: 'One final splurge upgrade before the doors close.',
    options: [
      { text: 'Cloud-level cosy bedroom setup', cost: 200_000, aura: 20, image: '/quiz-art/cosy-bedroom.jpg' },
      { text: 'Dream minimalist desk & monitor setup', cost: 200_000, aura: 20, image: '/quiz-art/desk-setup.jpg' },
      { text: 'Curated timeless wardrobe & bags', cost: 200_000, aura: 20, image: '/quiz-art/streetwear.jpg' },
      { text: 'Film camera & memory-making kit', cost: 200_000, aura: 25, image: '/quiz-art/instant-camera.jpg' },
    ],
  },
];

export function formatMoney(dollars) {
  if (!Number.isFinite(dollars) || dollars === 0) return '$0';
  const sign = dollars < 0 ? '−' : '';
  const abs = Math.abs(dollars);
  if (abs >= 1_000_000) {
    const m = +(abs / 1_000_000).toFixed(2);
    return `${sign}$${m}M`;
  }
  if (abs >= 100_000 && abs % 1_000 === 0) {
    return `${sign}$${abs / 1_000}K`;
  }
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

export const QUESTIONS = Object.freeze(
  RAW_QUESTIONS.map((q, index) => {
    const prices = Object.freeze(q.options.map((o) => o.cost));
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const isFreeRound = maxPrice === 0;
    const isEqualCost = minPrice === maxPrice;
    const options = Object.freeze(
      q.options.map((opt, optIndex) =>
        Object.freeze({
          index: optIndex,
          id: OPTION_IDS[optIndex],
          label: opt.text,
          text: opt.text,
          cost: opt.cost,
          aura: opt.aura,
          image: opt.image,
          isCheapestInRound: !isEqualCost && opt.cost === minPrice,
        }),
      ),
    );
    return Object.freeze({
      index,
      id: q.id,
      day: 1 + Math.round((index * 99) / (TOTAL_QUESTIONS - 1)),
      prompt: q.prompt,
      prices,
      isFreeRound,
      isEqualCost,
      options,
    });
  }),
);

export const VERDICT_OPTIONS = Object.freeze([
  Object.freeze({
    id: 'overdraft',
    verdict: 'Overdraft Main Character',
    image: '/quiz-art/verdict-broke.jpg',
  }),
  Object.freeze({
    id: 'exact-zero',
    verdict: 'Exact-$0 Speedrun Legend',
    image: '/quiz-art/verdict-broke.jpg',
  }),
  Object.freeze({
    id: 'brunch-edge',
    verdict: 'One Fancy Brunch From Bankruptcy',
    image: '/quiz-art/verdict-brunch.jpg',
  }),
  Object.freeze({
    id: 'supervised',
    verdict: 'Rich With Light Supervision',
    image: '/quiz-art/verdict-supervised.jpg',
  }),
  Object.freeze({
    id: 'mastermind',
    verdict: 'Suspiciously Responsible Millionaire',
    image: '/quiz-art/verdict-minister.jpg',
  }),
]);

export function getVerdictMeta(cash) {
  if (cash < 0) return VERDICT_OPTIONS[0];
  if (cash === 0) return VERDICT_OPTIONS[1];
  if (cash <= 3_000_000) return VERDICT_OPTIONS[2];
  if (cash <= 7_000_000) return VERDICT_OPTIONS[3];
  return VERDICT_OPTIONS[4];
}

function buildPersonalityParagraph({ cash, aura, verdictId, steps }) {
  const vibeNote =
    aura >= 260
      ? 'Your effortless taste carried you through every room — people genuinely trust your recommendations even when your budget gets dramatic.'
      : aura >= 140
        ? 'You strike an easygoing balance between playful indulgence and grounded charm, picking things that actually feel like you instead of flexing for strangers.'
        : 'You lean unapologetically into chaotic entertainment and bold impulse energy, treating every hypothetical like a movie montage with zero regrets.';

  const highlight = steps.find((s) => s.cost > 0) || steps[0];
  const highlightPhrase = highlight ? ` (starting with "${highlight.label}")` : '';

  if (verdictId === 'overdraft') {
    return `You were handed $10,000,000 and didn't just spend it — you blew straight past zero into ${formatMoney(cash)}, which honestly takes rare comedic commitment${highlightPhrase}. You live completely in the moment, treat dream upgrades like immediate necessities, and would 100% turn a quiet afternoon into an unplanned luxury story your friends retell for years. ${vibeNote} Financial advisors may silently weep, yet somehow you still walk out of the wreckage looking completely iconic.`;
  }
  if (verdictId === 'exact-zero') {
    return `Out of ten million dollars, you landed on literally $0 — not a single cent wasted and not a single dollar left behind${highlightPhrase}. That takes wild instinct: you want the full experience, the full aesthetic, and every memorable story on the table without playing it overly safe. ${vibeNote} You treat life like a well-timed grand finale, walking away with empty pockets, maxed-out memories, and zero hesitation.`;
  }
  if (verdictId === 'brunch-edge') {
    return `You kept ${formatMoney(cash)} in the vault, which means you are comfortably living one extravagant rooftop brunch away from financial chaos${highlightPhrase}. You have champagne curiosity paired with just enough survival instinct to stop right before the cliff, gravitating toward experiences, textures, and upgrades that actually elevate your day-to-day mood. ${vibeNote} You are the friend everyone calls when they want to turn an ordinary weekend into a genuinely unforgettable story.`;
  }
  if (verdictId === 'supervised') {
    return `Finishing with ${formatMoney(cash)} proves you know how to enjoy the good life without losing the plot${highlightPhrase}. You splurge thoughtfully on the things that genuinely light up your routine — atmosphere, comfort, and memorable moments — while effortlessly dodging the hollow flashy traps. ${vibeNote} You radiate warm, curated main-character energy: indulgent enough to keep life exciting, grounded enough that nobody has to hide your credit card.`;
  }
  return `Walking away with ${formatMoney(cash)} still untouched makes you the calm, suspiciously composed mastermind of the friend group${highlightPhrase}. Even with ten million dollars burning a hole in your pocket, you stayed immune to chaotic peer pressure and zeroed in strictly on the subtle comforts, aesthetics, and details that actually matter to you. ${vibeNote} While everyone else is panicking over receipts, you are already sipping your drink in peace with a quiet smile and an untouched fortune.`;
}

export function replayRun(answers) {
  if (!Array.isArray(answers)) {
    return { valid: false, code: 'INVALID_TYPE', message: 'Answers must be an array.' };
  }
  if (answers.length === 0) {
    return { valid: false, code: 'EMPTY_ANSWERS', message: 'Answers cannot be empty.' };
  }
  if (answers.length > TOTAL_QUESTIONS) {
    return {
      valid: false,
      code: 'TOO_MANY_ANSWERS',
      message: `At most ${TOTAL_QUESTIONS} answers are allowed.`,
    };
  }

  let cash = STARTING_CASH;
  let aura = 0;
  let topBill = null;
  const steps = [];

  for (let i = 0; i < answers.length; i++) {
    const choiceIndex = answers[i];
    if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex > 3) {
      return {
        valid: false,
        code: 'INVALID_CHOICE',
        message: `Answer at index ${i} must be an integer between 0 and 3.`,
      };
    }
    if (cash <= 0) {
      return {
        valid: false,
        code: 'CHOICES_AFTER_BANKRUPTCY',
        message: `Run already hit $0 or below before round ${i + 1}.`,
      };
    }

    const question = QUESTIONS[i];
    const option = question.options[choiceIndex];
    const cost = option.cost;
    const auraDelta = option.aura;
    cash -= cost;
    aura += auraDelta;

    const step = {
      round: i + 1,
      questionIndex: i,
      questionId: question.id,
      day: question.day,
      prompt: question.prompt,
      choiceIndex,
      optionId: option.id,
      label: option.label,
      cost,
      costFormatted: cost === 0 ? 'FREE' : formatMoney(cost),
      auraDelta,
      cashAfter: cash,
      auraAfter: aura,
      image: option.image,
      isFreeRound: question.isFreeRound,
      isCheapestInRound: option.isCheapestInRound,
    };
    steps.push(step);

    if (!topBill || cost > topBill.cost) {
      topBill = {
        round: step.round,
        questionId: step.questionId,
        label: step.label,
        cost: step.cost,
        costFormatted: formatMoney(step.cost),
      };
    }
  }

  const bankrupt = cash <= 0;
  const finishedAll = answers.length === TOTAL_QUESTIONS;
  if (!bankrupt && !finishedAll) {
    return {
      valid: false,
      code: 'INCOMPLETE_RUN',
      message: `Run stopped after ${answers.length} rounds with ${formatMoney(cash)} remaining.`,
    };
  }

  const meta = getVerdictMeta(cash);
  const cashFormatted = formatMoney(cash);
  const personalityParagraph = buildPersonalityParagraph({
    cash,
    aura,
    verdictId: meta.id,
    steps,
  });

  return {
    valid: true,
    quizId: QUIZ_ID,
    quizVersion: QUIZ_VERSION,
    answeredCount: answers.length,
    endDay: QUESTIONS[answers.length - 1].day,
    cash,
    cashFormatted,
    aura,
    bankrupt,
    verdict: meta.verdict,
    verdictId: meta.id,
    verdictImage: meta.image,
    personalityParagraph,
    roast: personalityParagraph,
    topBill,
    summary: `${meta.verdict} • ${cashFormatted} left • ${aura} aura`,
    steps,
  };
}

export function simulateStrategy(chooseIndex) {
  const answers = [];
  let cash = STARTING_CASH;
  for (let i = 0; i < TOTAL_QUESTIONS && cash > 0; i++) {
    const q = QUESTIONS[i];
    const choiceIndex = chooseIndex(q, i, cash);
    answers.push(choiceIndex);
    cash -= q.options[choiceIndex].cost;
  }
  return { answers, outcome: replayRun(answers) };
}
