// Host-only gift clue & beginner gift-picking guide engine for Broke Club v1.
// NEVER import this module from player-facing routes (/play.html).

import {
  QUIZ_ID,
  STARTING_CASH as V1_STARTING_CASH,
  TOTAL_QUESTIONS as V1_TOTAL_QUESTIONS,
  replayRun as replayRunV1,
} from './broke-club-v1.js';
import {
  QUIZ_VERSION as V2_VERSION,
  STARTING_CASH as V2_STARTING_CASH,
  TOTAL_QUESTIONS as V2_TOTAL_QUESTIONS,
  replayRun as replayRunV2,
} from './broke-club-v2.js';
import { buildQuizEvidence, recommendGifts } from './gift-engine.js';

export const ANALYSIS_VERSION = 4;

const CATEGORIES = Object.freeze({
  music: {
    id: 'music',
    name: 'Music & Audio',
    ideas: [
      'A vinyl-style custom playlist print or framed lyric art of an artist they actually listen to',
      'Concert or live-show tickets together if a favourite act is touring nearby',
      'A thoughtful audio accessory (protective earbud case, headphone stand, or sleek carry pouch)',
    ],
    tiers: {
      small: 'Custom Spotify/playlist acrylic plaque, protective earbud case, or band/artist enamel pins & stickers.',
      medium: 'A sleek desktop headphone stand, curated vinyl record (if they collect), or compact portable Bluetooth speaker.',
      statement: 'Quality noise-cancelling headphones/earbuds or two tickets to a live concert or music festival.',
      experience: 'Plan a live indie gig, acoustic café night, or karaoke room outing together.',
      safeAddOn: 'A braided tangle-free audio/charging cable or framed print of a song you both love.',
      avoid: 'Avoid guessing random artist merch without checking who is actually on their current repeat playlist.',
    },
    whatToCheck: 'Check their favourite artists/genres and whether they already own good headphones or earbuds.',
  },
  photography: {
    id: 'photography',
    name: 'Photography & Memories',
    ideas: [
      'A printed mini photo album or curated scrapbook of shared memories',
      'Film packs, photo sleeves, or a compact camera strap if they already shoot instant or digital photos',
      'A portable phone lens or pocket photo printer if they mostly take pictures on their phone',
    ],
    tiers: {
      small: 'Instant film packs, cute photo-display string clips, or a mini pocket album pre-filled with 10 shared prints.',
      medium: 'A linen-bound custom photo book, aesthetic woven camera strap, or clip-on phone macro/wide lens kit.',
      statement: 'An instant film camera bundle or a pocket wireless smartphone photo printer.',
      experience: 'Organise a golden-hour photo walk or picnic with a disposable film camera to develop together.',
      safeAddOn: 'Magnetic photo frames or polaroid sleeves in their preferred colour palette.',
      avoid: 'Avoid buying a camera body if they already own one — film, straps, and printed albums are safer wins.',
    },
    whatToCheck: 'Check whether they already own a camera (and need film/accessories) or prefer shooting on their phone.',
  },
  creative: {
    id: 'creative',
    name: 'Creative Time & Making',
    ideas: [
      'A quality sketchbook or dotted journal paired with fineliners or brush pens',
      'A hands-on pottery, painting, or craft workshop session you can do together',
      'Curated stationery, wax-seal sets, or desk craft supplies in colours they like',
    ],
    tiers: {
      small: 'Aesthetic gel/fineliner pen set, washi tape collection, or a wax-seal stamp kit.',
      medium: 'Heavyweight dotted journal or watercolour sketchbook paired with a curated brush-pen set.',
      statement: 'A beginner pottery/tufting/resin kit or a multi-session art or craft workshop pass.',
      experience: 'Book a 2-person pottery wheel class, paint-and-sip afternoon, or DIY candle-making session.',
      safeAddOn: 'A sturdy canvas pen pouch or playful brass page clips.',
      avoid: 'Avoid cheap all-in-one kid craft boxes — fewer, higher-quality tools always feel far more thoughtful.',
    },
    whatToCheck: 'Check which medium they actually dabble in right now (drawing, journaling, crafts) so you do not duplicate supplies.',
  },
  cosy: {
    id: 'cosy',
    name: 'Cosy Evenings & Comfort',
    ideas: [
      'A soft throw blanket, plush cushion, or warm ambient lamp for their room',
      'A special-edition book from an author or genre they already love, plus a bookmark or reading light',
      'A curated movie-night or reading-nook care package with snacks and tea/hot chocolate',
    ],
    tiers: {
      small: 'Warm clip-on book light, magnetic/brass bookmark, fuzzy socks, or a scented soy candle.',
      medium: 'A plush knit throw blanket, special-edition hardcover book, or warm sunset/mushroom ambient bedside lamp.',
      statement: 'A weighted blanket, e-reader with a protective sleeve, or ultra-soft luxury loungewear set.',
      experience: 'Host a fully planned cosy movie marathon or bookstore crawl where they pick 2 books on you.',
      safeAddOn: 'Artisanal hot chocolate, specialty herbal tea tin, or a big ceramic mug.',
      avoid: 'Avoid guessing books blindly without peeking at their shelf — a bookstore voucher + cute bookmark beats a duplicate.',
    },
    whatToCheck: 'Check what they are currently reading or watching and any scent sensitivities before picking candles.',
  },
  gaming: {
    id: 'gaming',
    name: 'Gaming & Play',
    ideas: [
      'A desk mat, controller stand, or thumb-grip set in a colour they actually like',
      'An arcade outing or co-op game night together',
      'A platform gift card or expansion for a game they already play',
    ],
    tiers: {
      small: 'Cute thumb-grip caps, themed keycap set, or a sturdy controller/headset holder.',
      medium: 'Extended aesthetic desk mat, rechargeable controller dock, or a platform digital store gift card.',
      statement: 'A wireless ergonomic controller, mechanical keyboard upgrade, or a major new game release on their platform.',
      experience: 'Treat them to an arcade hangout, VR lounge session, or board-game café night.',
      safeAddOn: 'A cool insulated gaming tumbler (spill-proof for desk sessions).',
      avoid: 'Never buy a physical game disc without checking whether they play on PC, Switch, PlayStation, Xbox, or mobile.',
    },
    whatToCheck: 'Check which platform they play on (mobile, PC, console) before picking any game or hardware accessory.',
  },
  style: {
    id: 'style',
    name: 'Personal Style & Self-Care',
    ideas: [
      'A minimal piece of silver jewellery, charm bracelet, or everyday crossbody/tote bag',
      'A skincare, lip-care, or fragrance discovery set from brands they already trust',
      'Clean sneaker-care accessories or an everyday piece matching their colour palette',
    ],
    tiers: {
      small: 'Tinted lip-care balm, claw clip/hair accessory set, sneaker-cleaning kit, or travel-size fragrance discovery sampler.',
      medium: 'Minimalist tarnish-resistant jewellery (bracelet/studs), structured canvas tote, or a curated skincare minis set.',
      statement: 'An everyday crossbody bag, signature perfume bottle, or engraved keepsake jewellery piece.',
      experience: 'A custom perfume-blending workshop, nail/spa treat, or a personal shopping trip together.',
      safeAddOn: 'A compact velvet travel jewellery box or pocket mirror.',
      avoid: 'Avoid guessing clothing/shoe sizes or full-size perfumes unless you know their exact size or scent family.',
    },
    whatToCheck: 'Check sizing, metal preference (silver vs. gold), skin sensitivities, and what they already wear daily.',
  },
  food: {
    id: 'food',
    name: 'Food, Baking & Treats',
    ideas: [
      'A curated snack box or gourmet dessert trail from local spots they have wanted to try',
      'A hands-on baking or pastry class together',
      'Specialty coffee, matcha, hot chocolate, or artisanal ingredients for cosy nights in',
    ],
    tiers: {
      small: 'A curated international snack assortment, specialty matcha/coffee sampler, or artisanal chocolate bars.',
      medium: 'A cute waffle/ramen bowl set, baking tools (silicone mat + whisk + recipe notebook), or gourmet bakery box.',
      statement: 'A quality espresso/matcha whisk starter set, countertop mini-appliance, or tasting-menu dinner.',
      experience: 'Take them on a 3-stop dessert crawl or book a hands-on pastry/pizza-making class together.',
      safeAddOn: 'A fun aesthetic insulated tumbler or glass iced-coffee cup with straw.',
      avoid: 'Always double-check food allergies, vegetarian/vegan preferences, and whether they like sweet vs. savoury.',
    },
    whatToCheck: 'Check allergies, dietary preferences, and whether they prefer eating out or making treats at home.',
  },
  experiences: {
    id: 'experiences',
    name: 'Experiences & Outings',
    ideas: [
      'Plan a surprise day out tailored to their pace (picnic, arcade, workshop, or scenic trip)',
      'A shared outing voucher you redeem together so there is no awkward planning pressure',
      'Travel-friendly accessories (compact organiser, pouch, or luggage tag) if a trip is coming up',
    ],
    tiers: {
      small: 'A cute passport cover, luggage tag, or handmade “Good for One Surprise Day Out” coupon card.',
      medium: 'Packing cubes, sleek toiletry/tech travel pouch, or tickets to a local museum, aquarium, or go-kart track.',
      statement: 'A weekend getaway contribution, adventure-park pass, or big live-event tickets.',
      experience: 'Curate a 1-on-1 surprise itinerary (brunch + activity + sunset spot) with zero planning effort on their part.',
      safeAddOn: 'A reusable leak-proof travel bottle or portable mini tripod for trip photos.',
      avoid: 'Avoid surprise group parties if they are low-key — an intentional 1-on-1 outing usually lands far better.',
    },
    whatToCheck: 'Check their energy level and schedule — some people prefer a relaxed 1-on-1 day over a crowded event.',
  },
  tech: {
    id: 'tech',
    name: 'Tech & Desk Setup',
    ideas: [
      'A clean desk upgrade (wrist rest, laptop stand, ambient light bar, or cable organiser)',
      'Everyday carry tech accessories (compact power bank, sleek pouch, or magnetic phone stand)',
      'A custom keycap set or desk mat matching their favourite colour',
    ],
    tiers: {
      small: 'Magnetic cable clips, foldable phone stand, microfiber screen-cleaner cube, or sleek tech-cord pouch.',
      medium: 'A compact fast-charging power bank, memory-foam wrist rest, or minimalist monitor light bar.',
      statement: 'An ergonomic laptop stand + wireless mouse combo, smart desk lamp, or smartwatch band collection.',
      experience: 'Pair a desk accessory with a “desk refresh” afternoon and coffee run.',
      safeAddOn: 'A colour-matched desk mat that instantly elevates any workspace.',
      avoid: 'Always verify USB-C vs. Lightning / iOS vs. Android compatibility before buying chargers or cases.',
    },
    whatToCheck: 'Check their device ecosystem (iOS/Android, laptop model) and current desk setup before buying hardware.',
  },
});

