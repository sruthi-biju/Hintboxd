// Curated India-first INR gift catalogue for Hintboxd (host-only, NEVER imported by /play.html).
// Prices are stored in minor units (paise = INR * 100), converted from rupees exactly once.

export const CATALOGUE_VERSION = '2026-12-06.1';
export const CATALOGUE_CURRENCY = 'INR';
export const CATALOGUE_MARKET = 'IN';

export function rupeesToPaise(inr) {
  if (!Number.isFinite(inr) || inr < 0) {
    throw new RangeError(`Invalid INR amount: ${inr}`);
  }
  return Math.round(inr * 100);
}

export function formatInrAmount(paise) {
  if (!Number.isFinite(paise) || paise <= 0) return '₹0';
  const rupees = Math.round(paise / 100);
  const s = String(rupees);
  if (s.length <= 3) return `₹${s}`;
  const lastThree = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `₹${rest},${lastThree}`;
}

export function formatInrRange(priceRangePaise, { isDiy = false } = {}) {
  if (!Array.isArray(priceRangePaise) || priceRangePaise.length !== 2) {
    return isDiy ? 'DIY · low cost' : 'Estimate unavailable';
  }
  const [minP, maxP] = priceRangePaise;
  if (minP === 0 && maxP === 0) return 'Free · DIY';
  return `${formatInrAmount(minP)}–${formatInrAmount(maxP)} estimate`;
}

function item({
  id,
  title,
  category,
  tags,
  exclusions = [],
  minInr,
  maxInr,
  mandatoryExtrasInr = 0,
  isDiy = false,
  estimateDate = '2026-12-06',
  prerequisites = [],
  personalTouch,
  shortAction,
  checkBeforeBuying,
  verifiedUrl = null,
}) {
  return Object.freeze({
    id,
    title,
    category,
    tags: Object.freeze([...tags]),
    exclusions: Object.freeze([...exclusions]),
    priceRangePaise: Object.freeze([rupeesToPaise(minInr), rupeesToPaise(maxInr)]),
    mandatoryExtrasPaise: rupeesToPaise(mandatoryExtrasInr),
    currency: CATALOGUE_CURRENCY,
    market: CATALOGUE_MARKET,
    estimateDate,
    isDiy,
    prerequisites: Object.freeze([...prerequisites]),
    personalTouch,
    shortAction,
    checkBeforeBuying,
    verifiedUrl,
  });
}

export const CATEGORY_LABELS = Object.freeze({
  music: 'Music & Audio',
  photography: 'Photography & Memories',
  creative: 'Creative Time & Making',
  cosy: 'Cosy Evenings & Comfort',
  gaming: 'Gaming & Play',
  style: 'Personal Style & Self-Care',
  food: 'Food, Baking & Treats',
  experiences: 'Experiences & Outings',
  tech: 'Tech & Desk Setup',
});

