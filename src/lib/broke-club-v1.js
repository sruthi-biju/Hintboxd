// Single source of truth for Broke Club v1 (pure game engine).
// Frozen question order, choices, prices, aura rules, day formula, and verdict thresholds.

export const QUIZ_ID = 'broke-club';
export const QUIZ_VERSION = 1;
export const STARTING_CASH = 100000; // game units (1 unit = ₹10,000; 1,000 units = ₹1 Cr)
export const UNIT_INR = 10000;
export const TOTAL_QUESTIONS = 30;

const RAW_QUESTIONS = `Your bank confirms the money is real. First move?|📸 Screenshot it|🏝️ Buy an island|🍗 Order a feast|🚘 Supercar convoy
Pick your new headquarters.|🌊 Beach villa|🌿 Garden cottage|🌃 City penthouse|🛏️ Same room, better lock
One bedroom upgrade. Go.|🌌 Galaxy ceiling|🧸 Giant plush pile|🎮 Gaming den|📚 Window reading nook
Amma asks where the money came from.|🤐 Change the subject|🎤 Press conference|📱 Show the SMS|🎬 Produce a documentary
Your phone dies at 2%. What hurts most?|🎧 Music cut off|📷 Lost the shot|🕹️ Lost my streak|💬 Mid-gossip blackout
Buy a business you would actually visit.|☕ Cat café|🎢 Theme park|📖 Bookshop|👟 Sneaker store
A film crew follows you around. Pick your uniform.|🖤 All black|🧢 Oversized streetwear|🌷 Soft pastels|✨ Full red carpet
Your sibling wants ₹50,000.|📵 Block them|💸 Send it|🧾 Demand a pitch deck|🏦 Buy their bank
Choose a wildly unnecessary room.|🍿 Private cinema|🎨 Art studio|🎤 Karaoke lounge|🧁 Baking lab
Pick a free sponsor drop.|🎧 Noise cancelling headphones|⌚ Smartwatch|📸 Instant camera|🎒 Crossbody bag
Your face is now a meme. Damage control?|😂 Repost it|📺 Buy the channel|👕 Sell merch|🫥 Disappear to Iceland
You get a year off. Learn one thing.|🎸 Guitar|🏄 Surfing|🖌️ Illustration|🎥 Filmmaking
You have 20 minutes before boarding. Where did you vanish to?|💄 Beauty aisle|🍫 Snack counter|📚 Bookshop|🔌 Tech store
Pick the destination.|🗼 Tokyo arcades|🏔️ Mountain cabin|🛥️ Private yacht|🎡 Seoul night markets
Your luggage is gone. What do you replace first?|👟 Favourite shoes|🧴 Skincare kit|🎧 Earbuds|📓 Journal and pens
Your cousin pitches an app for dogs. Invest?|🐕 Fund the launch|🦴 Pay in biscuits|🚀 Buy the company|🙅 Leave the group
Pick a colour for your private jet.|🌸 Blush pink|🪩 Silver chrome|🌲 Forest green|🌑 Midnight black
You accidentally bought a stadium. Opening night?|🎤 K-pop concert|🏏 Cricket final|🎮 Esports tournament|🍿 Movie marathon
One tiny annoyance gets fixed forever.|🔋 Dead batteries|🪮 Bad hair days|🧹 Messy desk|🔊 Noisy neighbours
You have to collect something.|💍 Silver jewellery|🧸 Tiny figurines|📚 Special editions|👟 Rare sneakers
Your chef quits. Plan B?|🍜 Make noodles|🍣 Fly in a chef|🥐 Learn pastry|🍕 Buy a pizza chain
Which free pass are you keeping?|🎟️ Concerts|🎬 Streaming|🎮 Games|🎢 Adventures
Your mansion needs a mascot.|🐈 Rescue cat|🦖 Robot dinosaur|🐟 One goldfish|🦚 Peacock entourage
Pick your favourite kind of flex.|🧵 Made it myself|💎 Only one exists|🏷️ Got it half price|🫶 Someone remembered
You go undercover at the mall. Where do you blow your cover?|👜 Bags|🖊️ Stationery|🧴 Fragrances|📱 Gadgets
Your best friend plans a surprise day.|🧺 Picnic and photos|🏎️ Go-kart race|🎨 Pottery workshop|🛋️ Snacks and a series
Choose one souvenir from the chaos.|📔 Scrapbook|🪩 Custom neon sign|📿 Engraved bracelet|📹 Video diary
Your sibling is winning. Retaliate.|📢 Billboard roast|😇 Let them cook|🤡 Hire a clown army|📲 Family group meme
One last free upgrade.|🛏️ Cosier bed|🖥️ Better desk setup|👗 Dream wardrobe|📷 Camera kit
Day 100. How do you celebrate?|🎆 Citywide fireworks|🍰 Cake at home|🎉 Rooftop party|🚀 Trip to space`;

