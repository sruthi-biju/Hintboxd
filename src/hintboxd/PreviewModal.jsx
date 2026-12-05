import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Gift, Sparkles, X } from 'lucide-react';

export function PreviewModal({ challenge, onClose, actionLabel, onAction }) {
  return (
    <AnimatePresence>
      {challenge && (
        <motion.div
          className="hb-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={`${challenge.title} disguise preview`}
        >
          <motion.div
            className="hb-modal"
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <span className="hb-eyebrow">
                <Sparkles size={13} /> DISGUISE PREVIEW · {challenge.badge}
              </span>
              <button
                type="button"
                className="hb-btn-secondary"
                style={{ padding: '6px 10px' }}
                onClick={onClose}
                aria-label="Close preview"
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <img
                src={challenge.poster}
                alt={challenge.title}
                style={{
                  width: 118,
                  aspectRatio: '2 / 3',
                  objectFit: 'cover',
                  borderRadius: 10,
                  border: '1px solid rgba(244,201,119,0.35)',
                }}
              />
              <div style={{ flex: 1, minWidth: 200 }}>
                <h2 style={{ fontFamily: "'Playfair Display', serif", margin: '0 0 6px', fontSize: 28 }}>
                  {challenge.title}
                </h2>
                <p style={{ margin: '0 0 8px', fontWeight: 700, color: 'var(--hb-cream)' }}>
                  {challenge.disguise}
                </p>
                <p style={{ margin: 0, color: 'var(--hb-muted)', fontSize: 13 }}>{challenge.meta}</p>
              </div>
            </div>

            {challenge.uncovers && (
              <div style={{ marginTop: 18 }}>
                <div className="hb-eyebrow">
                  <Gift size={12} /> GIFT CLUES IT UNCOVERS FOR YOU
                </div>
                <div style={{ marginTop: 6 }}>
                  {challenge.uncovers.map((tag) => (
                    <span key={tag} className="hb-pill free">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div style={{ marginTop: 18 }}>
              <div className="hb-eyebrow">SAMPLE DECOY ROUNDS THEY SEE</div>
              {challenge.samplePrompts.map((prompt, i) => (
                <div
                  key={prompt}
                  style={{
                    padding: '10px 12px',
                    marginTop: 8,
                    borderRadius: 10,
                    background: 'rgba(18,13,27,0.78)',
                    border: '1px solid var(--hb-border)',
                    fontSize: 14,
                  }}
                >
                  <span style={{ color: 'var(--hb-gold)', fontFamily: "'JetBrains Mono', monospace", marginRight: 8 }}>
                    0{i + 1}
                  </span>
                  {prompt}
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 12, marginTop: 22, flexWrap: 'wrap' }}>
              {challenge.playable ? (
                <motion.button
                  type="button"
                  className="hb-btn-primary"
                  style={{ flex: 1 }}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={onAction}
                >
                  {actionLabel}
                </motion.button>
              ) : (
                <div
                  style={{
                    flex: 1,
                    padding: '11px 14px',
                    borderRadius: 10,
                    background: 'rgba(253,246,234,0.06)',
                    color: 'var(--hb-muted)',
                    fontSize: 13,
                    textAlign: 'center',
                  }}
                >
                  Coming soon — use Broke Club today to uncover gift clues!
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