export const GIFT_CATALOGUE = Object.freeze([
  // --- PHOTOGRAPHY & MEMORIES ---
  item({
    id: 'photo-postcard-diy',
    title: 'Printed photo postcard set',
    category: 'photography',
    tags: ['photography', 'camera', 'memories', 'scrapbook', 'outing'],
    minInr: 180,
    maxInr: 420,
    isDiy: true,
    personalTouch: 'Write one memory or inside joke on the back of each print.',
    shortAction: 'Print 6–8 shared photos on thick matte card at a local print shop and tie with twine.',
    checkBeforeBuying: 'Pick candid moments they actually love looking back at.',
  }),
  item({
    id: 'photo-pocket-album',
    title: 'Make a pocket memory album',
    category: 'photography',
    tags: ['photography', 'camera', 'scrapbook', 'memories', 'outing'],
    minInr: 350,
    maxInr: 700,
    isDiy: true,
    personalTouch: 'Leave the last four pages blank for memories you have not made yet.',
    shortAction: 'Print six shared memories, slide them into a mini pocket album, and add one line per photo.',
    checkBeforeBuying: 'Confirm you have enough crisp photos together (phone gallery exports work great).',
  }),
  item({
    id: 'photo-film-and-strap',
    title: 'Instant film pack or woven camera strap',
    category: 'photography',
    tags: ['photography', 'camera', 'film'],
    minInr: 900,
    maxInr: 2200,
    prerequisites: ['owns-instant-or-film-camera'],
    personalTouch: 'Match the strap colour to the palette they picked.',
    shortAction: 'Pick up fresh film packs (Instax Mini/Square) or a soft woven strap.',
    checkBeforeBuying: 'Check whether they already own a camera and confirm the exact film format before buying.',
  }),

  // --- MUSIC & AUDIO ---
  item({
    id: 'music-playlist-print-diy',
    title: 'Framed custom playlist print',
    category: 'music',
    tags: ['music', 'playlist', 'audio', 'concert', 'vinyl'],
    minInr: 250,
    maxInr: 480,
    isDiy: true,
    personalTouch: 'Include a scannable link to a 10-track playlist you curated for them.',
    shortAction: 'Design a minimal tracklist poster of songs tied to moments you share and frame it.',
    checkBeforeBuying: 'Double-check two or three artists they genuinely listen to right now.',
  }),
  item({
    id: 'music-audio-pouch-stand',
    title: 'Sleek headphone stand or carry pouch',
    category: 'music',
    tags: ['music', 'audio', 'headphones', 'earbuds'],
    minInr: 650,
    maxInr: 1600,
    personalTouch: 'Slip a handwritten note inside the pouch.',
    shortAction: 'Pick a sturdy desk headphone stand or structured hardshell earbud/headphone pouch.',
    checkBeforeBuying: 'Check whether they use over-ear headphones or compact earbuds daily.',
  }),
  item({
    id: 'music-compact-speaker',
    title: 'Compact portable Bluetooth speaker',
    category: 'music',
    tags: ['music', 'audio', 'vinyl', 'concert'],
    minInr: 2200,
    maxInr: 4500,
    personalTouch: 'Pair it with a shared playlist queued up for unboxing.',
    shortAction: 'Choose a clean, pocket-sized speaker for desk, room, or picnic listening.',
    checkBeforeBuying: 'Check whether they already have a room speaker or prefer headphones exclusively.',
  }),

  // --- CREATIVE TIME & MAKING ---
  item({
    id: 'creative-pen-pouch-diy',
    title: 'Curated fineliner & sticker pouch',
    category: 'creative',
    tags: ['creative', 'stationery', 'journaling', 'art'],
    minInr: 280,
    maxInr: 490,
    isDiy: true,
    personalTouch: 'Tuck a blank prompt card inside for their next sketch or journal entry.',
    shortAction: 'Bundle 3–4 smooth gel/fineliner pens with matte stickers in a simple canvas pouch.',
    checkBeforeBuying: 'Check whether they prefer fine black ink, coloured pens, or brush markers.',
  }),
  item({
    id: 'creative-dotted-journal',
    title: 'Heavyweight dotted journal & brush pens',
    category: 'creative',
    tags: ['creative', 'journaling', 'stationery', 'art', 'diy-craft'],
    minInr: 650,
    maxInr: 1400,
    personalTouch: 'Choose a cover shade close to their favourite colour cue.',
    shortAction: 'Pair a 120gsm lay-flat journal or sketchbook with a tight set of brush pens.',
    checkBeforeBuying: 'Peek at whether they prefer blank sketch paper, dotted pages, or lined notebooks.',
  }),
  item({
    id: 'creative-pottery-workshop',
    title: 'Two-person pottery or craft workshop',
    category: 'creative',
    tags: ['creative', 'workshop', 'art', 'diy-craft', 'experiences'],
    minInr: 1800,
    maxInr: 4200,
    personalTouch: 'Make it an easy 1-on-1 afternoon with coffee right after.',
    shortAction: 'Book a beginner wheel-throwing, hand-building, or painting session at a local studio.',
    checkBeforeBuying: 'Check their weekend schedule before locking in a fixed date slot.',
  }),

  // --- COSY EVENINGS & COMFORT ---
  item({
    id: 'cosy-bookmark-cocoa-diy',
    title: 'Cosy reading-night care pack',
    category: 'cosy',
    tags: ['cosy', 'books', 'reading', 'night-in', 'room-comfort'],
    minInr: 300,
    maxInr: 490,
    isDiy: true,
    personalTouch: 'Add a handmade bookmark with two book recommendations written on the back.',
    shortAction: 'Pair a warm clip-on book light or brass bookmark with specialty hot chocolate or herbal tea.',
    checkBeforeBuying: 'Check whether they prefer tea, coffee, or hot chocolate (and any dairy allergies).',
  }),
  item({
    id: 'cosy-book-plus-voucher',
    title: 'Indie bookshop voucher + warm reading lamp',
    category: 'cosy',
    tags: ['cosy', 'books', 'reading', 'room-comfort'],
    minInr: 750,
    maxInr: 1800,
    personalTouch: 'Offer to do an unhurried bookstore browse together so they choose the exact title.',
    shortAction: 'Combine a soft bedside ambient lamp or throw with a local bookstore card.',
    checkBeforeBuying: 'Avoid buying a random novel blindly unless you know their unread list.',
  }),
  item({
    id: 'cosy-knit-throw',
    title: 'Plush knit throw blanket & ambient lamp',
    category: 'cosy',
    tags: ['cosy', 'room-comfort', 'night-in', 'entertainment'],
    minInr: 1900,
    maxInr: 4400,
    personalTouch: 'Pick a muted tone that fits their bedroom colour vibe.',
    shortAction: 'Choose a breathable cotton-knit throw blanket for movie marathons and reading nooks.',
    checkBeforeBuying: 'Check room climate — a light waffle/cotton throw works better year-round in warm cities.',
  }),

  // --- GAMING & PLAY ---
  item({
    id: 'gaming-desk-acc-diy',
    title: 'Controller stand or custom thumb-grip kit',
    category: 'gaming',
    tags: ['gaming', 'arcade', 'workspace', 'competitive'],
    minInr: 300,
    maxInr: 490,
    isDiy: false,
    personalTouch: 'Match the accent shade to their setup colour.',
    shortAction: 'Pick a minimal desk stand or grip accessories for their daily gaming setup.',
    checkBeforeBuying: 'Verify whether they play on mobile, PC, Switch, PlayStation, or Xbox.',
  }),
  item({
    id: 'gaming-extended-mat',
    title: 'Extended aesthetic desk mat + game card',
    category: 'gaming',
    tags: ['gaming', 'workspace', 'arcade'],
    minInr: 800,
    maxInr: 2100,
    personalTouch: 'Choose minimal artwork in their colour cue rather than loud neon logos.',
    shortAction: 'Pair a stitched-edge desk mat with a top-up card for the store they actually use.',
    checkBeforeBuying: 'Confirm desk width and which platform store (Steam, PlayStation, Nintendo, mobile) they use.',
  }),
  item({
    id: 'gaming-arcade-controller',
    title: 'Arcade hangout pass or wireless controller',
    category: 'gaming',
    tags: ['gaming', 'arcade', 'competitive', 'experiences'],
    minInr: 2200,
    maxInr: 4800,
    personalTouch: 'Include a playful loser-buys-dessert wager for the evening.',
    shortAction: 'Plan an arcade/bowling night together or upgrade their daily wireless controller.',
    checkBeforeBuying: 'Confirm exact console/PC compatibility before buying hardware.',
  }),

  // --- PERSONAL STYLE & SELF-CARE ---
  item({
    id: 'style-hair-lip-kit',
    title: 'Everyday self-care & accessory mini set',
    category: 'style',
    tags: ['style', 'beauty-selfcare', 'accessories'],
    minInr: 280,
    maxInr: 490,
    isDiy: false,
    personalTouch: 'Wrap in tissue matching their favourite jet/car colour cue.',
    shortAction: 'Assemble a silk scrunchie or claw clip with a gentle tinted lip balm in a reusable pouch.',
    checkBeforeBuying: 'Check for fragrance or skincare ingredient sensitivities first.',
  }),
  item({
    id: 'style-silver-jewellery',
    title: 'Minimalist tarnish-resistant silver jewellery',
    category: 'style',
    tags: ['style', 'silver', 'necklace', 'jewellery', 'accessories'],
    minInr: 650,
    maxInr: 1800,
    personalTouch: 'Pick a clean everyday pendant, hoop, or engraved bracelet they can wear daily.',
    shortAction: 'Look for sterling silver or anti-tarnish stainless steel in a simple silhouette.',
    checkBeforeBuying: 'Confirm whether they wear silver or gold daily and check for metal allergies.',
  }),
  item({
    id: 'style-crossbody-bag',
    title: 'Structured everyday crossbody or canvas tote',
    category: 'style',
    tags: ['style', 'accessories', 'footwear', 'streetwear', 'wardrobe'],
    minInr: 1400,
    maxInr: 3800,
    personalTouch: 'Choose a colour close to their favourite palette cue.',
    shortAction: 'Pick a practical zip-top crossbody or sturdy structured tote for daily carry.',
    checkBeforeBuying: 'Check what size bag they usually carry (phone + wallet vs. laptop/book).',
  }),
  item({
    id: 'style-fragrance-discovery',
    title: 'Travel-size fragrance discovery sampler',
    category: 'style',
    tags: ['style', 'fragrance', 'beauty-selfcare', 'sweet', 'clean'],
    minInr: 750,
    maxInr: 2000,
    personalTouch: 'Lets them test multiple notes without locking them into one bottle.',
    shortAction: 'Choose a 4–6 vial discovery set so they can pick their own favourite scent.',
    checkBeforeBuying: 'Discovery samplers are far safer than full bottles when scent preferences are mixed.',
  }),

  // --- FOOD, BAKING & TREATS ---
  item({
    id: 'food-treat-box-diy',
    title: 'Curated local snack & dessert tasting box',
    category: 'food',
    tags: ['food', 'snacks', 'cafe', 'street-food', 'baking'],
    minInr: 250,
    maxInr: 480,
    isDiy: true,
    personalTouch: 'Hand-label each treat with a silly rating card to score together.',
    shortAction: 'Pick 4–5 small treats from a bakery or specialty store they have been curious about.',
    checkBeforeBuying: 'Confirm food allergies, dietary preferences, and sweet vs. savoury leanings.',
  }),
  item({
    id: 'food-iced-coffee-baking',
    title: 'Specialty matcha/coffee kit or baking set',
    category: 'food',
    tags: ['food', 'baking', 'cafe', 'snacks'],
    minInr: 700,
    maxInr: 1900,
    personalTouch: 'Include a handwritten recipe card for a drink or dessert to make together.',
    shortAction: 'Pair an insulated glass tumbler or whisk set with specialty coffee beans, matcha, or cocoa.',
    checkBeforeBuying: 'Check whether they drink coffee, tea, or matcha regularly.',
  }),
  item({
    id: 'food-dessert-trail',
    title: 'Planned 3-stop dessert crawl or baking class',
    category: 'food',
    tags: ['food', 'baking', 'street-food', 'experiences'],
    minInr: 1600,
    maxInr: 3800,
    personalTouch: 'Print a tiny “tasting menu” card revealing the three stops.',
    shortAction: 'Treat them to a curated café/bakery crawl or book a hands-on pastry session together.',
    checkBeforeBuying: 'Check dietary restrictions and pick a relaxed time with no rush.',
  }),

  // --- EXPERIENCES & OUTINGS ---
  item({
    id: 'exp-surprise-day-diy',
    title: 'Handmade “Surprise Day Out” voucher card',
    category: 'experiences',
    tags: ['experiences', 'outing', 'travel', 'thrills'],
    minInr: 200,
    maxInr: 490,
    isDiy: true,
    personalTouch: 'Include 2 low-key itinerary options so they can pick the pace they feel like.',
    shortAction: 'Plan a golden-hour picnic or local walk with their favourite snacks and zero logistics for them.',
    checkBeforeBuying: 'Keep it 1-on-1 or small-group depending on their social energy.',
  }),
  item({
    id: 'exp-travel-organiser',
    title: 'Sleek travel pouch or packing-cube set',
    category: 'experiences',
    tags: ['experiences', 'travel', 'outing'],
    minInr: 650,
    maxInr: 1800,
    personalTouch: 'Slip a handwritten “for your next getaway” note inside the front pocket.',
    shortAction: 'Choose a structured cable/toiletry pouch or lightweight luggage tag + passport sleeve.',
    checkBeforeBuying: 'Check whether they already travel with a dedicated organiser.',
  }),
  item({
    id: 'exp-activity-tickets',
    title: 'Go-kart, museum, or workshop tickets for two',
    category: 'experiences',
    tags: ['experiences', 'thrills', 'outing', 'workshop'],
    minInr: 1600,
    maxInr: 4500,
    personalTouch: 'Handle booking and transport so they just show up and enjoy.',
    shortAction: 'Book two passes for an activity matching their energy (picnic, go-karts, or studio class).',
    checkBeforeBuying: 'Confirm open dates and comfort level before buying non-refundable tickets.',
  }),

  // --- TECH & DESK SETUP ---
  item({
    id: 'tech-cable-stand-diy',
    title: 'Foldable phone stand & magnetic cable organiser',
    category: 'tech',
    tags: ['tech', 'workspace', 'gadgets', 'practical'],
    minInr: 280,
    maxInr: 490,
    isDiy: false,
    personalTouch: 'Solves everyday clutter right on their desk or nightstand.',
    shortAction: 'Pick a weighted foldable phone stand paired with minimal silicone/magnetic cable clips.',
    checkBeforeBuying: 'Check desk surface and cable thickness.',
  }),
  item({
    id: 'tech-powerbank-pouch',
    title: 'Compact fast-charging power bank or tech pouch',
    category: 'tech',
    tags: ['tech', 'gadgets', 'wearable', 'practical'],
    minInr: 950,
    maxInr: 2200,
    personalTouch: 'A daily lifesaver if low battery or tangled cords annoy them.',
    shortAction: 'Choose a pocketable 10,000 mAh USB-C power bank or structured cord organiser.',
    checkBeforeBuying: 'Verify USB-C vs. Lightning cable compatibility for their phone.',
  }),
  item({
    id: 'tech-monitor-light-bar',
    title: 'Minimalist desk light bar or ergonomic stand',
    category: 'tech',
    tags: ['tech', 'workspace', 'gadgets'],
    minInr: 1900,
    maxInr: 4500,
    personalTouch: 'Instantly upgrades late-night study, work, or gaming sessions.',
    shortAction: 'Pick a glare-free clip-on monitor lamp or solid aluminium laptop stand.',
    checkBeforeBuying: 'Check whether they work mostly on a laptop or an external monitor.',
  }),
]);