const OPTION_SIGNALS_V2 = Object.freeze({
  '0:2': [{ category: 'food', weight: 1, context: 'first-splurge' }],
  '1:0': [{ category: 'experiences', weight: 1, context: 'living-vibe' }],
  '1:1': [{ category: 'cosy', weight: 2, context: 'living-vibe' }],
  '1:3': [{ category: 'cosy', weight: 1, context: 'room-comfort' }],
  '2:0': [{ category: 'music', weight: 3, context: 'daily-habit' }],
  '2:1': [{ category: 'photography', weight: 3, context: 'daily-habit' }],
  '2:2': [{ category: 'gaming', weight: 3, context: 'daily-habit' }],
  '3:1': [{ category: 'style', weight: 2, context: 'streetwear' }],
  '4:0': [{ category: 'music', weight: 3, context: 'audio-gear' }],
  '4:1': [{ category: 'tech', weight: 3, context: 'wearable' }],
  '4:2': [{ category: 'photography', weight: 3, context: 'camera-gear' }],
  '4:3': [{ category: 'style', weight: 3, context: 'accessories' }],
  '5:0': [
    { category: 'cosy', weight: 2, context: 'hangout' },
    { category: 'food', weight: 2, context: 'cafe' },
  ],
  '5:1': [{ category: 'experiences', weight: 2, context: 'thrills' }],
  '5:2': [{ category: 'cosy', weight: 2, context: 'books' }],
  '5:3': [{ category: 'style', weight: 2, context: 'footwear' }],
  '6:0': [{ category: 'cosy', weight: 2, context: 'entertainment' }],
  '6:1': [{ category: 'creative', weight: 2, context: 'making' }],
  '6:2': [{ category: 'music', weight: 2, context: 'singing' }],
  '6:3': [{ category: 'food', weight: 2, context: 'baking' }],
  '7:0': [{ category: 'style', weight: 3, context: 'beauty-selfcare' }],
  '7:1': [{ category: 'food', weight: 3, context: 'snacks' }],
  '7:2': [
    { category: 'cosy', weight: 3, context: 'books' },
    { category: 'creative', weight: 2, context: 'stationery' },
  ],
  '7:3': [{ category: 'tech', weight: 3, context: 'gadgets' }],
  '9:0': [
    { category: 'gaming', weight: 2, context: 'travel' },
    { category: 'experiences', weight: 2, context: 'travel' },
  ],
  '9:1': [{ category: 'cosy', weight: 2, context: 'travel' }],
  '9:2': [{ category: 'experiences', weight: 2, context: 'travel' }],
  '9:3': [
    { category: 'experiences', weight: 2, context: 'travel' },
    { category: 'food', weight: 2, context: 'street-food' },
  ],
  '11:0': [{ category: 'style', weight: 3, context: 'jewellery' }],
  '11:1': [{ category: 'style', weight: 3, context: 'beauty-selfcare' }],
  '11:2': [{ category: 'music', weight: 3, context: 'audio-gear' }],
  '11:3': [{ category: 'creative', weight: 3, context: 'journaling' }],
  '12:0': [{ category: 'creative', weight: 3, context: 'diy-craft' }],
  '13:0': [
    { category: 'photography', weight: 2, context: 'outing' },
    { category: 'experiences', weight: 2, context: 'outing' },
  ],
  '13:1': [
    { category: 'experiences', weight: 2, context: 'thrills' },
    { category: 'gaming', weight: 1, context: 'competitive' },
  ],
  '13:2': [
    { category: 'creative', weight: 2, context: 'workshop' },
    { category: 'experiences', weight: 2, context: 'workshop' },
  ],
  '13:3': [
    { category: 'cosy', weight: 2, context: 'night-in' },
    { category: 'food', weight: 2, context: 'snacks' },
  ],
  '14:0': [{ category: 'cosy', weight: 3, context: 'room-comfort' }],
  '14:1': [
    { category: 'tech', weight: 3, context: 'workspace' },
    { category: 'gaming', weight: 1, context: 'workspace' },
  ],
  '14:2': [{ category: 'style', weight: 3, context: 'wardrobe' }],
  '14:3': [{ category: 'photography', weight: 3, context: 'camera-gear' }],
});