const EXPLICIT_PRICES = Object.freeze({
  0: Object.freeze([0, 19000, 1, 8500]),
  1: Object.freeze([15000, 3000, 12000, 1]),
  3: Object.freeze([0, 500, 0, 3500]),
  5: Object.freeze([900, 20000, 500, 1500]),
  7: Object.freeze([0, 5, 0, 22000]),
  10: Object.freeze([0, 18000, 20, 450]),
  13: Object.freeze([200, 50, 13000, 150]),
  15: Object.freeze([5000, 0, 16000, 0]),
  17: Object.freeze([12000, 9500, 4000, 300]),
  20: Object.freeze([0, 500, 5, 15000]),
  22: Object.freeze([1, 7000, 0, 900]),
  27: Object.freeze([60, 0, 500, 0]),
  29: Object.freeze([8500, 1, 250, 24000]),
});

const FREE_ROUNDS = new Set([4, 9, 12, 14, 16, 18, 21, 23, 28]);
const DEFAULT_PRICE_CYCLE = Object.freeze([10, 25, 5, 15]);
const AURA_CYCLE = Object.freeze([10, 30, -10, 20]);
const OPTION_IDS = Object.freeze(['a', 'b', 'c', 'd']);
const SIBLING_REACTIONS = Object.freeze([
  'Family reunion cancelled.',
  'Screenshot saved. Expect another request.',
  'Shark Tank, dining table edition.',
  'You could have just said no.',
]);

export function getQuestionPrices(questionIndex) {
  if (!Number.isInteger(questionIndex) || questionIndex < 0 || questionIndex >= TOTAL_QUESTIONS) {
    throw new RangeError(`Invalid question index: ${questionIndex}`);
  }
  if (EXPLICIT_PRICES[questionIndex]) {
    return EXPLICIT_PRICES[questionIndex];
  }
  if (FREE_ROUNDS.has(questionIndex)) {
    return Object.freeze([0, 0, 0, 0]);
  }
  return Object.freeze([0, 1, 2, 3].map((j) => DEFAULT_PRICE_CYCLE[(questionIndex + j) % 4]));
}

export function getAuraDelta(questionIndex, choiceIndex) {
  return AURA_CYCLE[(choiceIndex + questionIndex * 3) % 4];
}

export function getDayForQuestion(questionIndex) {
  return 1 + Math.round((questionIndex * 99) / 29);
}

export function getReaction(questionIndex, choiceIndex, cost, auraDelta) {
  if (questionIndex === 7) {
    return SIBLING_REACTIONS[choiceIndex];
  }
  if (cost >= 5000) return 'Your accountant has left the group.';
  if (cost === 0) return '₹0 spent. Suspiciously competent.';
  if (auraDelta < 0) return 'The family group is typing…';
  return 'Approved by absolutely nobody.';
}

export function getVerdict(cash) {
  if (cash <= 0) return 'Calling Amma for money';
  if (cash > 70000) return 'Family finance minister';
  if (cash > 30000) return 'Rich with supervision';
  return 'One bad brunch from bankruptcy';
}

