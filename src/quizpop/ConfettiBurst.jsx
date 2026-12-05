import React, { useMemo } from 'react';
import { motion } from 'framer-motion';

const PIECES = ['💸', '✨', '🎉', '🔥', '👑', '💥', '🪙', '🍿'];

export function ConfettiBurst({ active }) {
  const particles = useMemo(
    () =>
      Array.from({ length: 24 }, (_, idx) => ({
        id: idx,
        emoji: PIECES[idx % PIECES.length],
        left: `${6 + ((idx * 17) % 88)}%`,
        delay: (idx % 6) * 0.08,
        drift: ((idx % 5) - 2) * 34,
        rotate: ((idx % 2 === 0 ? 1 : -1) * (180 + idx * 19)),
        duration: 1.7 + (idx % 4) * 0.25,
      })),
    [],
  );

  if (!active) return null;

  return (
    <div className="qp-confetti-layer" aria-hidden="true">
      {particles.map((p) => (
        <motion.span
          key={p.id}
          style={{
            position: 'absolute',
            top: -32,
            left: p.left,
            fontSize: 24,
          }}
          initial={{ y: -20, x: 0, opacity: 1, rotate: 0, scale: 0.8 }}
          animate={{
            y: '105vh',
            x: p.drift,
            opacity: [1, 1, 0],
            rotate: p.rotate,
            scale: [0.9, 1.2, 0.9],
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            ease: 'easeIn',
          }}
        >
          {p.emoji}
        </motion.span>
      ))}
    </div>
  );
}