const OPTION_SIGNALS = Object.freeze({
  '0:2': [{ category: 'food', weight: 1, context: 'first-splurge' }],
  '1:0': [{ category: 'experiences', weight: 1, context: 'living-vibe' }],
  '1:1': [{ category: 'cosy', weight: 1, context: 'living-vibe' }],
  '2:0': [{ category: 'cosy', weight: 1, context: 'room-vibe' }],
  '2:1': [{ category: 'cosy', weight: 2, context: 'room-comfort' }],
  '2:2': [{ category: 'gaming', weight: 2, context: 'room-setup' }],
  '2:3': [{ category: 'cosy', weight: 2, context: 'reading' }],
  '4:0': [{ category: 'music', weight: 3, context: 'daily-habit' }],
  '4:1': [{ category: 'photography', weight: 3, context: 'daily-habit' }],
  '4:2': [{ category: 'gaming', weight: 3, context: 'daily-habit' }],
  '5:0': [
    { category: 'cosy', weight: 1, context: 'hangout' },
    { category: 'food', weight: 1, context: 'cafe' },
  ],
  '5:1': [{ category: 'experiences', weight: 2, context: 'thrills' }],
  '5:2': [{ category: 'cosy', weight: 1, context: 'books' }],
  '5:3': [{ category: 'style', weight: 2, context: 'footwear' }],
  '8:0': [{ category: 'cosy', weight: 1, context: 'entertainment' }],
  '8:1': [{ category: 'creative', weight: 2, context: 'making' }],
  '8:2': [{ category: 'music', weight: 1, context: 'singing' }],
  '8:3': [{ category: 'food', weight: 2, context: 'baking' }],
  '9:0': [{ category: 'music', weight: 3, context: 'audio-gear' }],
  '9:1': [{ category: 'tech', weight: 3, context: 'wearable' }],
  '9:2': [{ category: 'photography', weight: 3, context: 'camera-gear' }],
  '9:3': [{ category: 'style', weight: 3, context: 'accessories' }],
  '11:0': [{ category: 'music', weight: 2, context: 'learning' }],
  '11:1': [{ category: 'experiences', weight: 2, context: 'outdoor-skill' }],
  '11:2': [{ category: 'creative', weight: 2, context: 'learning' }],
  '11:3': [{ category: 'photography', weight: 1, context: 'video-craft' }],
  '12:0': [{ category: 'style', weight: 3, context: 'beauty-selfcare' }],
  '12:1': [{ category: 'food', weight: 3, context: 'snacks' }],
  '12:2': [{ category: 'cosy', weight: 3, context: 'books' }],
  '12:3': [{ category: 'tech', weight: 3, context: 'gadgets' }],
  '13:0': [
    { category: 'gaming', weight: 2, context: 'travel' },
    { category: 'experiences', weight: 1, context: 'travel' },
  ],
  '13:1': [{ category: 'cosy', weight: 1, context: 'travel' }],
  '13:2': [{ category: 'experiences', weight: 2, context: 'travel' }],
  '13:3': [
    { category: 'experiences', weight: 2, context: 'travel' },
    { category: 'food', weight: 1, context: 'street-food' },
  ],
  '14:0': [{ category: 'style', weight: 3, context: 'footwear' }],
  '14:1': [{ category: 'style', weight: 3, context: 'beauty-selfcare' }],
  '14:2': [{ category: 'music', weight: 3, context: 'audio-gear' }],
  '14:3': [{ category: 'creative', weight: 3, context: 'journaling' }],
  '17:0': [{ category: 'music', weight: 2, context: 'live-events' }],
  '17:1': [{ category: 'experiences', weight: 2, context: 'sports-live' }],
  '17:2': [{ category: 'gaming', weight: 2, context: 'live-events' }],
  '17:3': [{ category: 'cosy', weight: 1, context: 'movies' }],
  '19:0': [{ category: 'style', weight: 2, context: 'jewellery' }],
  '19:1': [{ category: 'cosy', weight: 2, context: 'collectibles' }],
  '19:2': [{ category: 'cosy', weight: 2, context: 'books' }],
  '19:3': [{ category: 'style', weight: 1, context: 'footwear' }],
  '20:1': [{ category: 'food', weight: 2, context: 'dining' }],
  '20:2': [{ category: 'food', weight: 2, context: 'baking' }],
  '20:3': [{ category: 'food', weight: 1, context: 'comfort-food' }],
  '21:0': [{ category: 'music', weight: 3, context: 'live-events' }],
  '21:1': [{ category: 'cosy', weight: 3, context: 'watching' }],
  '21:2': [{ category: 'gaming', weight: 3, context: 'playing' }],
  '21:3': [{ category: 'experiences', weight: 3, context: 'outings' }],
  '23:0': [{ category: 'creative', weight: 3, context: 'diy-craft' }],
  '24:0': [{ category: 'style', weight: 2, context: 'accessories' }],
  '24:1': [{ category: 'creative', weight: 2, context: 'stationery' }],
  '24:2': [{ category: 'style', weight: 1, context: 'beauty-selfcare' }],
  '24:3': [{ category: 'tech', weight: 2, context: 'gadgets' }],
  '25:0': [
    { category: 'photography', weight: 2, context: 'outing' },
    { category: 'experiences', weight: 2, context: 'outing' },
  ],
  '25:1': [{ category: 'experiences', weight: 1, context: 'thrills' }],
  '25:2': [
    { category: 'creative', weight: 2, context: 'workshop' },
    { category: 'experiences', weight: 1, context: 'workshop' },
  ],
  '25:3': [
    { category: 'cosy', weight: 2, context: 'night-in' },
    { category: 'food', weight: 1, context: 'snacks' },
  ],
  '26:0': [
    { category: 'photography', weight: 1, context: 'memories' },
    { category: 'creative', weight: 1, context: 'keepsake' },
  ],
  '26:1': [{ category: 'cosy', weight: 1, context: 'room-decor' }],
  '26:2': [{ category: 'style', weight: 2, context: 'jewellery' }],
  '26:3': [{ category: 'photography', weight: 2, context: 'video-memories' }],
  '28:0': [{ category: 'cosy', weight: 3, context: 'room-comfort' }],
  '28:1': [{ category: 'tech', weight: 3, context: 'workspace' }],
  '28:2': [{ category: 'style', weight: 3, context: 'wardrobe' }],
  '28:3': [{ category: 'photography', weight: 3, context: 'camera-gear' }],
  '29:1': [
    { category: 'food', weight: 1, context: 'celebration' },
    { category: 'cosy', weight: 1, context: 'low-key' },
  ],
  '29:2': [{ category: 'experiences', weight: 1, context: 'celebration' }],
});

