import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Gift } from 'lucide-react';
import { QUIZ_ART_MANIFEST } from '../lib/quiz-art-manifest.js';
import { ResponsiveImage } from '../components/ResponsiveImage.jsx';

const DECODER_EXAMPLES = [
  {
    label: '2% battery',
    round: 'Choice 03 · FREE',
    decoyChoice: '“Phone hits 2% — My playlist cutting off mid-song”',
    clueCategory: 'Music & Audio',
    giftIdea: 'Custom vinyl playlist print, live concert tickets together, or a sleek audio carry case.',
    checkNote: 'Check their favourite artist and whether they already own good headphones.',
    image: '/quiz-art/music-headphones.jpg',
  },
  {
    label: 'Sponsor drop',
    round: 'Choice 05 · FREE',
    decoyChoice: '“Free sponsor drop — Vintage instant film camera”',
    clueCategory: 'Photography & Memories',
    giftIdea: 'Printed mini album of shared memories, instant film packs, or an aesthetic woven strap.',
    checkNote: 'Check if they already own a camera and just need film before buying hardware.',
    image: '/quiz-art/instant-camera.jpg',
  },
  {
    label: 'Lost luggage',
    round: 'Choice 12 · FREE',
    decoyChoice: '“Replace first — My journal and favourite pens”',
    clueCategory: 'Creative Time & Making',
    giftIdea: 'Dotted journal with quality brush pens, curated stationery, or a pottery workshop.',
    checkNote: 'Check which medium they actually use so you do not duplicate supplies.',
    image: '/quiz-art/journal-pens.jpg',
  },
  {
    label: 'Car colour',
    round: 'Choice 09 · FREE',
    decoyChoice: '“Weekend getaway car — Deep forest green”',
    clueCategory: 'Colour Palette Cue',
    giftIdea: 'Guides the exact shade for bags, desk mats, throws, or wrapping paper.',
    checkNote: 'Free choice with zero cash penalty — pure aesthetic preference.',
    image: '/quiz-art/forest-green.jpg',
  },
  {
    label: '20 min boarding',
    round: 'Choice 08 · FREE',
    decoyChoice: '“Vanish before boarding — Airport bookshop & stationery”',
    clueCategory: 'Cosy Evenings & Comfort',
    giftIdea: 'Special-edition book from an author they love paired with a soft throw or reading light.',
    checkNote: 'Peek at their shelf or reading list to avoid buying a duplicate title.',
    image: '/quiz-art/indie-bookshop.jpg',
  },
  {
    label: 'Quiet flex',
    round: 'Choice 13 · FREE',
    decoyChoice: '“Quiet flex — Someone remembered I mentioned this”',
    clueCategory: 'Gift Sensibility',
    giftIdea: 'Sentimental, personal-memory gifts will land 10x harder than an expensive generic item.',
    checkNote: 'Pair any main gift with a small callback to an inside joke or shared memory.',
    image: '/quiz-art/scrapbook-memories.jpg',
  },
  {
    label: 'Final upgrade',
    round: 'Choice 15 · FREE',
    decoyChoice: '“Final free upgrade — Dream minimalist desk setup”',
    clueCategory: 'Tech & Desk Setup',
    giftIdea: 'Ambient monitor light bar, wrist rest, colour-matched desk mat, or cable organiser.',
    checkNote: 'Check their device ecosystem and desk colour palette before ordering.',
    image: '/quiz-art/desk-setup.jpg',
  },
];

