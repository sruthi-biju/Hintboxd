import React, { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Copy,
  Flame,
  Lock,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  QUESTIONS,
  STARTING_CASH,
  TOTAL_QUESTIONS,
  formatMoney,
  formatReceiptText,
  getAuraDelta,
  getDayForQuestion,
  getReaction,
  replayRun,
} from '../lib/broke-club-v1.js';
import {
  copyTextWithFallback,
  isValidToken,
  postResults,
} from '../lib/client-utils.js';
import { AnimatedCashCounter } from './AnimatedCashCounter.jsx';
import { ConfettiBurst } from './ConfettiBurst.jsx';

export function QuizPopApp() {
  const rawHash =
    typeof window !== 'undefined' && window.location.hash
      ? window.location.hash.slice(1)
      : '';
  const hasInviteToken = isValidToken(rawHash);
  const hasMalformedToken = rawHash.length > 0 && !hasInviteToken;

  const [screen, setScreen] = useState('intro'); // 'intro' | 'question' | 'reaction' | 'verdict'
  const [cash, setCash] = useState(STARTING_CASH);
  const [aura, setAura] = useState(0);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [lastStep, setLastStep] = useState(null);
  const [lastDelta, setLastDelta] = useState(null);

  const [shareStatus, setShareStatus] = useState('idle'); // 'idle' | 'sending' | 'shared' | 'declined' | 'duplicate' | 'unavailable' | 'error'
  const [shareMessage, setShareMessage] = useState('');
  const [copiedMode, setCopiedMode] = useState('');
  const [manualCopyText, setManualCopyText] = useState('');

  const resetGame = () => {
    setScreen('intro');
    setCash(STARTING_CASH);
    setAura(0);
    setIndex(0);
    setAnswers([]);
    setLastStep(null);
    setLastDelta(null);
    setShareStatus('idle');
    setShareMessage('');
    setCopiedMode('');
    setManualCopyText('');
  };

  const pickChoice = (choiceIndex) => {
    const q = QUESTIONS[index];
    const opt = q.options[choiceIndex];
    const auraDelta = getAuraDelta(index, choiceIndex);
    const nextCash = cash - opt.cost;
    const nextAura = aura + auraDelta;

    setCash(nextCash);
    setAura(nextAura);
    setAnswers((prev) => [...prev, choiceIndex]);
    setLastDelta({ id: `${index}-${Date.now()}`, cost: opt.cost, auraDelta });
    setLastStep({
      questionIndex: index,
      label: opt.label,
      cost: opt.cost,
      costFormatted: opt.cost === 0 ? 'FREE' : formatMoney(opt.cost),
      auraDelta,
      reaction: getReaction(index, choiceIndex, opt.cost, auraDelta),
      isOver: nextCash <= 0 || index + 1 >= TOTAL_QUESTIONS,
      bankrupt: nextCash <= 0,
    });
    setIndex((i) => i + 1);
    setScreen('reaction');
  };

  const handleShare = async () => {
    if (shareStatus === 'sending' || shareStatus === 'shared') return;
    setShareStatus('sending');
    setShareMessage('');

    try {
      await postResults({
        action: 'send',
        key: rawHash,
        answers,
      });
      setShareStatus('shared');
      setShareMessage('Shared with your challenger! Thanks for playing.');
    } catch (err) {
      if (err.status === 409) {
        setShareStatus('duplicate');
        setShareMessage(
          'Already recorded for this challenge — either an earlier tap went through or this invite link was already submitted. Nothing was overwritten.',
        );
      } else if (err.status === 404) {
        setShareStatus('unavailable');
        setShareMessage('This challenge link is unavailable or was deleted by the challenger.');
      } else if (err.status === 400) {
        setShareStatus('unavailable');
        setShareMessage(err.message || 'Could not submit this challenge.');
      } else {
        setShareStatus('error');
        setShareMessage(
          'Could not confirm delivery (network or server error). Tap Retry sharing — if your earlier tap already arrived, it will not overwrite your choices.',
        );
      }
    }
  };

  const handleCopy = async (mode, text) => {
    const res = await copyTextWithFallback(text);
    if (res.copied) {
      setCopiedMode(mode);
      setManualCopyText('');
      setTimeout(() => setCopiedMode(''), 2400);
    } else {
      setManualCopyText(text);
    }
  };

  const currentDay =
    screen === 'verdict'
      ? getDayForQuestion(Math.max(0, answers.length - 1))
      : getDayForQuestion(Math.min(index, TOTAL_QUESTIONS - 1));

  const outcome = screen === 'verdict' ? replayRun(answers) : null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="qp-shell">
        <ConfettiBurst active={screen === 'verdict' && outcome && outcome.valid} />

        {/* Completely separate BuzzFeed/Candy-Pop Masthead */}
        <header className="qp-masthead">
          <div className="qp-masthead-inner">
            <span className="qp-brand">
              QuizPop!
              <span className="qp-brand-tag">QUIZZES</span>
            </span>
            <div className="qp-nav-pills" aria-hidden="true">
              <span className="qp-nav-pill">🔥 Trending</span>
              <span className="qp-nav-pill">💸 Money Chaos</span>
              <span className="qp-nav-pill">🏆 Sibling Wars</span>
            </div>
          </div>
        </header>

        <main className="qp-main" aria-live="polite">
          {(screen === 'question' || screen === 'reaction') && (
            <AnimatedCashCounter
              cash={cash}
              aura={aura}
              day={currentDay}
              round={index}
              totalRounds={TOTAL_QUESTIONS}
              lastDelta={lastDelta}
            />
          )}

          <AnimatePresence mode="wait">
            {screen === 'intro' && (
              <motion.article
                key="intro"
                className="qp-card striped-top"
                initial={{ opacity: 0, y: 24, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -18, scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 280, damping: 24 }}
              >
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                  <span className="qp-kicker cherry">
                    <Flame size={12} /> VIRAL CHALLENGE
                  </span>
                  <span className="qp-kicker">30 QUESTIONS · 5 MIN</span>
                </div>

                <motion.div
                  style={{ fontSize: 66, textAlign: 'center', margin: '14px 0 4px' }}
                  animate={{ rotate: [-5, 5, -5], y: [0, -6, 0] }}
                  transition={{ repeat: Infinity, duration: 3.2, ease: 'easeInOut' }}
                  aria-hidden="true"
                >
                  💸
                </motion.div>

                <h1 className="qp-headline" style={{ textAlign: 'center' }}>
                  ₹100 crore. How fast can you go broke?
                </h1>

                <p className="qp-lead" style={{ textAlign: 'center' }}>
                  30 chaotic decisions. Zero adult supervision. Keep more cash than your sibling — aura breaks ties. Loser owes snacks.
                </p>

                <motion.button
                  type="button"
                  className="qp-btn"
                  whileHover={{ scale: 1.025, y: -2 }}
                  whileTap={{ scale: 0.97, y: 2 }}
                  onClick={() => setScreen('question')}
                >
                  Claim ₹100 crore & Start Quiz <ArrowRight size={18} />
                </motion.button>

                {hasInviteToken && (
                  <p style={{ fontSize: 13, color: 'var(--qp-muted)', textAlign: 'center', marginTop: 14, marginBottom: 0 }}>
                    Your answers stay on this device while you play. At the end, you choose whether to share your choices with whoever sent this challenge.
                  </p>
                )}

                {hasMalformedToken && (
                  <div className="qp-banner warn" style={{ marginTop: 14 }}>
                    This challenge link looks incomplete, so sharing is disabled. You can still play the full quiz locally!
                  </div>
                )}

                {!hasInviteToken && !hasMalformedToken && (
                  <p style={{ fontSize: 13, color: 'var(--qp-muted)', textAlign: 'center', marginTop: 14, marginBottom: 0 }}>
                    Playing locally — your score and choices stay on this device.
                  </p>
                )}
              </motion.article>
            )}

            {screen === 'question' && QUESTIONS[index] && (
              <motion.article
                key={`q-${index}`}
                className="qp-card"
                initial={{ opacity: 0, x: 40, rotate: 0.8 }}
                animate={{ opacity: 1, x: 0, rotate: 0 }}
                exit={{ opacity: 0, x: -40, rotate: -0.8 }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="qp-kicker">
                    DAY {QUESTIONS[index].day} OF 100
                  </span>
                  {QUESTIONS[index].isFreeRound && (
                    <span className="qp-kicker" style={{ background: 'var(--qp-mint)' }}>
                      <Sparkles size={12} /> FREE ROUND
                    </span>
                  )}
                </div>

                <h2 className="qp-question-title">{QUESTIONS[index].prompt}</h2>

                <div className="qp-choice-grid" role="group" aria-label="Quiz choices">
                  {QUESTIONS[index].options.map((opt, idx) => (
                    <motion.button
                      key={opt.id}
                      type="button"
                      className={`qp-choice-card tone-${idx}`}
                      initial={{ opacity: 0, y: 18, scale: 0.94 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{
                        type: 'spring',
                        stiffness: 340,
                        damping: 22,
                        delay: idx * 0.045,
                      }}
                      whileHover={{
                        scale: 1.035,
                        y: -4,
                        rotate: idx % 2 === 0 ? -1.2 : 1.2,
                      }}
                      whileTap={{ scale: 0.95, y: 2 }}
                      onClick={() => pickChoice(opt.index)}
                    >
                      <span className="qp-choice-emoji" aria-hidden="true">
                        {opt.emoji}
                      </span>
                      <span className="qp-choice-text">{opt.text}</span>
                      <span
                        className={`qp-price-sticker ${
                          opt.cost === 0 ? 'free' : opt.cost >= 5000 ? 'splurge' : ''
                        }`}
                      >
                        {opt.cost === 0 ? 'FREE!' : formatMoney(opt.cost)}
                      </span>
                    </motion.button>
                  ))}
                </div>
              </motion.article>
            )}

            {screen === 'reaction' && lastStep && (
              <motion.article
                key={`react-${lastStep.questionIndex}`}
                className="qp-card"
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: -16 }}
                transition={{ type: 'spring', stiffness: 340, damping: 24 }}
                style={{ textAlign: 'center' }}
              >
                <motion.div
                  className={`qp-stamp ${lastStep.auraDelta < 0 ? 'negative' : ''}`}
                  initial={{ scale: 1.9, rotate: -14, opacity: 0 }}
                  animate={{ scale: 1, rotate: lastStep.auraDelta < 0 ? 3 : -3, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                >
                  {lastStep.auraDelta > 0 ? '+' : ''}
                  {lastStep.auraDelta} AURA
                </motion.div>

                <h2 className="qp-question-title" style={{ marginTop: 10 }}>
                  {lastStep.reaction}
                </h2>

                <p className="qp-lead" style={{ fontWeight: 700, color: 'var(--qp-ink)' }}>
                  {lastStep.label} · {lastStep.costFormatted}
                </p>

                {lastStep.bankrupt && (
                  <motion.div
                    className="qp-banner warn"
                    initial={{ scale: 0.92 }}
                    animate={{ scale: 1 }}
                  >
                    🚨 Balance hit zero (or below)! Time for your final audit.
                  </motion.div>
                )}

                <motion.button
                  type="button"
                  className="qp-btn"
                  autoFocus
                  whileHover={{ scale: 1.025, y: -2 }}
                  whileTap={{ scale: 0.97, y: 2 }}
                  onClick={() => setScreen(lastStep.isOver ? 'verdict' : 'question')}
                >
                  {lastStep.isOver ? 'Read my verdict' : 'Next day'} <ArrowRight size={18} />
                </motion.button>
              </motion.article>
            )}

            {screen === 'verdict' && outcome && outcome.valid && (
              <motion.article
                key="verdict"
                className="qp-card striped-top"
                initial={{ opacity: 0, scale: 0.93, y: 24 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              >
                <span className="qp-kicker cherry">FINAL AUDIT · YOUR RESULT</span>
                <h1 className="qp-headline" style={{ marginBottom: 8 }}>
                  {outcome.verdict}
                </h1>
                <p className="qp-lead" style={{ color: 'var(--qp-ink)', fontWeight: 600 }}>
                  {outcome.roast}
                </p>

                <div className="qp-stats-grid">
                  <motion.div className="qp-stat-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}>
                    <span className="qp-stat-label">Ending day</span>
                    <div className="qp-stat-value">Day {outcome.endDay} / 100</div>
                  </motion.div>
                  <motion.div className="qp-stat-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.14 }}>
                    <span className="qp-stat-label">Remaining cash</span>
                    <div className="qp-stat-value">{outcome.cashFormatted}</div>
                  </motion.div>
                  <motion.div className="qp-stat-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                    <span className="qp-stat-label">Final aura</span>
                    <div className="qp-stat-value">{outcome.aura} aura</div>
                  </motion.div>
                  <motion.div className="qp-stat-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.26 }}>
                    <span className="qp-stat-label">Decisions made</span>
                    <div className="qp-stat-value">
                      {outcome.answeredCount} / {TOTAL_QUESTIONS}
                    </div>
                  </motion.div>
                  <motion.div className="qp-stat-card full" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.32 }}>
                    <span className="qp-stat-label">Biggest bill</span>
                    <div className="qp-stat-value">
                      {outcome.topBill.label} ({outcome.topBill.costFormatted})
                    </div>
                  </motion.div>
                </div>

                <motion.button
                  type="button"
                  className="qp-btn"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => handleCopy('score', outcome.summary)}
                >
                  {copiedMode === 'score' ? <Check size={17} /> : <Copy size={17} />}
                  {copiedMode === 'score' ? 'Score copied!' : 'Copy score'}
                </motion.button>

                {manualCopyText && (
                  <div style={{ margin: '8px 0' }}>
                    <small style={{ fontWeight: 700 }}>Clipboard blocked — select and copy below:</small>
                    <textarea
                      className="qp-fallback-ta"
                      readOnly
                      rows={4}
                      value={manualCopyText}
                      onFocus={(e) => e.target.select()}
                    />
                  </div>
                )}

                <details className="qp-details">
                  <summary>View & copy my {outcome.answeredCount} decisions</summary>
                  <pre className="qp-receipt-pre">{formatReceiptText(outcome)}</pre>
                  <button
                    type="button"
                    className="qp-btn white"
                    onClick={() =>
                      handleCopy('all', `${outcome.summary}\n\n${formatReceiptText(outcome)}`)
                    }
                  >
                    {copiedMode === 'all' ? <Check size={17} /> : <Copy size={17} />}
                    {copiedMode === 'all' ? 'Score + choices copied!' : 'Copy score + all choices'}
                  </button>
                </details>

                {hasInviteToken && (
                  <div className="qp-share-box">
                    <h3 style={{ margin: '0 0 6px', fontFamily: "'Fraunces', serif", fontSize: 21 }}>
                      Send results to your challenger? (Optional)
                    </h3>
                    <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--qp-muted)', lineHeight: 1.5 }}>
                      Sharing sends your quiz choices (no name or account) so whoever sent this challenge can see your score, choices, and summary until they delete the link. Skipping keeps everything private on your device.
                    </p>

                    {shareStatus === 'shared' && (
                      <motion.div
                        className="qp-banner ok"
                        initial={{ scale: 0.94, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                      >
                        ✓ {shareMessage}
                      </motion.div>
                    )}

                    {shareStatus === 'declined' && (
                      <motion.div
                        className="qp-banner info"
                        initial={{ scale: 0.94, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                      >
                        <Lock size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                        Kept private on this device — nothing was sent.
                      </motion.div>
                    )}

                    {shareStatus !== 'shared' && shareStatus !== 'declined' && (
                      <>
                        {shareStatus === 'duplicate' && (
                          <div className="qp-banner warn">{shareMessage}</div>
                        )}
                        {(shareStatus === 'unavailable' || shareStatus === 'error') && (
                          <div className="qp-banner error">{shareMessage}</div>
                        )}

                        {shareStatus !== 'duplicate' && shareStatus !== 'unavailable' && (
                          <>
                            <motion.button
                              type="button"
                              className="qp-btn mint"
                              disabled={shareStatus === 'sending'}
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.97 }}
                              onClick={handleShare}
                            >
                              <Send size={16} />
                              {shareStatus === 'sending'
                                ? 'Sending choices…'
                                : shareStatus === 'error'
                                  ? 'Retry sharing'
                                  : 'Share all choices with challenger'}
                            </motion.button>
                            <motion.button
                              type="button"
                              className="qp-btn white"
                              disabled={shareStatus === 'sending'}
                              whileTap={{ scale: 0.97 }}
                              onClick={() => {
                                setShareStatus('declined');
                                setShareMessage('');
                              }}
                            >
                              Play without sharing
                            </motion.button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}

                <motion.button
                  type="button"
                  className="qp-btn lilac"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={resetGame}
                >
                  <RotateCcw size={16} /> Rematch ↻
                </motion.button>
              </motion.article>
            )}
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  );
}
