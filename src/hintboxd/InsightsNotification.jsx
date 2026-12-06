import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Gift, Sparkles, X } from 'lucide-react';

export function InsightsNotification({ items, onOpenDossier, onDismiss, onDismissAll }) {
  if (!items || items.length === 0) return null;

  const first = items[0];
  const extraCount = items.length - 1;
  const displayName = first.recipientName || first.label || 'your recipient';

  return (
    <AnimatePresence>
      <motion.aside
        key={first.hostSecret}
        className="hb-insights-toast"
        role="status"
        aria-live="polite"
        initial={{ opacity: 0, y: -12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -12, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      >
        <div className="hb-insights-toast-icon" aria-hidden="true">
          <Sparkles size={18} />
        </div>

        <div className="hb-insights-toast-body">
          <div className="hb-insights-toast-eyebrow">
            NEW GIFT CLUES UNWRAPPED{extraCount > 0 ? ` · +${extraCount} MORE` : ''}
          </div>
          <p className="hb-insights-toast-text">
            <strong>{displayName}</strong> — results are in!
            {first.verdict ? ` (${first.verdict})` : ''}
          </p>
        </div>

        <div className="hb-insights-toast-actions">
          <motion.button
            type="button"
            className="hb-toast-cta"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => onOpenDossier(first.hostSecret)}
          >
            <Gift size={14} /> Open gift recommendations →
          </motion.button>

          <button
            type="button"
            className="hb-toast-close"
            onClick={() => (extraCount > 0 ? onDismissAll() : onDismiss(first.hostSecret))}
            aria-label="Close insights notification"
            title="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      </motion.aside>
    </AnimatePresence>
  );
}