const PRACTICAL_ANNOYANCES = Object.freeze({
  0: {
    label: '🔋 Dead batteries',
    giftIdea: 'Compact fast-charging power bank or braided multi-device cable',
    suggestion: 'Practical hint (not a hobby): a slim fast-charging power bank or extra long braided cable solves an everyday annoyance.',
  },
  1: {
    label: '🪮 Bad hair days',
    giftIdea: 'Silk scrunchie set, quality claw clips, or gentle hair-care upgrade',
    suggestion: 'Practical hint (not a hobby): a gentle hair-care upgrade (silk scrunchie, claw clip, or leave-in they already like) is super useful.',
  },
  2: {
    label: '🧹 Messy desk',
    giftIdea: 'Minimalist desk tray, magnetic cable clips, or desktop organiser',
    suggestion: 'Practical hint (not a hobby): a minimalist desk tray, cable clip, or desktop organiser makes a thoughtful practical add-on.',
  },
  3: {
    label: '🔊 Noisy neighbours',
    giftIdea: 'Soft acoustic earplugs or cosy quiet-comfort audio accessory',
    suggestion: 'Practical hint (not a hobby): quiet-comfort gear (soft acoustic earplugs or noise-reducing audio) will be genuinely appreciated.',
  },
});

const COLOUR_GUIDE = Object.freeze({
  0: {
    name: 'Blush Pink',
    swatch: '#f4a8be',
    tip: 'Soft pinks, rose gold, warm cream, and pastel accents feel right at home for them.',
  },
  1: {
    name: 'Silver Chrome',
    swatch: '#c9d1dc',
    tip: 'Clean silvers, cool greys, brushed metal finishes, and modern minimal packaging.',
  },
  2: {
    name: 'Forest Green',
    swatch: '#2f6f55',
    tip: 'Earthy forest/sage greens, natural kraft paper, warm wood, and botanical tones.',
  },
  3: {
    name: 'Midnight Black',
    swatch: '#1f2330',
    tip: 'Sleek matte black, monochrome hardware, charcoal fabrics, and understated elegance.',
  },
});