export function getRoast(topBill) {
  if (topBill && topBill.cost > 0) {
    return `Imagine explaining “${topBill.label}” to Amma while she reuses ice cream tubs.`;
  }
  return 'Even the calculator got bored.';
}

function formatIndianInteger(n) {
  const s = String(Math.round(Math.abs(n)));
  if (s.length <= 3) return s;
  const lastThree = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${lastThree}`;
}

export function formatMoney(units) {
  if (!Number.isFinite(units)) return '₹0';
  if (units === 0) return '₹0';
  const sign = units < 0 ? '−' : '';
  const abs = Math.abs(units);
  if (abs >= 1000) {
    const cr = +(abs / 1000).toFixed(3);
    return `${sign}₹${cr} Cr`;
  }
  return `${sign}₹${formatIndianInteger(abs * UNIT_INR)}`;
}

export const QUESTIONS = Object.freeze(
  RAW_QUESTIONS.split('\n').map((row, index) => {
    const [prompt, ...rawOptions] = row.split('|');
    const prices = getQuestionPrices(index);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const isFreeRound = maxPrice === 0;
    const isEqualCost = minPrice === maxPrice;
    const options = Object.freeze(
      rawOptions.map((label, optIndex) => {
        const spaceIdx = label.indexOf(' ');
        const emoji = spaceIdx === -1 ? '' : label.slice(0, spaceIdx);
        const text = spaceIdx === -1 ? label : label.slice(spaceIdx + 1);
        const cost = prices[optIndex];
        return Object.freeze({
          index: optIndex,
          id: OPTION_IDS[optIndex],
          label,
          emoji,
          text,
          cost,
          isCheapestInRound: !isEqualCost && cost === minPrice,
        });
      }),
    );
    return Object.freeze({
      index,
      id: `q${String(index + 1).padStart(2, '0')}`,
      day: getDayForQuestion(index),
      prompt,
      prices,
      isFreeRound,
      isEqualCost,
      options,
    });
  }),
);

export function replayRun(answers) {
  if (!Array.isArray(answers)) {
    return { valid: false, code: 'INVALID_TYPE', message: 'Answers must be an array.' };
  }
  if (answers.length === 0) {
    return { valid: false, code: 'EMPTY_ANSWERS', message: 'Answers cannot be empty.' };
  }
  if (answers.length > TOTAL_QUESTIONS) {
    return { valid: false, code: 'TOO_MANY_ANSWERS', message: `At most ${TOTAL_QUESTIONS} answers are allowed.` };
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
        message: `Run already went bankrupt before round ${i + 1}.`,
      };
    }

    const question = QUESTIONS[i];
    const option = question.options[choiceIndex];
    const cost = option.cost;
    const auraDelta = getAuraDelta(i, choiceIndex);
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
      reaction: getReaction(i, choiceIndex, cost, auraDelta),
      isFreeRound: question.isFreeRound,
      isCheapestInRound: option.isCheapestInRound,
    };
    steps.push(step);

    // Ties preserve the earliest occurrence (matches original `a[1] >= b[1] ? a : b`).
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

  const endDay = getDayForQuestion(answers.length - 1);
  const verdict = getVerdict(cash);
  const roast = getRoast(topBill);
  const cashFormatted = formatMoney(cash);
  const summary =
    `${verdict} • Day ${endDay} • ${cashFormatted} left • ${aura} aura • ` +
    `Biggest bill: ${topBill.label} (${formatMoney(topBill.cost)})`;

  return {
    valid: true,
    quizId: QUIZ_ID,
    quizVersion: QUIZ_VERSION,
    answeredCount: answers.length,
    endDay,
    cash,
    cashFormatted,
    aura,
    bankrupt,
    verdict,
    topBill,
    roast,
    summary,
    steps,
  };
}

export function formatReceiptText(outcome) {
  return outcome.steps
    .map((s) => `${s.round}. [Day ${s.day}] ${s.prompt} — ${s.label} (${s.costFormatted})`)
    .join('\n');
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