export function validateCatalogue(catalogue = GIFT_CATALOGUE, now = new Date()) {
  const errors = [];
  const seenIds = new Set();
  const maxAgeDays = 180;
  const nowMs = now instanceof Date ? now.getTime() : Date.parse(now);

  for (const entry of catalogue) {
    if (!entry.id || typeof entry.id !== 'string') {
      errors.push('Entry missing string id');
      continue;
    }
    if (seenIds.has(entry.id)) {
      errors.push(`Duplicate catalogue id: ${entry.id}`);
    }
    seenIds.add(entry.id);

    for (const field of ['title', 'category', 'personalTouch', 'shortAction', 'checkBeforeBuying', 'estimateDate']) {
      if (!entry[field] || typeof entry[field] !== 'string') {
        errors.push(`${entry.id}: missing required field ${field}`);
      }
    }
    if (!Array.isArray(entry.tags) || entry.tags.length === 0) {
      errors.push(`${entry.id}: tags must be a non-empty array`);
    }
    if (
      !Array.isArray(entry.priceRangePaise) ||
      entry.priceRangePaise.length !== 2 ||
      !Number.isInteger(entry.priceRangePaise[0]) ||
      !Number.isInteger(entry.priceRangePaise[1]) ||
      entry.priceRangePaise[0] < 0 ||
      entry.priceRangePaise[1] < entry.priceRangePaise[0]
    ) {
      errors.push(`${entry.id}: invalid priceRangePaise`);
    }
    if (entry.currency !== 'INR' || entry.market !== 'IN') {
      errors.push(`${entry.id}: unexpected currency/market`);
    }
    const estMs = Date.parse(entry.estimateDate);
    if (Number.isNaN(estMs)) {
      errors.push(`${entry.id}: invalid estimateDate ${entry.estimateDate}`);
    } else if (Number.isFinite(nowMs)) {
      const ageDays = (nowMs - estMs) / (1000 * 60 * 60 * 24);
      if (ageDays > maxAgeDays) {
        errors.push(`${entry.id}: stale estimateDate (${Math.round(ageDays)} days old)`);
      }
    }
  }

  return { valid: errors.length === 0, errors, count: catalogue.length };
}