const STYLE_GUIDE = Object.freeze({
  0: {
    name: 'All-black minimalist',
    tip: 'Keep gifts clean, sleek, and understated — skip loud logos or overly bright novelty prints.',
  },
  1: {
    name: 'Relaxed oversized streetwear',
    tip: 'Casual, effortless, cool-factor pieces (totes, caps, desk gear, sneakers, graphic art) match their energy.',
  },
  2: {
    name: 'Soft pastels & gentle aesthetics',
    tip: 'Warm, gentle palettes, tactile cosy textures, and charming details will delight them.',
  },
  3: {
    name: 'Bold statement & main-character flair',
    tip: 'Do not be afraid of standout accessories, dramatic packaging, or a memorable wow-factor presentation.',
  },
});

const FLEX_GUIDE = Object.freeze({
  0: {
    short: 'Handmade & DIY effort',
    detail: 'Values handmade / DIY effort ("Made it myself") — a personalised touch or DIY element multiplies the gift value.',
    wrappingTip: 'Include something handmade — a custom playlist cover, hand-drawn card, or DIY gift tag.',
  },
  1: {
    short: 'Rare & one-of-a-kind finds',
    detail: 'Likes rare or one-of-a-kind pieces ("Only one exists") — indie makers, custom engravings, or limited editions shine.',
    wrappingTip: 'Tell the story behind why you picked this unique item in the gift card.',
  },
  2: {
    short: 'Clever & practical value',
    detail: 'Appreciates practical value over flashy spending ("Got it half price") — useful, durable everyday upgrades win.',
    wrappingTip: 'Focus on everyday utility and quality rather than flashy luxury branding.',
  },
  3: {
    short: 'Sentimental & remembered details',
    detail: 'Responds strongly to personal, thoughtful touches ("Someone remembered") — referencing a shared memory hits hardest.',
    wrappingTip: 'Write 3–4 genuine lines on a card referencing a specific moment or inside joke you share.',
  },
});

function buildCompetingExplanation(evidence) {
  const allCheapest = evidence.every((e) => e.isCheapestInRound);
  const anyCheapest = evidence.some((e) => e.isCheapestInRound);
  const freeCount = evidence.filter((e) => e.isFreeRound).length;

  if (allCheapest) {
    return 'Every choice supporting this clue was the cheapest option in its round — they may have been playing to protect their game balance.';
  }
  if (freeCount >= 2) {
    return 'Multiple choices came from free rounds with zero cash penalty, making this a relatively clean signal — though humour can still play a role.';
  }
  if (anyCheapest) {
    return 'Includes at least one cheapest-in-round choice, which could reflect saving cash rather than strong preference.';
  }
  return 'A fictional purchase can reflect strategy, humour, or curiosity — treat this as a helpful clue rather than a certainty.';
}

