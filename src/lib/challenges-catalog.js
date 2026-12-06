// Hintboxd host-only disguise-quiz catalog (NEVER imported by /play.html).
// Public quiz metadata comes from quiz-registry.js; host gift descriptions live strictly here.

import { ACTIVE_QUIZ_ID, ACTIVE_QUIZ_VERSION, QUIZ_REGISTRY } from './quiz-registry.js';

const BROKE_CLUB_PUBLIC = QUIZ_REGISTRY['broke-club/2'];

export const DEFAULT_QUIZ_ID = ACTIVE_QUIZ_ID;

export const CHALLENGES = Object.freeze([
  {
    id: 'broke-club',
    title: BROKE_CLUB_PUBLIC.title,
    tagline: BROKE_CLUB_PUBLIC.publicSubtitle,
    sharePrompt: BROKE_CLUB_PUBLIC.sharePrompt,
    meta: BROKE_CLUB_PUBLIC.durationLabel,
    poster: '/posters/broke-club.jpg',
    accent: '#ea7256',
    playable: true,
    version: ACTIVE_QUIZ_VERSION,
    badge: 'Ready · v2',
    categoryGroup: 'Everyday interests',
    clueLine: 'Uncovers everyday interests across music, photography, cosy evenings, style, food, tech, and outings.',
    disguise: 'A playful $10M visual spending quiz on QuizPop! with image cards and personality verdicts.',
    uncovers: [
      'Music',
      'Photography',
      'Cosy evenings',
      'Creative time',
      'Personal style',
      'Food & treats',
      'Tech & desk',
      'Experiences',
    ],
    samplePrompts: [
      'Your bank app suddenly shows $10,000,000. What is your very first move?',
      'Your one free sponsor drop arrives at your doorstep today. Pick yours.',
      'Your luggage vanishes at the airport. What do you replace first with VIP delivery?',
    ],
  },
  {
    id: 'aura-check',
    title: 'Aura Check',
    tagline: 'Every micro-decision earns or destroys social aura.',
    meta: '15 questions · 2 min disguise',
    poster: '/posters/aura-check.jpg',
    accent: '#d95878',
    playable: false,
    badge: 'Coming soon',
    categoryGroup: 'Style & accessories',
    clueLine: 'Designed to uncover jewellery, fragrance notes, colour palettes, and everyday aesthetic picks.',
    disguise: 'A cheeky social-status quiz about awkward moments and quiet flexes.',
    uncovers: ['Personal style', 'Fragrances', 'Accessories', 'Aesthetic vibe'],
    samplePrompts: [
      'You wave back at someone waving at the person behind you. Recover.',
      'Group photo drops and only you blinked. Next move?',
    ],
  },
  {
    id: 'night-shift',
    title: 'Night Shift',
    tagline: '3 AM city chaos. Can they survive until sunrise?',
    meta: '15 questions · 2 min disguise',
    poster: '/posters/night-shift.jpg',
    accent: '#7a8fe8',
    playable: false,
    badge: 'Coming soon',
    clueLine: 'Planned for late-night snacks, ambient room lighting, and solo comforts.',
    disguise: 'A late-night city survival quiz with chaotic 3 AM detours.',
    uncovers: ['Late-night snacks', 'Ambient lighting', 'Cosy comforts', 'Solo hobbies'],
    samplePrompts: [
      'A stray cat leads you into an all-night diner. Order first.',
      'The last train skips your station. Plan B?',
    ],
  },
  {
    id: 'survival-mode',
    title: 'Survival Mode',
    tagline: 'The apocalypse starts on a Tuesday. Pack fast.',
    meta: '15 questions · 2 min disguise',
    poster: '/posters/survival-mode.jpg',
    accent: '#57b89c',
    playable: false,
    badge: 'Coming soon',
    clueLine: 'Planned for everyday carry, travel gear, and practical problem-solvers.',
    disguise: 'A tongue-in-cheek end-of-the-world packing & survival game.',
    uncovers: ['Everyday carry', 'Outdoors & travel', 'Practical gear', 'Comfort essentials'],
    samplePrompts: [
      'You have 90 seconds to grab one backpack item before leaving town.',
      'Your best friend volunteers to drive the getaway van. Trust them?',
    ],
  },
  {
    id: 'main-character',
    title: 'Main Character',
    tagline: 'A film crew follows their chaotic week. Stay iconic.',
    meta: '15 questions · 2 min disguise',
    poster: '/posters/main-character.jpg',
    accent: '#e85d68',
    playable: false,
    badge: 'Coming soon',
    clueLine: 'Planned for books, cinema, music taste, and sentimental keepsakes.',
    disguise: 'A dramatic movie-protagonist personality quiz.',
    uncovers: ['Books & film', 'Music taste', 'Dream outings', 'Sentimental keepsakes'],
    samplePrompts: [
      'Your entrance music plays every time you walk into a room. Pick the vibe.',
      'Plot twist at dinner: everyone looks at you for a speech.',
    ],
  },
]);

export function getActiveChallenges() {
  return CHALLENGES.filter((c) => c.playable);
}

export function getChallengeById(id) {
  return CHALLENGES.find((c) => c.id === id) || CHALLENGES.find((c) => c.id === DEFAULT_QUIZ_ID) || CHALLENGES[0];
}
