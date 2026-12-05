import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { formatMoney } from '../lib/broke-club-v1.js';

export function AnimatedCashCounter({
  cash,
  aura,
  day,
  round,
  totalRounds,
  lastDelta,
}) {
  const [displayCash, setDisplayCash] = useState(cash);

  useEffect(() => {
    const start = displayCash;
    const diff = cash - start;
    if (diff === 0) return;
    const duration = 320;
    const t0 = performance.now();
    let raf;

    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayCash(Math.round(start + diff * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cash]);

  const progressPct = Math.min(100, Math.round((round / totalRounds) * 100));

  return (
    <motion.div
      className="qp-hud"
      initial={{ opacity: 0, y: -14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
    >
      <div className="qp-hud-row">
        <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 12, fontWeight: 700 }}>
          DAY {day} / 100 · Q{Math.min(round + 1, totalRounds)}/{totalRounds}
        </span>

        <div className="qp-hud-chips">
          <motion.div
            className={`qp-chip ${cash <= 20000 ? 'danger' : ''}`}
            animate={cash <= 0 ? { scale: [1, 1.08, 1] } : {}}
            transition={{ duration: 0.35 }}
          >
            <span>{formatMoney(displayCash)}</span>
            <AnimatePresence>
              {lastDelta && lastDelta.cost > 0 && (
                <motion.span
                  key={`cash-${lastDelta.id}`}
                  className="qp-float-delta"
                  initial={{ opacity: 0, y: 6, scale: 0.85 }}
                  animate={{ opacity: 1, y: -6, scale: 1 }}
                  exit={{ opacity: 0, y: -18 }}
                  transition={{ duration: 0.45 }}
                >
                  −{formatMoney(lastDelta.cost)}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>

          <div className="qp-chip aura">
            <span>{aura} aura</span>
            <AnimatePresence>
              {lastDelta && (
                <motion.span
                  key={`aura-${lastDelta.id}`}
                  className="qp-float-delta"
                  initial={{ opacity: 0, y: 6, scale: 0.85 }}
                  animate={{ opacity: 1, y: -6, scale: 1 }}
                  exit={{ opacity: 0, y: -18 }}
                  transition={{ duration: 0.45 }}
                >
                  {lastDelta.auraDelta > 0 ? '+' : ''}
                  {lastDelta.auraDelta}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <div className="qp-progress-track" aria-hidden="true">
        <motion.div
          className="qp-progress-fill"
          initial={{ width: 0 }}
          animate={{ width: `${progressPct}%` }}
          transition={{ type: 'spring', stiffness: 200, damping: 24 }}
        />
      </div>
    </motion.div>
  );
}
