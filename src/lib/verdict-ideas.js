import { QUIZ_ID, QUIZ_VERSION, VERDICT_OPTIONS } from './broke-club-v2.js';
import { CATEGORY_LABELS, GIFT_CATALOGUE, formatInrRange, rupeesToPaise } from './gift-catalogue.js';
import { getAllowedSubmissionUpgrade } from './quiz-registry.js';

// The verdict reflects in-game spending. These are broad gift directions.
const STARTERS = {
  overdraft: ['exp-activity-tickets', 'food-dessert-trail', 'creative-pottery-workshop'],
  'exact-zero': ['creative-pottery-workshop', 'photo-pocket-album', 'exp-surprise-day-diy'],
  'brunch-edge': ['food-iced-coffee-baking', 'exp-activity-tickets', 'cosy-bookmark-cocoa-diy'],
  supervised: ['cosy-knit-throw', 'food-treat-box-diy', 'photo-pocket-album'],
  mastermind: ['tech-powerbank-pouch', 'creative-dotted-journal', 'cosy-book-plus-voucher'],
};

export function getReportVerdicts(quizId, quizVersion) {
  const playable = getAllowedSubmissionUpgrade(quizId, quizVersion) || { quizId, quizVersion };
  return playable.quizId === QUIZ_ID && playable.quizVersion === QUIZ_VERSION ? VERDICT_OPTIONS : [];
}

export function getVerdictIdeas(verdictId, budgetMaxInr) {
  if (!Object.hasOwn(STARTERS, verdictId)) return [];
  const cap = budgetMaxInr == null ? Infinity : rupeesToPaise(budgetMaxInr);
  const fits = (item) => item.priceRangePaise[1] + item.mandatoryExtrasPaise <= cap;

  return STARTERS[verdictId].flatMap((id) => {
    const preferred = GIFT_CATALOGUE.find((item) => item.id === id);
    const idea = fits(preferred)
      ? preferred
      : GIFT_CATALOGUE.find((item) => item.category === preferred.category && fits(item));
    return idea ? [{
      ...idea,
      categoryName: CATEGORY_LABELS[idea.category],
      estimateDisplay: formatInrRange(idea.priceRangePaise, { isDiy: idea.isDiy }),
    }] : [];
  });
}