export function ClueArcShowcase({ onTryCreate }) {
  const [selectedIdx, setSelectedIdx] = useState(1);
  const [vw, setVw] = useState(typeof window !== 'undefined' ? window.innerWidth : 1200);

  useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const xStep = vw <= 420 ? 40 : vw <= 760 ? 64 : 92;
  const archLift = vw <= 420 ? 32 : vw <= 760 ? 48 : 66;
  const active = DECODER_EXAMPLES[selectedIdx] || DECODER_EXAMPLES[1];

  return (
    <section className="hb-arc-section" aria-label="Inside the secret gift decoder">
      <div className="hb-arc-panel">
        <div className="hb-arc-grid-bg" aria-hidden="true" />
        <div className="hb-arc-glow" aria-hidden="true" />

        <div className="hb-arc-header">
          <span className="hb-eyebrow">
            <Gift size={13} /> INSIDE THE SECRET DECODER
          </span>
          <h2>See how playful answers turn into a full gift-picking guide</h2>
          <p>Hover or tap any card in the arch to watch how Hintboxd translates a quiz choice into gift predictions.</p>
        </div>

        <div className="hb-arc-stage">
          {DECODER_EXAMPLES.map((scene, idx) => {
            const mid = (DECODER_EXAMPLES.length - 1) / 2;
            const rel = idx - mid;
            const norm = rel / mid;
            const angleDeg = rel * 11;
            const x = rel * xStep;
            const y = -(1 - norm * norm) * archLift;
            const isSelected = idx === selectedIdx;

            return (
              <motion.button
                key={scene.label}
                type="button"
                className={`hb-arc-tile ${isSelected ? 'is-selected' : ''}`}
                style={{ zIndex: isSelected ? 30 : 15 - Math.abs(rel) }}
                initial={{ opacity: 0, y: 24, scale: 0.85 }}
                whileInView={{
                  opacity: 1,
                  x,
                  y: isSelected ? y - 14 : y,
                  rotate: isSelected ? 0 : angleDeg,
                  scale: isSelected ? 1.14 : 1,
                }}
                viewport={{ once: true, amount: 0.25 }}
                whileHover={{
                  y: y - 18,
                  scale: 1.18,
                  rotate: 0,
                  zIndex: 35,
                }}
                transition={{ type: 'spring', stiffness: 270, damping: 22 }}
                onMouseEnter={() => setSelectedIdx(idx)}
                onFocus={() => setSelectedIdx(idx)}
                onClick={() => setSelectedIdx(idx)}
                aria-label={`Inspect clue: ${scene.label}`}
              >
                <ResponsiveImage
                  src={scene.image}
                  entry={QUIZ_ART_MANIFEST[scene.image]}
                  alt=""
                  ariaHidden
                  sizes="(max-width: 640px) 110px, 160px"
                  loading="lazy"
                />
                <div className="hb-arc-tile-scrim" aria-hidden="true" />
                <span className="hb-arc-tile-label">{scene.label}</span>
              </motion.button>
            );
          })}
        </div>

        <div className="hb-decoder-wrap">
          <AnimatePresence mode="wait">
            <motion.div
              key={active.label}
              className="hb-decoder-card"
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.22 }}
            >
              <div className="hb-decoder-col decoy">
                <span className="hb-decoder-tag">WHAT THEY TAP ON QUIZPOP! · {active.round}</span>
                <div className="hb-decoder-choice">{active.decoyChoice}</div>
                <span className="hb-decoder-note">Feels like a normal visual moodboard quiz choice.</span>
              </div>

              <div className="hb-decoder-arrow" aria-hidden="true">
                <ArrowRight size={20} />
              </div>

              <div className="hb-decoder-col unwrap">
                <span className="hb-decoder-tag gold">WHAT YOU UNWRAP · {active.clueCategory}</span>
                <div className="hb-decoder-idea">{active.giftIdea}</div>
                <span className="hb-decoder-note">Check first: {active.checkNote}</span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {onTryCreate && (
          <div style={{ marginTop: 26, position: 'relative', zIndex: 3 }}>
            <motion.button
              type="button"
              className="hb-btn-primary"
              whileHover={{ scale: 1.04, y: -2 }}
              whileTap={{ scale: 0.96 }}
              onClick={onTryCreate}
            >
              Create a secret link now <ArrowRight size={16} />
            </motion.button>
          </div>
        )}
      </div>
    </section>
  );
}