function buildGiftProfile({ outcome, strongClues, isolatedHints, colourCue, styleCue, flexCue }) {
  const topIds = [...strongClues, ...isolatedHints].map((c) => c.id);
  const topPrimary = topIds[0] || null;
  const isV2 = outcome.quizVersion === 2;
  const startingCash = isV2 ? V2_STARTING_CASH : V1_STARTING_CASH;
  const totalQ = isV2 ? V2_TOTAL_QUESTIONS : V1_TOTAL_QUESTIONS;
  const startingLabel = isV2 ? '$10M' : '100%';
  const cashRatio = outcome.cash / startingCash;

  let archetype = 'The Curious All-Rounder';
  let summary =
    'They enjoy a mix of playful, personal surprises. Pair one modest everyday item with a thoughtful note rather than overthinking a single big bet.';

  if (flexCue && flexCue.choiceIndex === 3 && (topIds.includes('photography') || topIds.includes('cosy'))) {
    archetype = 'The Sentimental Memory-Keeper';
    summary =
      'Personal touches and shared memories matter way more to them than a huge price tag. Anything that shows you noticed the little things will land brilliantly.';
  } else if (topPrimary === 'cosy' || (topIds.includes('cosy') && topIds.includes('food'))) {
    archetype = 'The Cosy Comfort Connoisseur';
    summary =
      'They light up around comfort, good reads/watches, and indulgent treats. Upgrading their downtime routine is the easiest, safest way to nail this gift.';
  } else if (topPrimary === 'creative' || topPrimary === 'photography') {
    archetype = 'The Creative Storyteller';
    summary =
      'They love capturing moments and making things with their hands. Tactile tools, workshops, or curated keepsakes beat generic store-bought gifts every time.';
  } else if (topPrimary === 'experiences') {
    archetype = 'The Experience Collector';
    summary =
      'They value memories and fun outings over clutter. Planning a thoughtful 1-on-1 day out or gifting travel-ready gear will feel much more exciting than a shelf object.';
  } else if (topPrimary === 'style') {
    archetype = 'The Aesthetic Curator';
    summary =
      'They care about look, feel, and everyday polish. Stick to their colour palette and vibe — sleek accessories or discovery sets are safer wins than guessing exact sizes.';
  } else if (topPrimary === 'tech' || topPrimary === 'gaming') {
    archetype = 'The Setup & Play Optimizer';
    summary =
      'They love clever upgrades that make their desk, devices, or downtime smoother and more fun. Focus on accessories that match their ecosystem and colour vibe.';
  } else if (topPrimary === 'music') {
    archetype = 'The Soundtrack Enthusiast';
    summary =
      'Music threads through their everyday life. Tying a gift to their favourite artists, live gigs, or daily listening ritual will feel deeply personal.';
  }

  let strategyRead;
  if (outcome.bankrupt) {
    strategyRead = `They spent boldly and hit ${outcome.cashFormatted} after ${outcome.answeredCount} of ${totalQ} questions. They were playing for fun and drama — remember that unanswered later rounds never mean dislike.`;
  } else if (cashRatio >= 0.85) {
    strategyRead = `They played strategically and kept ${outcome.cashFormatted} of ${startingLabel}. Trust their FREE preference choices most, and treat low-cost paid choices with a grain of salt.`;
  } else {
    strategyRead = `They played a balanced run across ${outcome.answeredCount} of ${totalQ} questions, mixing sensible picks with fun splurges — giving a rich spread of preference clues.`;
  }

  const wrappingParts = [];
  if (colourCue) wrappingParts.push(`Lean into ${colourCue.name} tones (${colourCue.tip})`);
  if (flexCue) wrappingParts.push(flexCue.wrappingTip);
  if (wrappingParts.length === 0) {
    wrappingParts.push('Keep the wrapping clean and add a brief handwritten note — presentation instantly elevates even a small gift.');
  }

  return {
    archetype,
    summary,
    strategyRead,
    wrappingTip: wrappingParts.join(' '),
    colourCue,
    styleCue,
    flexCue,
  };
}

