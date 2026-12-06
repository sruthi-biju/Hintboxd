import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Gift, Lock, User, X } from 'lucide-react';

export function CreateLinkModal({ open, busy, error, onClose, onConfirm }) {
  const [recipientName, setRecipientName] = useState('');
  const [occasion, setOccasion] = useState('');

  useEffect(() => {
    if (open) {
      setRecipientName('');
      setOccasion('');
    }
  }, [open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (busy) return;
    onConfirm({ recipientName: recipientName.trim(), occasion: occasion.trim() });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="hb-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => !busy && onClose()}
          role="dialog"
          aria-modal="true"
          aria-label="Create a secret quiz link"
        >
          <motion.div
            className="hb-modal"
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ type: 'spring', stiffness: 330, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span className="hb-eyebrow" style={{ marginBottom: 0 }}>
                <Gift size={13} /> NEW SECRET QUIZ · BROKE CLUB
              </span>
              <button
                type="button"
                className="hb-icon-close"
                disabled={busy}
                onClick={onClose}
                aria-label="Close create link dialog"
              >
                <X size={16} />
              </button>
            </div>

            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 28, margin: '4px 0 6px' }}>
              Who are you sending this to?
            </h2>
            <p style={{ margin: '0 0 18px', fontSize: 14, color: 'var(--hb-muted)', lineHeight: 1.55 }}>
              Add their name so you can easily find their progress and unwrapped gift clues later in <strong>My links</strong>.
            </p>

            <form onSubmit={handleSubmit}>
              <label className="hb-field-label" htmlFor="recipient-name-input">
                <User size={13} /> Recipient’s name (optional)
              </label>
              <input
                id="recipient-name-input"
                type="text"
                className="hb-input hb-input-sans"
                placeholder="e.g. Maya, Alex, Mom…"
                maxLength={60}
                autoFocus
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                disabled={busy}
              />

              <label className="hb-field-label" htmlFor="recipient-occasion-input" style={{ marginTop: 10 }}>
                Occasion or note (optional)
              </label>
              <input
                id="recipient-occasion-input"
                type="text"
                className="hb-input hb-input-sans"
                placeholder="e.g. Birthday · Dec 30"
                maxLength={60}
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                disabled={busy}
              />

              <div className="hb-privacy-hint">
                <Lock size={13} />
                <span>
                  Saved only in your browser’s <strong>My links</strong> — never sent to the server or shown on their QuizPop! link.
                </span>
              </div>

              {error && (
                <p style={{ color: '#ff9ba6', fontSize: 13.5, margin: '10px 0 0' }}>{error}</p>
              )}

              <div style={{ display: 'flex', gap: 10, marginTop: 20, flexWrap: 'wrap' }}>
                <motion.button
                  type="submit"
                  className="hb-btn-primary"
                  style={{ flex: 1 }}
                  disabled={busy}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                >
                  {busy ? 'Creating secret link…' : 'Create secret link'} <ArrowRight size={16} />
                </motion.button>
                <button
                  type="button"
                  className="hb-btn-secondary"
                  disabled={busy}
                  onClick={onClose}
                >
                  Cancel
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
