// Challenge poster catalog for Hintboxd showcase & host carousel.
// Only Broke Club (v1) is playable in P0; upcoming challenges are preview-only teasers.

export const CHALLENGES = Object.freeze([
  {
    id: 'night-shift',
    title: 'Night Shift',
    tagline: '3 AM city chaos. Can you survive until sunrise?',
    meta: '25 questions · 4 min',
    poster: '/posters/night-shift.jpg',
    accent: '#5f86b8',
    playable: false,
    badge: 'Coming soon',
    samplePrompts: [
      'A stray cat leads you into an all-night diner. Order first.',
      'The last metro skips your station. Plan B?',
    ],
  },
  {
    id: 'aura-check',
    title: 'Aura Check',
    tagline: 'Every micro-decision costs or earns pure social aura.',
    meta: '24 questions · 4 min',
    poster: '/posters/aura-check.jpg',
    accent: '#c45b84',
    playable: false,
    badge: 'Coming soon',
    samplePrompts: [
      'You wave back at someone waving at the person behind you. Recover.',
      'Group photo drops and only you blinked. Next move?',
    ],
  },
  {
    id: 'broke-club',
    title: 'Broke Club',
    tagline: '₹100 crore. How fast can you go broke?',
    meta: '30 questions · 5 min',
    poster: '/posters/broke-club.jpg',
    accent: '#c8682b',
    playable: true,
    version: 1,
    badge: 'Playable · v1',
    samplePrompts: [
      'Your bank confirms the money is real. First move?',
      'Your sibling wants ₹50,000. Handle it.',
      'Pick a free sponsor drop.',
    ],
  },
  {
    id: 'survival-mode',
    title: 'Survival Mode',
    tagline: 'The apocalypse starts on a Tuesday. Pack fast.',
    meta: '28 questions · 5 min',
    poster: '/posters/survival-mode.jpg',
    accent: '#4f9a83',
    playable: false,
    badge: 'Coming soon',
    samplePrompts: [
      'You have 90 seconds to grab one backpack item before leaving town.',
      'Your sibling volunteers to drive the getaway van. Trust them?',
    ],
  },
  {
    id: 'main-character',
    title: 'Main Character',
    tagline: 'A film crew follows your chaotic week. Stay iconic.',
    meta: '26 questions · 4 min',
    poster: '/posters/main-character.jpg',
    accent: '#c73e4c',
    playable: false,
    badge: 'Coming soon',
    samplePrompts: [
      'Your entrance music plays every time you walk into a room. Pick the vibe.',
      'Plot twist at dinner: everyone looks at you for a speech.',
    ],
  },
]);

export const DEFAULT_CHALLENGE_INDEX = 2; // Broke Club centered