function buildGiftBundles({ strongClues, isolatedHints, practicalNotes, colourCue, flexCue }) {
  const ranked = [...strongClues, ...isolatedHints];
  const primary = ranked[0] ? CATEGORIES[ranked[0].id] : null;
  const secondary = ranked[1] ? CATEGORIES[ranked[1].id] : null;
  const practical = practicalNotes[0] || null;
  const colourMention = colourCue ? ` in ${colourCue.name} tones` : '';
  const personalTouch = flexCue
    ? flexCue.wrappingTip
    : 'Finish with a short handwritten note mentioning a favourite shared memory.';

  const bundles = [];

  if (primary) {
    bundles.push({
      id: 'starter-safe',
      badge: 'EASIEST BEGINNER WIN',
      title: `The ${primary.name} Starter Bundle`,
      items: [
        `Main piece: ${primary.tiers.medium}`,
        `Bonus topper: ${primary.tiers.safeAddOn}${colourMention}`,
        `Personal finish: ${personalTouch}`,
      ],
      whyItWorks: `Built directly from their strongest quiz signal (${ranked[0].name}) with low sizing or duplicate risk.`,
    });
  }

  if (primary && secondary) {
    bundles.push({
      id: 'double-clue',
      badge: 'TWO-CLUE COMBO',
      title: `${primary.name} × ${secondary.name} Pairing`,
      items: [
        `Primary pick: ${primary.tiers.small}`,
        `Second angle: ${secondary.tiers.small}`,
        practical
          ? `Practical wildcard (from Round ${practical.round}): ${practical.giftIdea}`
          : `Experience twist: ${secondary.tiers.experience}`,
      ],
      whyItWorks: 'Combines two separate interests they picked so at least one part is guaranteed to be a hit.',
    });
  } else if (primary) {
    bundles.push({
      id: 'experience-combo',
      badge: 'ZERO-CLUTTER OPTION',
      title: `The Shared ${primary.name} Outing`,
      items: [
        `The plan: ${primary.tiers.experience}`,
        `Small keepsake to unwrap: ${primary.tiers.small}`,
        practical ? `Useful add-on: ${practical.giftIdea}` : `Finishing touch: ${personalTouch}`,
      ],
      whyItWorks: 'Great when you are unsure what they already own — shared memories cannot be duplicates.',
    });
  } else {
    bundles.push({
      id: 'low-evidence-safe',
      badge: 'LOW-RISK BACKUP',
      title: 'The Can’t-Go-Wrong Thoughtful Trio',
      items: [
        practical
          ? `Everyday problem-solver: ${practical.giftIdea}`
          : 'A sleek everyday upgrade (insulated mug, cosy throw, or curated treat box)',
        `Aesthetic cue: Pick packaging or an accessory${colourMention || ' in clean neutral tones'}.`,
        `Personal finish: ${personalTouch}`,
      ],
      whyItWorks: 'Because their run was mostly jokes/short rounds, this safe combo stays genuinely thoughtful without guessing a niche hobby.',
    });
  }

  return bundles;
}

function buildBeginnerChecklist({ strongClues, isolatedHints, colourCue, flexCue }) {
  const ranked = [...strongClues, ...isolatedHints];
  const checklist = [
    'Check what they already own (or ask a mutual friend/family member casually) before buying big gear.',
    'Keep a gift receipt or buy from somewhere with easy exchanges — zero stress if sizing or shade is slightly off.',
  ];
  if (colourCue) {
    checklist.push(`Use their colour clue (${colourCue.name}) for safer choices on bags, notebooks, desk mats, or wrapping.`);
  }
  if (flexCue) {
    checklist.push(`Match their emotional cue (${flexCue.short}): ${flexCue.wrappingTip}`);
  }
  if (ranked.some((c) => c.id === 'food')) {
    checklist.push('Double-check dietary preferences or allergies before ordering edible treats.');
  }
  if (ranked.some((c) => c.id === 'style')) {
    checklist.push('Prefer adjustable accessories, bags, or discovery sets over exact-size clothing or full-size perfume.');
  }
  if (ranked.some((c) => c.id === 'tech' || c.id === 'gaming')) {
    checklist.push('Confirm their device/platform (iOS vs. Android, PC vs. console) before buying tech or games.');
  }
  return checklist;
}

