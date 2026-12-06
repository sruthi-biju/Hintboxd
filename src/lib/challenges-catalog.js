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
    clueLine: 'Uncovers personal style, colour palette, everyday likes, comfort vs. adventure, and how they love to be gifted.',
    disguise: 'A playful $10M visual spending quiz on QuizPop! with image cards and personality verdicts.',
    uncovers: [
      'Personal style',
      'Colour palette',
      'Everyday likes',
      'Comfort vs. adventure',
      'Aesthetic vibe',
      'Gift sensibility',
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
    clueLine: 'Designed to uncover aesthetic vibe, personal style, colour palette, and subtle everyday preferences.',
    disguise: 'A cheeky social-status quiz about awkward moments and quiet flexes.',
    uncovers: ['Personal style', 'Aesthetic vibe', 'Colour palette', 'Signature details', 'Everyday likes'],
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
    clueLine: 'Planned to uncover cosy comforts, unwind routines, mood and ambience preferences, and go-to treats.',
    disguise: 'A late-night city survival quiz with chaotic 3 AM detours.',
    uncovers: ['Cosy aesthetic', 'Comfort likes', 'Unwind vibe', 'Mood & ambience', 'Treat preferences'],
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
    clueLine: 'Planned to uncover practical tastes, everyday essentials, adventure style, and what they value most.',
    disguise: 'A tongue-in-cheek end-of-the-world packing & survival game.',
    uncovers: ['Practical vs. playful', 'Everyday essentials', 'Adventure style', 'Comfort priorities'],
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
    clueLine: 'Planned to uncover personal aesthetic, sentimental taste, dream experiences, and what feels most meaningful.',
    disguise: 'A dramatic movie-protagonist personality quiz.',
    uncovers: ['Personal aesthetic', 'Sentimental taste', 'Vibe & mood', 'Dream experiences', 'Thoughtful gestures'],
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
