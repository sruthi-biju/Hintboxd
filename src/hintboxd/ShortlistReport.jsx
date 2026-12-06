import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Gift,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  BUDGET_OPTIONS,
  REPLACEMENT_REASONS,
  buildQuizEvidence,
  recommendGifts,
  replaceGiftSlot,
} from '../lib/gift-engine.js';
import { rupeesToPaise } from '../lib/gift-catalogue.js';

export function ShortlistReport({
  record,
  outcome,
  analysis,
  budgetMaxInr,
  chosenGiftId,
  excludedIds = [],
  onChangeBudget,
  onPickGift,
  onClearPick,
  onReplaceGift,
  onUndoExclusions,
  onFindAnother,
  fmtStepCash,
}) {
  const [replacingSlot, setReplacingSlot] = useState(null); // index 0..2
  const [whyOpen, setWhyOpen] = useState(false);

  const evidence = useMemo(() => buildQuizEvidence(outcome), [outcome]);
  const maxPaise = budgetMaxInr !== null && budgetMaxInr !== undefined ? rupeesToPaise(budgetMaxInr) : null;

  // Deterministic shortlist computed cleanly from current constraints
  const [slotOverrides, setSlotOverrides] = useState(null);

  // Reset slot overrides whenever budget or exclusions reset externally
  const baseShortlist = useMemo(
    () => recommendGifts(evidence, { currency: 'INR', maxPaise, excludedIds }),
    [evidence, maxPaise, excludedIds],
  );

  const activeShortlist =
    slotOverrides &&
    slotOverrides.budgetMaxInr === budgetMaxInr &&
    slotOverrides.excludedCount === excludedIds.length
      ? slotOverrides.result
      : baseShortlist;

  const handleReplace = (slotIndex, reasonId) => {
    const currentPicks = activeShortlist.picks;
    const next = replaceGiftSlot(evidence, currentPicks, slotIndex, {
      currency: 'INR',
      maxPaise,
      excludedIds,
    });
    setReplacingSlot(null);
    setSlotOverrides({
      budgetMaxInr,
      excludedCount: next.constraints.excludedIds.length,
      result: next,
    });
    if (onReplaceGift && next.replacedId) {
      onReplaceGift(next.replacedId, reasonId);
    }
  };

  const handleBudgetClick = (nextMaxInr) => {
    setSlotOverrides(null);
    setReplacingSlot(null);
    onChangeBudget(nextMaxInr);
  };

  const handleUndo = () => {
    setSlotOverrides(null);
    setReplacingSlot(null);
    onUndoExclusions();
  };

  const renderReplacePopover = (slotIndex) => (
    <div className="hb-replace-menu" role="group" aria-label="Reason for replacing gift idea">
      <span className="hb-replace-title">Replace because:</span>
      <div className="hb-replace-btns">
        {REPLACEMENT_REASONS.map((r) => (
          <button
            key={r.id}
            type="button"
            className="hb-btn-secondary"
            style={{ padding: '6px 11px', fontSize: 12 }}
            onClick={() => handleReplace(slotIndex, r.id)}
          >
            {r.label}
          </button>
        ))}
        <button
          type="button"
          className="hb-btn-secondary"
          style={{ padding: '6px 10px', fontSize: 12, opacity: 0.7 }}
          onClick={() => setReplacingSlot(null)}
        >
          Cancel
        </button>
      </div>
    </div>
  );

  return (
    <section id="gift-recommendations" className="hb-shortlist-wrap" aria-label="Gift shortlist">
      {/* Primary Mobile-First Viewport: ONE Strongest Idea */}
      <div className="hb-card amber">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="hb-eyebrow" style={{ marginBottom: 0 }}>
            <Gift size={13} /> TOP GIFT IDEA · {activeShortlist.primary?.confidenceLabel || 'SHORTLIST'}
          </span>
          <span className="hb-pill">
            {budgetMaxInr ? `Cap: ₹${budgetMaxInr.toLocaleString('en-IN')}` : 'Budget: Flexible'}
          </span>
        </div>

        {activeShortlist.primary ? (
          <motion.div
            key={activeShortlist.primary.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            style={{ marginTop: 12 }}
          >
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(25px, 4vw, 34px)', margin: '0 0 6px' }}>
                {activeShortlist.primary.title}
              </h2>
              <span className="hb-pill free">{activeShortlist.primary.estimateDisplay}</span>
            </div>

            <p style={{ margin: '0 0 10px', fontSize: 15, color: 'var(--hb-cream)', lineHeight: 1.55 }}>
              {activeShortlist.primary.reason} {activeShortlist.primary.shortAction}
            </p>
            <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--hb-muted)' }}>
              <strong style={{ color: 'var(--hb-gold)' }}>Personal touch:</strong> {activeShortlist.primary.personalTouch}
            </p>

            {chosenGiftId === activeShortlist.primary.id ? (
              <div className="hb-picked-banner">
                <span>
                  <Check size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  <strong>Picked!</strong> Saved on this device until cleared or expired.
                </span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="hb-btn-secondary" style={{ padding: '7px 12px', fontSize: 12.5 }} onClick={onClearPick}>
                    <RotateCcw size={13} /> Undo pick
                  </button>
                  {onFindAnother && (
                    <button type="button" className="hb-btn-primary" style={{ padding: '7px 14px', fontSize: 12.5 }} onClick={onFindAnother}>
                      Find another gift
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <motion.button
                  type="button"
                  className="hb-btn-primary"
                  style={{ flex: '1 1 190px' }}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onPickGift(activeShortlist.primary)}
                >
                  <Check size={16} /> I’ll pick this
                </motion.button>
                <button
                  type="button"
                  className="hb-btn-secondary"
                  onClick={() => setReplacingSlot(replacingSlot === 0 ? null : 0)}
                >
                  <RefreshCw size={14} /> Replace
                </button>
              </div>
            )}

            {replacingSlot === 0 && renderReplacePopover(0)}
          </motion.div>
        ) : (
          <div style={{ marginTop: 12 }}>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 24, margin: '0 0 8px' }}>
              {activeShortlist.status === 'all_excluded'
                ? 'All matching ideas were replaced'
                : activeShortlist.status === 'budget_filtered'
                  ? 'No saved clue fits under this cap yet'
                  : 'Weak clues from this run'}
            </h2>
            <p style={{ margin: '0 0 14px', fontSize: 14, color: 'var(--hb-muted)' }}>
              {activeShortlist.status === 'all_excluded'
                ? 'Your exclusions are preserved — we will never silently raise your budget.'
                : activeShortlist.status === 'budget_filtered'
                  ? 'Try adjusting your INR budget below or undo exclusions to bring back lower-cost DIY options.'
                  : 'Most choices in this run were playful splurges. Open “Why these?” to inspect their exact choices or adjust budget.'}
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {excludedIds.length > 0 && (
                <button type="button" className="hb-btn-primary" style={{ padding: '10px 18px', fontSize: 14 }} onClick={handleUndo}>
                  <RotateCcw size={14} /> Undo exclusions ({excludedIds.length})
                </button>
              )}
              {budgetMaxInr !== null && (
                <button type="button" className="hb-btn-secondary" onClick={() => handleBudgetClick(null)}>
                  Switch to Flexible budget
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* At Most Two Compact Alternatives (Distinct Categories) */}
      {activeShortlist.alternatives.length > 0 && (
        <div className="hb-alt-grid">
          {activeShortlist.alternatives.map((alt, i) => {
            const slotIdx = i + 1;
            const isPicked = chosenGiftId === alt.id;
            return (
              <motion.article
                key={alt.id}
                className="hb-card hb-alt-card"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.06 * i }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                  <span className="hb-pill">{alt.categoryName}</span>
                  <span className="hb-pill free">{alt.estimateDisplay}</span>
                </div>
                <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 21, margin: '4px 0 6px' }}>
                  {alt.title}
                </h3>
                <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--hb-muted)', lineHeight: 1.5, flex: 1 }}>
                  {alt.reason} {alt.shortAction}
                </p>

                {isPicked ? (
                  <div className="hb-picked-banner compact">
                    <span>
                      <Check size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Picked
                    </span>
                    <button type="button" className="hb-btn-secondary" style={{ padding: '5px 10px', fontSize: 12 }} onClick={onClearPick}>
                      Undo
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="hb-btn-primary"
                      style={{ flex: 1, padding: '9px 14px', fontSize: 13.5 }}
                      onClick={() => onPickGift(alt)}
                    >
                      I’ll pick this
                    </button>
                    <button
                      type="button"
                      className="hb-btn-secondary"
                      style={{ padding: '9px 12px', fontSize: 13 }}
                      onClick={() => setReplacingSlot(replacingSlot === slotIdx ? null : slotIdx)}
                    >
                      Replace
                    </button>
                  </div>
                )}

                {replacingSlot === slotIdx && renderReplacePopover(slotIdx)}
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Secondary Budget Adjustment & Undo Bar */}
      <div className="hb-card" style={{ padding: '16px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="hb-eyebrow" style={{ marginBottom: 0 }}>
            <Wallet size={13} /> ADJUST BUDGET (INR · ESTIMATES ONLY)
          </span>
          {excludedIds.length > 0 && (
            <button type="button" className="hb-btn-secondary" style={{ padding: '6px 11px', fontSize: 12 }} onClick={handleUndo}>
              <RotateCcw size={12} /> Undo {excludedIds.length} replaced
            </button>
          )}
        </div>
        <div className="hb-budget-chips" style={{ marginTop: 10 }} role="group" aria-label="Adjust INR budget">
          {BUDGET_OPTIONS.map((opt) => {
            const selected = budgetMaxInr === opt.maxInr;
            return (
              <button
                key={opt.id}
                type="button"
                className={`hb-budget-chip ${selected ? 'active' : ''}`}
                aria-pressed={selected}
                onClick={() => handleBudgetClick(opt.maxInr)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsed "Why these?" Evidence, Conflicts, Checks & Full Receipt */}
      <div className="hb-card">
        <button
          type="button"
          className="hb-why-toggle"
          aria-expanded={whyOpen}
          onClick={() => setWhyOpen((o) => !o)}
        >
          <span>
            <Sparkles size={15} style={{ verticalAlign: 'middle', marginRight: 8, color: 'var(--hb-gold)' }} />
            <strong>Why these?</strong>
            <span style={{ marginLeft: 8, fontSize: 12.5, color: 'var(--hb-muted)', fontWeight: 500 }}>
              {record.quizId} v{record.quizVersion} · exact choices, checks & receipt
            </span>
          </span>
          {whyOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        <AnimatePresence initial={false}>
          {whyOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              style={{ overflow: 'hidden' }}
            >
              <div style={{ paddingTop: 16 }}>
                {/* Checks before buying for visible picks */}
                {activeShortlist.picks.length > 0 && (
                  <div className="hb-clue-card">
                    <div className="hb-eyebrow">ONE CHECK BEFORE BUYING</div>
                    {activeShortlist.picks.map((pick) => (
                      <p key={pick.id} style={{ margin: '6px 0', fontSize: 13.5, color: 'var(--hb-cream)' }}>
                        <strong style={{ color: 'var(--hb-gold)' }}>{pick.title}:</strong> {pick.checkBeforeBuying}
                      </p>
                    ))}
                  </div>
                )}

                {/* Conflicts / Disagreements */}
                {activeShortlist.conflicts && activeShortlist.conflicts.length > 0 && (
                  <div className="hb-clue-card">
                    <div className="hb-eyebrow">MIXED SIGNALS NOTICED</div>
                    {activeShortlist.conflicts.map((c) => (
                      <p key={c} style={{ margin: '6px 0', fontSize: 13.5, color: 'var(--hb-muted)' }}>
                        {c}
                      </p>
                    ))}
                  </div>
                )}

                {/* Colour / Style / Practical Notes */}
                {(analysis?.vibeNotes?.length > 0 || analysis?.practicalNotes?.length > 0) && (
                  <div className="hb-clue-card">
                    <div className="hb-eyebrow">COLOUR, STYLE & PRACTICAL NOTES</div>
                    {analysis.vibeNotes.map((n) => (
                      <p key={`${n.round}-${n.topic}`} style={{ margin: '6px 0', fontSize: 13.5 }}>
                        <strong style={{ color: 'var(--hb-gold)' }}>{n.topic}:</strong> {n.label} —{' '}
                        <span style={{ color: 'var(--hb-muted)' }}>{n.detail}</span>
                      </p>
                    ))}
                    {analysis.practicalNotes.map((p) => (
                      <p key={`p-${p.round}`} style={{ margin: '6px 0', fontSize: 13.5 }}>
                        <strong style={{ color: '#82edd4' }}>Everyday annoyance:</strong> {p.label} —{' '}
                        <span style={{ color: 'var(--hb-muted)' }}>{p.suggestion}</span>
                      </p>
                    ))}
                  </div>
                )}

                {/* Game Outcome Summary (independent of gift ranking) */}
                <div className="hb-clue-card">
                  <div className="hb-eyebrow">
                    QUIZ SCORE · {record.quizId} v{record.quizVersion} · RULES v{activeShortlist.rulesVersion}
                  </div>
                  <p style={{ margin: '6px 0 0', fontSize: 14 }}>
                    <strong>{outcome.verdict}</strong> · {outcome.cashFormatted} left · {outcome.aura} aura
                  </p>
                </div>

                {/* Exact Selected Choices Receipt */}
                <div className="hb-eyebrow" style={{ marginTop: 14 }}>
                  EXACT SELECTED CHOICES ({outcome.steps.length})
                </div>
                {outcome.steps.map((step) => (
                  <div key={step.round} className="hb-receipt-row">
                    <span className="hb-pill">R{step.round}</span>
                    <div>
                      <div style={{ fontSize: 12.5, color: 'var(--hb-muted)' }}>{step.prompt}</div>
                      <div style={{ fontWeight: 700, marginTop: 2, fontSize: 14 }}>{step.label}</div>
                    </div>
                    <div style={{ textAlign: 'right', fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>
                      <div style={{ color: step.cost === 0 ? '#82edd4' : 'var(--hb-gold)', fontWeight: 700 }}>
                        {step.costFormatted}
                      </div>
                      <div style={{ color: 'var(--hb-muted)' }}>{fmtStepCash(step.cashAfter)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
