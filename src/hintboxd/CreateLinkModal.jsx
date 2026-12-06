import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, Gift, Lock, User, Wallet, X } from 'lucide-react';
import { BUDGET_OPTIONS } from '../lib/gift-engine.js';

export function CreateLinkModal({
  open,
  busy,
  error,
  activeLinkCount = 0,
  maxActiveLinks = 3,
  onOpenMyLinks,
  onClose,
  onConfirm,
}) {
  const [recipientName, setRecipientName] = useState('');
  const [occasion, setOccasion] = useState('');
  const [budgetMaxInr, setBudgetMaxInr] = useState(null); // null = Flexible
  const atLimit = activeLinkCount >= maxActiveLinks;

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
                <Gift size={13} /> FIND A GIFT · {activeLinkCount}/{maxActiveLinks} ACTIVE LINKS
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

            {atLimit ? (
              <div>
                <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 26, margin: '4px 0 8px' }}>
                  Active link limit reached ({activeLinkCount}/{maxActiveLinks})
                </h2>
                <div className="hb-privacy-hint" style={{ borderColor: 'rgba(255,155,166,0.35)', background: 'rgba(255,107,129,0.08)' }}>
                  <AlertTriangle size={15} style={{ flexShrink: 0, color: '#ff9ba6' }} />
                  <span>
                    You can have up to {maxActiveLinks} active quiz links at a time. Revoke or delete one of your existing links in <strong>My links</strong> to free up a slot immediately.
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="hb-btn-primary"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => {
                      onClose();
                      onOpenMyLinks?.();
                    }}
                  >
                    Go to My links <ArrowRight size={15} />
                  </button>
                  <button type="button" className="hb-btn-secondary" onClick={onClose}>
                    Close
                  </button>
                </div>
              </div>
            ) : (
            <>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 27, margin: '4px 0 6px' }}>
              Create your private link
            </h2>
            <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--hb-muted)', lineHeight: 1.55 }}>
              Add an optional nickname and INR budget cap to filter gift ideas later. Do not enter email addresses or phone numbers.
            </p>

            <form onSubmit={handleSubmit}>
              <label className="hb-field-label" htmlFor="recipient-name-input">
                <User size={13} /> Nickname (optional · synced to your account across devices)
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
                  Nickname and budget sync privately to your signed-in account across devices — never shown on QuizPop!. Link expires automatically in 30 days.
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
            </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
