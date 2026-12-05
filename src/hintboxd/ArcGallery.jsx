import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const ARC_SCENES = [
  {
    emoji: '🏝️',
    label: 'Island impulse',
    round: 'Round 01',
    teaser: 'Your bank confirms ₹100 crore is real. Buy an island or screenshot it?',
    poster: '/posters/broke-club.jpg',
  },
  {
    emoji: '🎧',
    label: '2% battery',
    round: 'Round 05',
    teaser: 'Your phone dies at 2%. Music cut off, lost the shot, or lost your streak?',
    poster: '/posters/aura-check.jpg',
  },
  {
    emoji: '🏦',
    label: 'Buy their bank',
    round: 'Round 08',
    teaser: 'Your sibling asks for ₹50,000. Demand a pitch deck or buy their entire bank?',
    poster: '/posters/broke-club.jpg',
  },
  {
    emoji: '📷',
    label: 'Sponsor drop',
    round: 'Round 10',
    teaser: 'Pick a free sponsor drop — zero cash penalty, pure taste.',
    poster: '/posters/main-character.jpg',
  },
  {
    emoji: '🗼',
    label: 'Tokyo arcades',
    round: 'Round 14',
    teaser: 'Pick the destination: Tokyo arcades, mountain cabin, private yacht, or Seoul.',
    poster: '/posters/night-shift.jpg',
  },
  {
    emoji: '🤡',
    label: 'Clown army',
    round: 'Round 28',
    teaser: 'Your sibling is winning. Billboard roast or hire a full clown army?',
    poster: '/posters/survival-mode.jpg',
  },
  {
    emoji: '🚀',
    label: 'Day 100 chaos',
    round: 'Round 30',
    teaser: 'Day 100 finale: cake at home, rooftop party, or a ₹24 Cr trip to space?',
    poster: '/posters/main-character.jpg',
  },
];

export function ArcGallery({ title, subtitle, pillars = [], onSelect }) {
  const [hoveredIdx, setHoveredIdx] = useState(3);
  const [vw, setVw] = useState(typeof window !== 'undefined' ? window.innerWidth : 1200);

  useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Responsive spacing so all 7 cards stay strictly inside the arch container with zero overlap
  const xStep = vw <= 420 ? 40 : vw <= 760 ? 64 : 92;
  const archLift = vw <= 420 ? 34 : vw <= 760 ? 52 : 68;
  const activeScene = ARC_SCENES[hoveredIdx] || ARC_SCENES[3];

  return (
    <section className="hb-arc-section" aria-label={title}>
      <div className="hb-arc-panel">
        <div className="hb-arc-grid-bg" aria-hidden="true" />
        <div className="hb-arc-glow" aria-hidden="true" />

        {/* Arch cards stay strictly inside this stage — never overlapping text below */}
        <div className="hb-arc-stage">
          {ARC_SCENES.map((scene, idx) => {
            const mid = (ARC_SCENES.length - 1) / 2; // 3
            const rel = idx - mid; // -3..3
            const norm = rel / mid; // -1..1
            const angleDeg = rel * 11;
            const x = rel * xStep;
            // Center rises highest (-archLift), outer edges sit cleanly at 0 (never negative-below!)
            const y = -(1 - norm * norm) * archLift;
            const isSelected = idx === hoveredIdx;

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
                transition={{
                  type: 'spring',
                  stiffness: 270,
                  damping: 22,
                }}
                onMouseEnter={() => setHoveredIdx(idx)}
                onFocus={() => setHoveredIdx(idx)}
                onClick={() => {
                  setHoveredIdx(idx);
                  onSelect && onSelect(scene);
                }}
                aria-label={`${scene.round}: ${scene.label}`}
              >
                <img src={scene.poster} alt="" aria-hidden="true" />
                <div className="hb-arc-tile-scrim" aria-hidden="true" />
                <span className="hb-arc-tile-emoji" aria-hidden="true">
                  {scene.emoji}
                </span>
                <span className="hb-arc-tile-label">{scene.label}</span>
              </motion.button>
            );
          })}
        </div>

        {/* Live round preview synced to the hovered/active arc card */}
        <div className="hb-arc-spotlight">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeScene.label}
              className="hb-arc-spotlight-pill"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <span className="hb-arc-spotlight-round">{activeScene.round}</span>
              <span className="hb-arc-spotlight-text">{activeScene.teaser}</span>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Clean, fully separated caption below the arch */}
        <motion.div
          className="hb-arc-caption"
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4 }}
        >
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </motion.div>

        {pillars.length > 0 && (
          <div className="hb-arc-pillars">
            {pillars.map((item) => (
              <div key={item.label} className="hb-arc-pillar">
                <div className="hb-arc-pillar-val">{item.value}</div>
                <div className="hb-arc-pillar-label">{item.label}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
