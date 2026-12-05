import React, { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ArrowRight,
  Flame,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  QUESTIONS,
  STARTING_CASH,
  TOTAL_QUESTIONS,
  formatMoney,
  replayRun,
} from '../lib/broke-club-v2.js';
import {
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

  const [screen, setScreen] = useState('intro'); // 'intro' | 'question' | 'verdict'
  const [cash, setCash] = useState(STARTING_CASH);
  const [aura, setAura] = useState(0);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [lastDelta, setLastDelta] = useState(null);

  const [shareStatus, setShareStatus] = useState('idle'); // 'idle' | 'sending' | 'shared' | 'duplicate' | 'unavailable' | 'error'
  const [shareMessage, setShareMessage] = useState('');

  const resetGame = () => {
    setScreen('intro');
    setCash(STARTING_CASH);
    setAura(0);
    setIndex(0);
    setAnswers([]);
    setLastDelta(null);
    setShareStatus('idle');
    setShareMessage('');
  };

  // Direct transition to next question or verdict — no interstitial reaction screen
  const pickChoice = (choiceIndex) => {
    const q = QUESTIONS[index];
    const opt = q.options[choiceIndex];
    const nextCash = cash - opt.cost;
    const nextAura = aura + opt.aura;
    const nextAnswers = [...answers, choiceIndex];
    const nextIndex = index + 1;

    setCash(nextCash);
    setAura(nextAura);
    setAnswers(nextAnswers);
    setLastDelta({ id: `${index}-${Date.now()}`, cost: opt.cost, auraDelta: opt.aura });
    setIndex(nextIndex);

    if (nextCash <= 0 || nextIndex >= TOTAL_QUESTIONS) {
      setScreen('verdict');
    }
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
      setShareMessage('Result shared with your challenger! Thanks for playing.');
    } catch (err) {
      if (err.status === 409) {
        setShareStatus('duplicate');
        setShareMessage(
          'Already recorded for this link — either an earlier tap went through or this invite was already submitted. Nothing was overwritten.',
        );
      } else if (err.status === 404) {
        setShareStatus('unavailable');
        setShareMessage('This challenge link is unavailable or was deleted by the creator.');
      } else if (err.status === 400) {
        setShareStatus('unavailable');
        setShareMessage(err.message || 'Could not submit this run.');
      } else {
        setShareStatus('error');
        setShareMessage(
          'Could not confirm delivery (network or server error). Tap Retry sharing — if your earlier tap already arrived, it will not overwrite your answers.',
        );
      }
    }
  };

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
              <span className="qp-nav-pill">Trending</span>
              <span className="qp-nav-pill">Money Chaos</span>
              <span className="qp-nav-pill">Personality</span>
            </div>
          </div>
        </header>

        <main className="qp-main" aria-live="polite">
          {screen === 'question' && (
            <AnimatedCashCounter
              cash={cash}
              aura={aura}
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
                    <Flame size={12} /> VIRAL QUIZ
                  </span>
                  <span className="qp-kicker">15 VISUAL QUESTIONS · 2 MIN</span>
                </div>

                <div className="qp-intro-hero-img">
                  <img
                    src="/quiz-art/verdict-supervised.jpg"
                    alt="Dream lifestyle atmosphere"
                  />
                </div>

                <h1 className="qp-headline" style={{ textAlign: 'center' }}>
                  You Just Got $10 Million — How Fast Can You Go Broke?
                </h1>

                <p className="qp-lead" style={{ textAlign: 'center' }}>
                  15 quick visual choices. Zero adult supervision. Spend boldly, guard your balance, or accidentally hit negative dollars — and see what your spending vibe says about your personality.
                </p>

                <motion.button
                  type="button"
                  className="qp-btn"
                  whileHover={{ scale: 1.025, y: -2 }}
                  whileTap={{ scale: 0.97, y: 2 }}
                  onClick={() => setScreen('question')}
                >
                  Claim $10,000,000 & Start Quiz <ArrowRight size={18} />
                </motion.button>

                {hasInviteToken && (
                  <p style={{ fontSize: 13, color: 'var(--qp-muted)', textAlign: 'center', marginTop: 14, marginBottom: 0 }}>
                    Your answers stay on this device while you play. At the end, you decide whether to share your choices with whoever sent this link.
                  </p>
                )}

                {hasMalformedToken && (
                  <div className="qp-banner warn" style={{ marginTop: 14 }}>
                    This challenge link looks incomplete, so sharing is disabled. You can still play the full quiz locally!
                  </div>
                )}

                {!hasInviteToken && !hasMalformedToken && (
                  <p style={{ fontSize: 13, color: 'var(--qp-muted)', textAlign: 'center', marginTop: 14, marginBottom: 0 }}>
                    Playing locally — your quiz stays on this device.
                  </p>
                )}
              </motion.article>
            )}

            {screen === 'question' && QUESTIONS[index] && (
              <motion.article
                key={`q-${index}`}
                className="qp-card"
                initial={{ opacity: 0, x: 36, rotate: 0.6 }}
                animate={{ opacity: 1, x: 0, rotate: 0 }}
                exit={{ opacity: 0, x: -36, rotate: -0.6 }}
                transition={{ type: 'spring', stiffness: 330, damping: 28 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="qp-kicker">
                    CHOICE {index + 1} / {TOTAL_QUESTIONS}
                  </span>
                  {QUESTIONS[index].isFreeRound && (
                    <span className="qp-kicker" style={{ background: 'var(--qp-mint)' }}>
                      <Sparkles size={12} /> FREE CHOICE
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
                      initial={{ opacity: 0, y: 16, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{
                        type: 'spring',
                        stiffness: 340,
                        damping: 22,
                        delay: idx * 0.04,
                      }}
                      whileHover={{
                        scale: 1.03,
                        y: -4,
                      }}
                      whileTap={{ scale: 0.96, y: 2 }}
                      onClick={() => pickChoice(opt.index)}
                    >
                      <div className="qp-choice-media">
                        <img src={opt.image} alt={opt.text} loading="eager" />
                        <span
                          className={`qp-price-sticker overlay ${
                            opt.cost === 0 ? 'free' : opt.cost >= 1_000_000 ? 'splurge' : ''
                          }`}
                        >
                          {opt.cost === 0 ? 'FREE' : formatMoney(opt.cost)}
                        </span>
                      </div>
                      <div className="qp-choice-body">
                        <span className="qp-choice-text">{opt.text}</span>
                      </div>
                    </motion.button>
                  ))}
                </div>
              </motion.article>
            )}

            {screen === 'verdict' && outcome && outcome.valid && (
              <motion.article
                key="verdict"
                className="qp-card striped-top"
                initial={{ opacity: 0, scale: 0.94, y: 22 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              >
                <span className="qp-kicker cherry">YOUR PERSONALITY RESULT</span>

                <h1 className="qp-headline" style={{ marginBottom: 14 }}>
                  {outcome.verdict}
                </h1>

                {/* Editorial situation image */}
                <motion.div
                  className="qp-verdict-img-wrap"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.1, duration: 0.4 }}
                >
                  <img
                    src={outcome.verdictImage}
                    alt={outcome.verdict}
                    className="qp-verdict-img"
                  />
                  <div className="qp-verdict-pills">
                    <span className={`qp-chip ${outcome.cash <= 0 ? 'danger' : ''}`}>
                      {outcome.cashFormatted} left
                    </span>
                    <span className="qp-chip aura">{outcome.aura} aura</span>
                  </div>
                </motion.div>

                {/* Detailed 1-paragraph personality read */}
                <motion.p
                  className="qp-verdict-paragraph"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.18 }}
                >
                  {outcome.personalityParagraph}
                </motion.p>

                {hasInviteToken && (
                  <div className="qp-share-box">
                    <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--qp-muted)', lineHeight: 1.5 }}>
                      Want to share how you did? Tapping below sends your quiz choices (no name or account) to whoever sent you this link until they delete it.
                    </p>

                    {shareStatus === 'shared' && (
                      <motion.div
                        className="qp-banner ok"
                        initial={{ scale: 0.94, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                      >
                        {shareMessage}
                      </motion.div>
                    )}

                    {shareStatus !== 'shared' && (
                      <>
                        {shareStatus === 'duplicate' && (
                          <div className="qp-banner warn">{shareMessage}</div>
                        )}
                        {(shareStatus === 'unavailable' || shareStatus === 'error') && (
                          <div className="qp-banner error">{shareMessage}</div>
                        )}

                        {shareStatus !== 'duplicate' && shareStatus !== 'unavailable' && (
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
                  <RotateCcw size={16} /> Take Quiz Again
                </motion.button>
              </motion.article>
            )}
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  );
}
