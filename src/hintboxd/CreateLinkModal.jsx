import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, Gift, Lock, Play, RotateCcw, Sparkles, Trophy, User, Wallet, X } from 'lucide-react';
import { BUDGET_OPTIONS } from '../lib/gift-engine.js';
import {
  QUESTIONS,
  STARTING_CASH,
  TOTAL_QUESTIONS,
  formatMoney,
  replayRun,
} from '../lib/broke-club-v2.js';
import { QUIZ_ART_MANIFEST } from '../lib/quiz-art-manifest.js';
import { ResponsiveImage } from '../components/ResponsiveImage.jsx';

export function CreateLinkModal({
  open,
  busy,
  error,
  activeLinkCount = 0,
  maxActiveLinks = 3,
  challengerProfile = null,
  onSignInToStart,
  onSaveChallengerScore,
  onOpenMyLinks,
  onClose,
  onConfirm,
}) {
  const [challengerName, setChallengerName] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [occasion, setOccasion] = useState('');
  const [budgetMaxInr, setBudgetMaxInr] = useState(null);

  // Challenger-plays-first mini quiz state
  const [step, setStep] = useState('intro');
  const [qIdx, setQIdx] = useState(0);
  const [cash, setCash] = useState(STARTING_CASH);
  const [aura, setAura] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [localScore, setLocalScore] = useState(null);
  const [freshAnswers, setFreshAnswers] = useState(null);
  const [savingScore, setSavingScore] = useState(false);

  const atLimit = activeLinkCount >= maxActiveLinks;
  const activeScore = localScore || challengerProfile || null;
  const showIntro = step === 'intro' || Boolean(onSignInToStart);
  const playingQuiz = !showIntro && step === 'quiz';

  useEffect(() => {
    if (!open) {
      setRecipientName('');
      setOccasion('');
      setBudgetMaxInr(null);
      setChallengerName('');
      setLocalScore(null);
      setFreshAnswers(null);
      setQIdx(0);
      setCash(STARTING_CASH);
      setAura(0);
      setAnswers([]);
      setStep('intro');
    }
  }, [open]);

  const startQuiz = () => {
    if (onSignInToStart) {
      onSignInToStart();
      return;
    }
    setStep('quiz');
    setQIdx(0);
    setCash(STARTING_CASH);
    setAura(0);
    setAnswers([]);
  };

  const handlePickOption = async (opt) => {
    const nextCash = cash - opt.cost;
    const nextAura = aura + opt.aura;
    const nextAnswers = [...answers, opt.index];
    const nextIdx = qIdx + 1;

    setCash(nextCash);
    setAura(nextAura);
    setAnswers(nextAnswers);
    setQIdx(nextIdx);

    if (nextCash <= 0 || nextIdx >= TOTAL_QUESTIONS) {
      const outcome = replayRun(nextAnswers);
      if (outcome && outcome.valid) {
        const preview = {
          displayName: challengerName.trim() || 'Your friend',
          verdict: outcome.verdict,
          cashFormatted: outcome.cashFormatted,
          aura: outcome.aura,
          quizId: 'broke-club',
          quizVersion: 2,
        };
        setLocalScore(preview);
        setFreshAnswers(nextAnswers);
        setStep('details');

        if (onSaveChallengerScore) {
          setSavingScore(true);
          try {
            const saved = await onSaveChallengerScore(nextAnswers, preview.displayName);
            if (saved) setFreshAnswers(null);
          } finally {
            setSavingScore(false);
          }
        }
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (busy || savingScore || !activeScore) return;
    onConfirm({
      recipientName: recipientName.trim(),
      occasion: occasion.trim(),
      budgetMaxInr,
      challengerName: challengerName.trim(),
      challengerAnswers: freshAnswers,
    });
  };

  const previewDisplayName = challengerName.trim() || 'Your friend';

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
          aria-label="Create a challenge quiz link"
        >
          <motion.div
            className={`hb-modal hb-create-link-modal${playingQuiz ? ' is-playing' : ''}`}
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ type: 'spring', stiffness: 330, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span className="hb-eyebrow" style={{ marginBottom: 0 }}>
                <Gift size={13} />{' '}
                {playingQuiz
                  ? `STEP 1 OF 2 · PLAY ONCE TO CHALLENGE`
                  : `FIND A GIFT · ${activeLinkCount}/${maxActiveLinks} ACTIVE LINKS`}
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
                <div
                  className="hb-privacy-hint"
                  style={{ borderColor: 'rgba(255,155,166,0.35)', background: 'rgba(255,107,129,0.08)' }}
                >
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
            ) : showIntro ? (
              <div className="hb-create-intro">
                <h2>Let’s get your score to challenge your friend</h2>
                <p>Play the quiz, then send your friend a link so they can try to beat your score.</p>
                <div className="hb-create-actions">
                  <button type="button" className="hb-btn-primary" onClick={startQuiz}>
                    <Play size={15} /> Start quiz
                  </button>
                  {activeScore && !onSignInToStart && (
                    <button type="button" className="hb-btn-secondary" onClick={() => setStep('details')}>
                      Use my saved score
                    </button>
                  )}
                </div>
              </div>
            ) : playingQuiz && QUESTIONS[qIdx] ? (
              <div>
                <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 24, margin: '2px 0 6px' }}>
                  Play Broke Club once to set your score
                </h2>
                <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--hb-muted)', lineHeight: 1.5 }}>
                  Your friend will see your verdict when they open the link so comparing scores feels fun and natural. Saved to your account for future links!
                </p>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 10,
                    fontSize: 12,
                    fontFamily: "'JetBrains Mono', monospace",
                    color: 'var(--hb-gold)',
                    marginBottom: 10,
                  }}
                >
                  <span>
                    QUESTION {qIdx + 1} / {TOTAL_QUESTIONS}
                  </span>
                  <span>
                    {formatMoney(cash)} left · {aura} aura
                  </span>
                </div>

                <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, margin: '0 0 12px' }}>
                  {QUESTIONS[qIdx].prompt}
                </h3>

                <div className="hb-preview-grid">
                  {QUESTIONS[qIdx].options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className="hb-preview-opt"
                      onClick={() => handlePickOption(opt)}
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

                {activeScore && (
                  <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="button" className="hb-btn-secondary" onClick={() => setStep('details')}>
                      Keep my saved score instead
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 27, margin: '4px 0 6px' }}>
                  Create your challenge link
                </h2>

                {activeScore && (
                  <div className="hb-challenger-score-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span className="hb-eyebrow" style={{ marginBottom: 0 }}>
                        <Trophy size={12} /> YOUR CHALLENGER SCORE{' '}
                        {savingScore ? '· SAVING…' : freshAnswers ? '· SAVES WHEN YOU CREATE THE LINK' : '· SAVED'}
                      </span>
                      <button
                        type="button"
                        className="hb-btn-secondary hb-create-replay"
                        disabled={busy || savingScore}
                        onClick={() => setStep('intro')}
                      >
                        <RotateCcw size={12} /> Replay my score
                      </button>
                    </div>
                    <p style={{ margin: '6px 0 4px', fontSize: 14.5, color: 'var(--hb-cream)', fontWeight: 700 }}>
                      “{previewDisplayName} got {activeScore.verdict} ({activeScore.cashFormatted} left)! Find out yours”
                    </p>
                    <p style={{ margin: 0, fontSize: 12, color: 'var(--hb-muted)' }}>
                      This is what your friend sees on QuizPop! when they open your link.
                    </p>
                  </div>
                )}

                <form className="hb-create-link-form" onSubmit={handleSubmit}>
                  <div className="hb-create-field">
                    <label className="hb-field-label" htmlFor="challenger-name-input">
                      <Sparkles size={13} /> Your first name shown on QuizPop! (optional)
                    </label>
                    <input
                      id="challenger-name-input"
                      type="text"
                      className="hb-input hb-input-sans"
                      placeholder="Defaults to “Your friend”"
                      maxLength={32}
                      value={challengerName}
                      onChange={(e) => setChallengerName(e.target.value)}
                      disabled={busy}
                    />
                  </div>

                  <div className="hb-create-field">
                    <label className="hb-field-label" htmlFor="recipient-name-input">
                      <User size={13} /> Who are you shopping for? (private · only you see this)
                    </label>
                    <input
                      id="recipient-name-input"
                      type="text"
                      className="hb-input hb-input-sans"
                      placeholder="Private nickname"
                      maxLength={60}
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      disabled={busy}
                    />
                  </div>

                  <div className="hb-create-field">
                    <label className="hb-field-label" htmlFor="recipient-occasion-input">
                      Occasion note (optional · private)
                    </label>
                    <input
                      id="recipient-occasion-input"
                      type="text"
                      className="hb-input hb-input-sans"
                      placeholder="Occasion"
                      maxLength={40}
                      value={occasion}
                      onChange={(e) => setOccasion(e.target.value)}
                      disabled={busy}
                    />
                  </div>

                  <div className="hb-create-field">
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
                      Recipient nickname and budget sync privately to your account — never shown on QuizPop!. Link expires automatically in 30 days.
                    </span>
                  </div>

                  {error && (
                    <p style={{ color: '#ff9ba6', fontSize: 13.5, margin: '10px 0 0' }}>{error}</p>
                  )}

                  <div className="hb-create-actions">
                    <motion.button
                      type="submit"
                      className="hb-btn-primary"
                      style={{ flex: 1 }}
                      disabled={busy || savingScore}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                    >
                      {busy ? 'Creating link…' : 'Create challenge link'} <ArrowRight size={16} />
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
