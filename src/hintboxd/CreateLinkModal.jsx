import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Gift, Lock, User, Wallet, X } from 'lucide-react';
import { BUDGET_OPTIONS } from '../lib/gift-engine.js';

export function CreateLinkModal({ open, busy, error, onClose, onConfirm }) {
  const [recipientName, setRecipientName] = useState('');
  const [occasion, setOccasion] = useState('');
  const [budgetMaxInr, setBudgetMaxInr] = useState(null); // null = Flexible

  useEffect(() => {
    if (open) {
      setRecipientName('');
      setOccasion('');
      setBudgetMaxInr(null);
    }
  }, [open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (busy) return;
    onConfirm({
      recipientName: recipientName.trim(),
      occasion: occasion.trim(),
      budgetMaxInr,
    });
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
                <Gift size={13} /> FIND A GIFT · BROKE CLUB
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

            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 27, margin: '4px 0 6px' }}>
              Create your private link
            </h2>
            <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--hb-muted)', lineHeight: 1.55 }}>
              Add an optional nickname and INR budget cap to filter gift ideas later. No contact details needed.
            </p>

            <form onSubmit={handleSubmit}>
              <label className="hb-field-label" htmlFor="recipient-name-input">
                <User size={13} /> Nickname (optional · stays on this device)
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

              <label className="hb-field-label" htmlFor="recipient-occasion-input" style={{ marginTop: 8 }}>
                Occasion note (optional)
              </label>
              <input
                id="recipient-occasion-input"
                type="text"
                className="hb-input hb-input-sans"
                placeholder="e.g. Dec 30"
                maxLength={60}
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                disabled={busy}
              />

              <div style={{ marginTop: 12 }}>
                <span className="hb-field-label">
                  <Wallet size={13} /> Gift budget cap (optional · editable later)
                </span>
                <div className="hb-budget-chips" role="group" aria-label="Optional INR budget">
                  {BUDGET_OPTIONS.map((opt) => {
                    const selected = budgetMaxInr === opt.maxInr;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`hb-budget-chip ${selected ? 'active' : ''}`}
                        aria-pressed={selected}
                        disabled={busy}
                        onClick={() => setBudgetMaxInr(opt.maxInr)}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="hb-privacy-hint">
                <Lock size={13} />
                <span>
                  Nickname and budget stay strictly on your device — never sent to the server or shown on QuizPop!. Link expires automatically in 30 days.
                </span>
              </div>

              {error && (
                <p style={{ color: '#ff9ba6', fontSize: 13.5, margin: '10px 0 0' }}>{error}</p>
              )}

              <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
                <motion.button
                  type="submit"
                  className="hb-btn-primary"
                  style={{ flex: 1 }}
                  disabled={busy}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                >
                  {busy ? 'Creating link…' : 'Create link'} <ArrowRight size={16} />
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