export function analyzeSubmission(answersOrOutcome, { quizVersion = null, constraints = {} } = {}) {
  let outcome;
  if (Array.isArray(answersOrOutcome)) {
    const inferredVersion = quizVersion || (answersOrOutcome.length <= 15 ? V2_VERSION : 1);
    outcome = inferredVersion === V2_VERSION ? replayRunV2(answersOrOutcome) : replayRunV1(answersOrOutcome);
    if (!outcome.valid && !quizVersion) {
      outcome = inferredVersion === V2_VERSION ? replayRunV1(answersOrOutcome) : replayRunV2(answersOrOutcome);
    }
  } else {
    outcome = answersOrOutcome;
  }

  const version = outcome?.quizVersion || quizVersion || V2_VERSION;
  const isV2 = version === V2_VERSION;
  const totalQ = isV2 ? V2_TOTAL_QUESTIONS : V1_TOTAL_QUESTIONS;

  if (!outcome || !outcome.valid) {
    return {
      analysisVersion: ANALYSIS_VERSION,
      quizId: QUIZ_ID,
      quizVersion: version,
      valid: false,
      strongClues: [],
      isolatedHints: [],
      practicalNotes: [],
      vibeNotes: [],
      profile: null,
      bundles: [],
      beginnerChecklist: [],
      hasStrongEvidence: false,
      hasAnyEvidence: false,
      evidenceNote: 'Cannot analyse an invalid or incomplete run.',
    };
  }

  const signalTable = isV2 ? OPTION_SIGNALS_V2 : OPTION_SIGNALS;
  const styleIdx = isV2 ? 3 : 6;
  const colourIdx = isV2 ? 8 : 16;
  const practicalIdx = isV2 ? 10 : 18;
  const flexIdx = isV2 ? 12 : 23;

  const buckets = new Map();
  const practicalNotes = [];
  const vibeNotes = [];
  let colourCue = null;
  let styleCue = null;
  let flexCue = null;

  for (const step of outcome.steps) {
    if (step.questionIndex === practicalIdx) {
      const note = PRACTICAL_ANNOYANCES[step.choiceIndex];
      if (note) {
        practicalNotes.push({
          round: step.round,
          prompt: step.prompt,
          label: step.label,
          giftIdea: note.giftIdea,
          suggestion: note.suggestion,
        });
      }
      continue;
    }

    if (step.questionIndex === styleIdx) {
      const sg = STYLE_GUIDE[step.choiceIndex];
      styleCue = { round: step.round, label: step.label, choiceIndex: step.choiceIndex, ...sg };
      vibeNotes.push({
        round: step.round,
        topic: 'Style vibe',
        label: step.label,
        detail: `${sg.name} — ${sg.tip}`,
      });
    } else if (step.questionIndex === colourIdx) {
      const cg = COLOUR_GUIDE[step.choiceIndex];
      colourCue = { round: step.round, label: step.label, choiceIndex: step.choiceIndex, ...cg };
      vibeNotes.push({
        round: step.round,
        topic: 'Colour palette',
        label: step.label,
        detail: step.isFreeRound
          ? `${cg.name} (free choice) — ${cg.tip}`
          : `${cg.name} — ${cg.tip}`,
      });
    } else if (step.questionIndex === flexIdx) {
      const fg = FLEX_GUIDE[step.choiceIndex];
      flexCue = { round: step.round, label: step.label, choiceIndex: step.choiceIndex, ...fg };
      vibeNotes.push({
        round: step.round,
        topic: 'Gift sensibility',
        label: step.label,
        detail: fg.detail,
      });
    }

    const signals = signalTable[`${step.questionIndex}:${step.choiceIndex}`];
    if (!signals) continue;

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
      const confidenceLabel =
        distinctContexts >= 3 || (distinctContexts >= 2 && freeHits >= 2)
          ? 'High confidence'
          : isStrong
            ? 'Solid match'
            : 'Emerging hint';
      return {
        id: b.category.id,
        name: b.category.name,
        score: b.score,
        evidenceCount,
        distinctContexts,
        freeHits,
        isStrong,
        confidenceLabel,
        evidence: b.evidence,
        whyItFits:
          distinctContexts >= 2
            ? `Showed up across ${distinctContexts} different situations (${evidenceCount} choice${evidenceCount === 1 ? '' : 's'}${freeHits ? `, including ${freeHits} free preference round${freeHits === 1 ? '' : 's'}` : ''}).`
            : `Single hint from round ${b.evidence[0].round} (${b.evidence[0].isFreeRound ? 'free preference round' : b.evidence[0].costFormatted}).`,
        competingExplanation: buildCompetingExplanation(b.evidence),
        whatToCheck: b.category.whatToCheck,
        ideas: b.category.ideas,
        tiers: b.category.tiers,
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.distinctContexts !== a.distinctContexts) return b.distinctContexts - a.distinctContexts;
      if (b.evidenceCount !== a.evidenceCount) return b.evidenceCount - a.evidenceCount;
      return a.name.localeCompare(b.name);
    });

  // Surface ALL strong predictions and ALL emerging hints so beginners get the fullest picture
  const strongClues = allClues.filter((c) => c.isStrong);
  const isolatedHints = allClues.filter((c) => !c.isStrong);
  const hasStrongEvidence = strongClues.length > 0;
  const hasAnyEvidence = strongClues.length > 0 || isolatedHints.length > 0;

  let evidenceNote;
  if (hasStrongEvidence) {
    evidenceNote = `Decoded ${strongClues.length} strong gift direction${strongClues.length === 1 ? '' : 's'} and ${isolatedHints.length} bonus hint${isolatedHints.length === 1 ? '' : 's'} from ${outcome.answeredCount} of ${totalQ} decisions. Skipped rounds from early bankruptcy never mean dislike.`;
  } else if (isolatedHints.length > 0) {
    evidenceNote = `Thin evidence: ${isolatedHints.length} single-round hint${isolatedHints.length === 1 ? '' : 's'} appeared across ${outcome.answeredCount} decisions. Use the safe beginner bundles, vibe cues, and itemised receipt below before deciding.`;
  } else {
    evidenceNote = `No clear hobby clues surfaced from these ${outcome.answeredCount} decisions (mostly jokes or bold splurges). Use the safe beginner backup bundle and full itemised receipt below.`;
  }

  const profile = buildGiftProfile({
    outcome,
    strongClues,
    isolatedHints,
    colourCue,
    styleCue,
    flexCue,
  });
  const bundles = buildGiftBundles({
    strongClues,
    isolatedHints,
    practicalNotes,
    colourCue,
    flexCue,
  });
  const beginnerChecklist = buildBeginnerChecklist({
    strongClues,
    isolatedHints,
    colourCue,
    flexCue,
  });

  const evidence = buildQuizEvidence(outcome);
  const shortlist = recommendGifts(evidence, constraints);

  return {
    analysisVersion: ANALYSIS_VERSION,
    quizId: QUIZ_ID,
    quizVersion: version,
    valid: true,
    evidence,
    shortlist,
    strongClues,
    isolatedHints,
    practicalNotes,
    vibeNotes,
    profile,
    bundles,
    beginnerChecklist,
    hasStrongEvidence,
    hasAnyEvidence,
    evidenceNote,
  };
}
