import React from 'react';
import { motion } from 'framer-motion';

const ARC_SCENES = [
  { emoji: '🏝️', label: 'Island impulse', poster: '/posters/broke-club.jpg' },
  { emoji: '🎧', label: '2% battery', poster: '/posters/aura-check.jpg' },
  { emoji: '🏦', label: 'Buy their bank', poster: '/posters/broke-club.jpg' },
  { emoji: '📷', label: 'Sponsor drop', poster: '/posters/main-character.jpg' },
  { emoji: '🗼', label: 'Tokyo arcades', poster: '/posters/night-shift.jpg' },
  { emoji: '🤡', label: 'Clown army', poster: '/posters/survival-mode.jpg' },
  { emoji: '🚀', label: 'Day 100 chaos', poster: '/posters/main-character.jpg' },
];

export function ArcGallery({ title, subtitle, onSelect }) {
  return (
    <section className="hb-arc-section" aria-label={title}>
      <div className="hb-arc-stage">
        {ARC_SCENES.map((scene, idx) => {
          const mid = (ARC_SCENES.length - 1) / 2;
          const rel = idx - mid; // -3..3
          const angleDeg = rel * 14;
          const x = rel * 74;
          const y = Math.pow(Math.abs(rel), 1.8) * 14;

          return (
            <motion.button
              key={scene.label}
              type="button"
              className="hb-arc-tile"
              style={{ zIndex: 10 - Math.abs(rel) }}
              initial={{ opacity: 0, y: 40, scale: 0.8 }}
              whileInView={{
                opacity: 1,
                x,
                y: -20 + y,
                rotate: angleDeg,
                scale: 1,
              }}
              viewport={{ once: true, amount: 0.3 }}
              whileHover={{
                y: -46 + y,
                scale: 1.16,
                rotate: 0,
                zIndex: 30,
              }}
              transition={{
                type: 'spring',
                stiffness: 260,
                damping: 20,
                delay: idx * 0.04,
              }}
              onClick={() => onSelect && onSelect(scene)}
            >
              <img src={scene.poster} alt="" aria-hidden="true" />
              <span className="hb-arc-tile-emoji" aria-hidden="true">
                {scene.emoji}
              </span>
              <span className="hb-arc-tile-label">{scene.label}</span>
            </motion.button>
          );
        })}
      </div>

      <motion.div
        className="hb-arc-caption"
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45 }}
      >
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </motion.div>
    </section>
  );
}
