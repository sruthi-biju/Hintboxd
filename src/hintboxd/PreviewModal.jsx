import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Gift, Play, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  QUESTIONS,
  STARTING_CASH,
  TOTAL_QUESTIONS,
  formatMoney,
  replayRun,
} from '../lib/broke-club-v2.js';
import { QUIZ_ART_MANIFEST } from '../lib/quiz-art-manifest.js';
import { POSTER_MANIFEST } from '../lib/poster-manifest.js';
import { ResponsiveImage } from '../components/ResponsiveImage.jsx';

export function PreviewModal({ challenge, onClose, actionLabel, onAction }) {
  const [playingLocal, setPlayingLocal] = useState(false);
  const [qIdx, setQIdx] = useState(0);
  const [cash, setCash] = useState(STARTING_CASH);
  const [aura, setAura] = useState(0);
  const [answers, setAnswers] = useState([]);

  useEffect(() => {
    if (!challenge) {
      setPlayingLocal(false);
      setQIdx(0);
      setCash(STARTING_CASH);
      setAura(0);
      setAnswers([]);
    }
  }, [challenge]);

  const startLocalPreview = () => {
    setPlayingLocal(true);
    setQIdx(0);
    setCash(STARTING_CASH);
    setAura(0);
    setAnswers([]);
  };

  const handlePreviewPick = (opt) => {
    const nextCash = cash - opt.cost;
    const nextAura = aura + opt.aura;
    const nextAnswers = [...answers, opt.index];
    setCash(nextCash);
    setAura(nextAura);
    setAnswers(nextAnswers);
    setQIdx((i) => i + 1);
  };

  const isFinished = playingLocal && (cash <= 0 || qIdx >= TOTAL_QUESTIONS);
  const previewOutcome = isFinished ? replayRun(answers) : null;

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
          aria-label={`${challenge.title} preview`}
        >
          <motion.div
            className="hb-modal"
            style={{ maxWidth: playingLocal ? 640 : 560 }}
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <span className="hb-eyebrow" style={{ marginBottom: 0 }}>
                <Sparkles size={13} /> {playingLocal ? 'LOCAL PREVIEW · ZERO INVITATIONS USED' : `DISGUISE PREVIEW · ${challenge.badge}`}
              </span>
              <button
                type="button"
                className="hb-icon-close"
                onClick={onClose}
                aria-label="Close preview"
              >
                <X size={16} />
              </button>
            </div>

            {playingLocal && challenge.playable ? (
              <div>
                {!isFinished && QUESTIONS[qIdx] ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12, fontFamily: "'JetBrains Mono', monospace", color: 'var(--hb-gold)', marginBottom: 10 }}>
                      <span>Q {qIdx + 1} / {TOTAL_QUESTIONS}</span>
                      <span>{formatMoney(cash)} · {aura} aura</span>
                    </div>
                    <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, margin: '0 0 14px' }}>
                      {QUESTIONS[qIdx].prompt}
                    </h3>
                    <div className="hb-preview-grid">
                      {QUESTIONS[qIdx].options.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className="hb-preview-opt"
                          onClick={() => handlePreviewPick(opt)}
                        >
                          <ResponsiveImage
                            src={opt.image}
                            entry={QUIZ_ART_MANIFEST[opt.image]}
                            alt={opt.text}
                            sizes="(max-width: 640px) 44vw, 280px"
                            loading="eager"
                          />
                          <div className="hb-preview-opt-body">
                            <span>{opt.text}</span>
                            <small>{opt.cost === 0 ? 'FREE' : formatMoney(opt.cost)}</small>
                          </div>
                        </button>
                      ))}
                    </div>
                    <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <button type="button" className="hb-btn-secondary" onClick={() => setPlayingLocal(false)}>
                        Back to summary
                      </button>
                      <button type="button" className="hb-btn-primary" style={{ padding: '10px 18px', fontSize: 14 }} onClick={onAction}>
                        {actionLabel}
                      </button>
                    </div>
                  </>
                ) : previewOutcome && previewOutcome.valid ? (
                  <div>
                    <span className="hb-pill free">PREVIEW COMPLETE · NOTHING SENT</span>
                    <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 26, margin: '10px 0 6px' }}>
                      {previewOutcome.verdict}
                    </h3>
                    <p style={{ fontSize: 14, color: 'var(--hb-muted)', marginBottom: 14 }}>
                      {previewOutcome.cashFormatted} left · {previewOutcome.aura} aura — {previewOutcome.personalityParagraph}
                    </p>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <button type="button" className="hb-btn-primary" style={{ flex: 1 }} onClick={onAction}>
                        {actionLabel}
                      </button>
                      <button type="button" className="hb-btn-secondary" onClick={startLocalPreview}>
                        <RotateCcw size={14} /> Replay preview
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <ResponsiveImage
                    src={challenge.poster}
                    entry={POSTER_MANIFEST[challenge.poster]}
                    alt={challenge.title}
                    sizes="120px"
                    loading="eager"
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

                <div style={{ display: 'flex', gap: 10, marginTop: 22, flexWrap: 'wrap' }}>
                  {challenge.playable ? (
                    <>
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
                      <button
                        type="button"
                        className="hb-btn-secondary"
                        onClick={startLocalPreview}
                      >
                        <Play size={14} /> Try real quiz locally
                      </button>
                    </>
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
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
