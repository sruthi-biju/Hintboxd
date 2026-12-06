import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Download,
  Flame,
  Info,
  Lock,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import {
  QUESTIONS,
  STARTING_CASH,
  TOTAL_QUESTIONS,
  formatMoney,
  replayRun,
} from '../lib/broke-club-v2.js';
import {
  generateIdempotencyKey,
  isValidToken,
  postResults,
} from '../lib/client-utils.js';
import { AnimatedCashCounter } from './AnimatedCashCounter.jsx';
import { ConfettiBurst } from './ConfettiBurst.jsx';
import { QUIZ_ART_MANIFEST } from '../lib/quiz-art-manifest.js';
import { ResponsiveImage } from '../components/ResponsiveImage.jsx';

const SESSION_TOKEN_KEY = 'qp_active_invite_token';

function readInitialInviteToken() {
  if (typeof window === 'undefined') return { token: '', malformed: false };
  const rawHash = window.location.hash ? window.location.hash.slice(1).trim().toLowerCase() : '';
  if (rawHash) {
    if (isValidToken(rawHash)) {
      try {
        window.sessionStorage?.setItem(SESSION_TOKEN_KEY, rawHash);
      } catch {
        // Ignore private mode restrictions
      }
      // Clean fragment out of address bar while keeping safe refresh in this tab
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch {
        // Ignore history API restrictions
      }
      return { token: rawHash, malformed: false };
    }
    return { token: '', malformed: true };
  }

  try {
    const saved = window.sessionStorage?.getItem(SESSION_TOKEN_KEY) || '';
    if (isValidToken(saved)) {
      return { token: saved, malformed: false };
    }
  } catch {
    // ignore
  }
  return { token: '', malformed: false };
}

function formatExpiryDate(iso) {
  if (!iso) return '30 days after creation';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '30 days after creation';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Generates a clean public scorecard PNG strictly from allowlisted gameplay fields
 * (quiz name, score, verdict, short roast — NEVER personal clues or withdrawal secrets).
 */
function downloadPublicScorecard(outcome) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#fffcf7';
    ctx.fillRect(0, 0, 1080, 1080);

    // Header band
    ctx.fillStyle = '#ffd4e3';
    ctx.fillRect(0, 0, 1080, 150);
    ctx.fillStyle = '#d91e36';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.fillText('QuizPop! · Broke Club', 64, 96);

    // Result card frame
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#2b121c';
    ctx.lineWidth = 8;
    ctx.fillRect(64, 210, 952, 740);
    ctx.strokeRect(64, 210, 952, 740);

    ctx.fillStyle = '#d91e36';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('MY RESULT', 110, 285);

    ctx.fillStyle = '#7d1128';
    ctx.font = 'bold 60px Georgia, serif';
    const words = outcome.verdict.split(' ');
    let line = '';
    let y = 370;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 840) {
        ctx.fillText(line, 110, y);
        line = w;
        y += 72;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 110, y);

    // Score pills
    ctx.fillStyle = '#fff099';
    ctx.fillRect(110, y + 48, 390, 92);
    ctx.strokeRect(110, y + 48, 390, 92);
    ctx.fillStyle = '#2b121c';
    ctx.font = 'bold 38px monospace';
    ctx.fillText(`${outcome.cashFormatted} left`, 136, y + 108);

    ctx.fillStyle = '#d3ccff';
    ctx.fillRect(530, y + 48, 320, 92);
    ctx.strokeRect(530, y + 48, 320, 92);
    ctx.fillStyle = '#2b121c';
    ctx.fillText(`${outcome.aura} aura`, 562, y + 108);

    // Short roast/tagline
    ctx.fillStyle = '#4f303b';
    ctx.font = '32px system-ui, sans-serif';
    const roast = outcome.roast || 'Can you make $10M last longer than me?';
    const rWords = roast.split(' ');
    let rLine = '';
    let ry = y + 210;
    for (const w of rWords) {
      const test = rLine ? `${rLine} ${w}` : w;
      if (ctx.measureText(test).width > 840) {
        ctx.fillText(rLine, 110, ry);
        rLine = w;
        ry += 46;
      } else {
        rLine = test;
      }
    }
    if (rLine) ctx.fillText(rLine, 110, ry);

    ctx.fillStyle = '#6f4c58';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('Can you make $10M last longer than me?', 64, 1020);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'quizpop-broke-club-scorecard.png';
    a.click();
  } catch {
    // Ignore canvas export errors in restricted environments
  }
}

export function QuizPopApp() {
  const initialRef = useRef(null);
  if (!initialRef.current) {
    initialRef.current = readInitialInviteToken();
  }

  const [inviteToken, setInviteToken] = useState(initialRef.current.token);
  const [malformedToken, setMalformedToken] = useState(initialRef.current.malformed);
  const [inviteState, setInviteState] = useState(
    initialRef.current.token ? 'checking' : initialRef.current.malformed ? 'unavailable' : 'standalone',
  ); // 'checking' | 'available' | 'unavailable' | 'standalone'
  const [inviteExpiry, setInviteExpiry] = useState(null);

  const [ageEligible, setAgeEligible] = useState(true); // Conservative pilot default: user can switch to local-only
  const [showSharingDetails, setShowSharingDetails] = useState(false);

  const [screen, setScreen] = useState('intro'); // 'intro' | 'question' | 'verdict'
  const [cash, setCash] = useState(STARTING_CASH);
  const [aura, setAura] = useState(0);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [lastDelta, setLastDelta] = useState(null);

  // Explicit opt-in sharing state (COMPLETELY decoupled from viewing verdict!)
  const [shareStatus, setShareStatus] = useState('prompt'); // 'prompt' | 'sending' | 'shared' | 'private' | 'uncertain' | 'unavailable' | 'withdrawn' | 'done'
  const [shareError, setShareError] = useState('');
  const [submitIdemKey, setSubmitIdemKey] = useState('');
  const [withdrawalToken, setWithdrawalToken] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);

  // Resolve invite availability on load without consuming it or sending pre-consent progress
  useEffect(() => {
    if (!inviteToken) return;
    let cancelled = false;
    setInviteState('checking');
    postResults({ action: 'resolve', key: inviteToken })
      .then((res) => {
        if (cancelled) return;
        if (res && res.available) {
          setInviteState('available');
          setInviteExpiry(res.expiresAt || null);
        } else {
          setInviteState('unavailable');
        }
      })
      .catch(() => {
        if (cancelled) return;
        // On transient offline error during resolve, still let them play locally
        setInviteState('available');
      });
    return () => {
      cancelled = true;
    };
  }, [inviteToken]);

  // Prefetch at most one round ahead (reduces mobile transfer weight per 04)
  useEffect(() => {
    if (screen !== 'question') return;
    const nextQ = QUESTIONS[index + 1];
    if (!nextQ) return;
    for (const opt of nextQ.options) {
      const img = new Image();
      img.decoding = 'async';
      img.src = QUIZ_ART_MANIFEST[opt.image]?.pre || opt.image;
    }
  }, [screen, index]);

  const startStandalonePractice = () => {
    try {
      window.sessionStorage?.removeItem(SESSION_TOKEN_KEY);
    } catch {
      // ignore
    }
    setInviteToken('');
    setMalformedToken(false);
    setInviteState('standalone');
    setScreen('intro');
    setCash(STARTING_CASH);
    setAura(0);
    setIndex(0);
    setAnswers([]);
    setLastDelta(null);
    setShareStatus('prompt');
    setShareError('');
    setSubmitIdemKey('');
    setWithdrawalToken('');
  };

  const resetLocalRun = () => {
    setScreen('intro');
    setCash(STARTING_CASH);
    setAura(0);
    setIndex(0);
    setAnswers([]);
    setLastDelta(null);
    setShareError('');
    if (shareStatus === 'private' || shareStatus === 'done' || shareStatus === 'withdrawn') {
      // Standalone replay after exiting or declining keeps everything local
      setInviteToken('');
      setInviteState('standalone');
    }
    setShareStatus('prompt');
    setSubmitIdemKey('');
  };

  // Pure local gameplay — ZERO network pings before explicit share at the end!
  const handleStartQuiz = () => {
    setScreen('question');
  };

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

    // Immediately show complete local verdict on finish — NEVER gated behind sharing!
    if (nextCash <= 0 || nextIndex >= TOTAL_QUESTIONS) {
      setSubmitIdemKey(generateIdempotencyKey());
      setShareStatus('prompt');
      setShareError('');
      setScreen('verdict');
    }
  };

  const handleShareChoices = async () => {
    if (!inviteToken || shareStatus === 'sending' || shareStatus === 'shared') return;
    const idem = submitIdemKey || generateIdempotencyKey();
    if (!submitIdemKey) setSubmitIdemKey(idem);

    setShareStatus('sending');
    setShareError('');

    try {
      const res = await postResults({
        action: 'send',
        key: inviteToken,
        answers,
        idempotencyKey: idem,
        ageEligible,
      });
      if (res.withdrawalToken) {
        setWithdrawalToken(res.withdrawalToken);
      }
      setInviteExpiry(res.expiresAt || inviteExpiry);
      setShareStatus('shared');
    } catch (err) {
      if (err.status === 409 || err.status === 404 || err.status === 410) {
        setShareStatus('unavailable');
        setShareError('This challenge is unavailable or already submitted. Your result stays on this device.');
      } else if (err.status === 403) {
        setShareStatus('private');
        setShareError('');
      } else {
        // Distinguish uncertain network timeout from "Kept private" (03)
        setShareStatus('uncertain');
        setShareError(
          'Couldn’t confirm sharing because of a connection issue. Tap Retry to check and finish without duplicating.',
        );
      }
    }
  };

  const handleKeepPrivate = () => {
    // Zero network requests — choices remain strictly on this device
    setShareStatus('private');
    setShareError('');
  };

  const handleWithdraw = async () => {
    if (!inviteToken || !withdrawalToken || withdrawing) return;
    setWithdrawing(true);
    setShareError('');
    try {
      await postResults({
        action: 'withdraw',
        key: inviteToken,
        withdrawalToken,
      });
      setWithdrawalToken('');
      setShareStatus('withdrawn');
    } catch {
      setShareError('Could not withdraw right now. Please check your connection and try again.');
    } finally {
      setWithdrawing(false);
    }
  };

  const outcome = screen === 'verdict' ? replayRun(answers) : null;
  const canOfferShare =
    Boolean(inviteToken) && inviteState === 'available' && ageEligible;

  return (
    <MotionConfig reducedMotion="user">
      <div className="qp-shell">
        <ConfettiBurst active={screen === 'verdict' && outcome && outcome.valid} />

        {/* Independent QuizPop! Masthead — stays strictly within QuizPop */}
        <header className="qp-masthead">
          <div className="qp-masthead-inner">
            <button
              type="button"
              className="qp-brand"
              style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
              onClick={resetLocalRun}
            >
              QuizPop!
              <span className="qp-brand-tag">QUIZZES</span>
            </button>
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
            {/* Unavailable / Expired / Revoked / Reused Invite Screen — NEVER redirects to host */}
            {inviteState === 'unavailable' && screen === 'intro' && (
              <motion.article
                key="unavailable"
                className="qp-card striped-top"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                style={{ textAlign: 'center' }}
              >
                <span className="qp-kicker cherry">
                  <ShieldAlert size={12} /> QUIZPOP CHALLENGE
                </span>
                <h1 className="qp-headline" style={{ marginTop: 14 }}>
                  This challenge is unavailable.
                </h1>
                <p className="qp-lead">
                  {malformedToken
                    ? 'This challenge link looks incomplete.'
                    : 'This invitation link may have expired, been withdrawn, or already been completed.'}
                </p>
                <motion.button
                  type="button"
                  className="qp-btn"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={startStandalonePractice}
                >
                  Play a standalone practice round <ArrowRight size={17} />
                </motion.button>
                <button
                  type="button"
                  className="qp-btn white"
                  onClick={() => {
                    if (window.history.length > 1) window.history.back();
                    else startStandalonePractice();
                  }}
                >
                  Close
                </button>
              </motion.article>
            )}

            {/* Intro Screen */}
            {inviteState !== 'unavailable' && screen === 'intro' && (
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
                    <Flame size={12} /> BROKE CLUB · QUIZPOP
                  </span>
                  <span className="qp-kicker">15 VISUAL QUESTIONS · 2 MIN</span>
                </div>

                <div className="qp-intro-hero-img">
                  <ResponsiveImage
                    src="/quiz-art/verdict-supervised.jpg"
                    entry={QUIZ_ART_MANIFEST['/quiz-art/verdict-supervised.jpg']}
                    alt="Broke Club visual challenge"
                    sizes="(max-width: 640px) 92vw, 620px"
                    width="640"
                    height="360"
                    loading="eager"
                    fetchPriority="high"
                  />
                </div>

                <h1 className="qp-headline" style={{ textAlign: 'center' }}>
                  Can you make $10M last longer than me?
                </h1>

                <p className="qp-lead" style={{ textAlign: 'center' }}>
                  15 quick visual choices. Zero login or typing. Spend boldly, guard your balance, or accidentally hit negative dollars — and see your personality result immediately.
                </p>

                {inviteToken && (
                  <div className="qp-privacy-box">
                    <p style={{ margin: '0 0 8px', fontSize: 13.5, lineHeight: 1.5 }}>
                      You can play privately. If you share at the end, the person who sent this link can see your answers and the interests they suggest.{' '}
                      <button
                        type="button"
                        className="qp-inline-link"
                        onClick={() => setShowSharingDetails(true)}
                      >
                        Sharing details
                      </button>
                    </p>

                    <div className="qp-eligibility-row" role="group" aria-label="Sharing preference">
                      <label className="qp-radio-pill">
                        <input
                          type="radio"
                          name="qp-eligibility"
                          checked={ageEligible}
                          onChange={() => setAgeEligible(true)}
                        />
                        <span>18+ (allow optional sharing at end)</span>
                      </label>
                      <label className="qp-radio-pill">
                        <input
                          type="radio"
                          name="qp-eligibility"
                          checked={!ageEligible}
                          onChange={() => setAgeEligible(false)}
                        />
                        <span>Under 18 / local-only play</span>
                      </label>
                    </div>
                  </div>
                )}

                <motion.button
                  type="button"
                  className="qp-btn"
                  disabled={inviteState === 'checking'}
                  whileHover={{ scale: 1.025, y: -2 }}
                  whileTap={{ scale: 0.97, y: 2 }}
                  onClick={handleStartQuiz}
                >
                  {inviteState === 'checking' ? 'Loading quiz…' : 'Play'} <ArrowRight size={18} />
                </motion.button>
              </motion.article>
            )}

            {/* Question Screen */}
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
                      whileHover={{ scale: 1.03, y: -4 }}
                      whileTap={{ scale: 0.96, y: 2 }}
                      onClick={() => pickChoice(opt.index)}
                    >
                      <div className="qp-choice-media">
                        <ResponsiveImage
                          src={opt.image}
                          entry={QUIZ_ART_MANIFEST[opt.image]}
                          alt={opt.text}
                          sizes="(max-width: 640px) 46vw, 310px"
                          width="320"
                          height="200"
                          loading="eager"
                          fetchPriority="high"
                        />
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

            {/* Verdict Screen — Complete Local Result ALWAYS visible before & through any sharing state */}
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

                <motion.div
                  className="qp-verdict-img-wrap"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.1, duration: 0.4 }}
                >
                  <ResponsiveImage
                    src={outcome.verdictImage}
                    entry={QUIZ_ART_MANIFEST[outcome.verdictImage]}
                    alt={outcome.verdict}
                    className="qp-verdict-img"
                    sizes="(max-width: 640px) 92vw, 620px"
                    width="640"
                    height="360"
                    loading="eager"
                    fetchPriority="high"
                  />
                  <div className="qp-verdict-pills">
                    <span className={`qp-chip ${outcome.cash <= 0 ? 'danger' : ''}`}>
                      {outcome.cashFormatted} left
                    </span>
                    <span className="qp-chip aura">{outcome.aura} aura</span>
                  </div>
                </motion.div>

                <motion.p
                  className="qp-verdict-paragraph"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.16 }}
                >
                  {outcome.personalityParagraph}
                </motion.p>

                {/* Equal-Prominence Optional Sharing Block (01 & 03) */}
                {canOfferShare && shareStatus !== 'done' && (
                  <section className="qp-share-box" aria-label="Optional sharing decision">
                    {shareStatus === 'prompt' || shareStatus === 'sending' || shareStatus === 'uncertain' ? (
                      <>
                        <h3 style={{ margin: '0 0 8px', fontFamily: "'Fraunces', serif", fontSize: 21 }}>
                          Share your choices?
                        </h3>
                        <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--qp-muted)', lineHeight: 1.55 }}>
                          The person who sent this link will see your individual answers and a summary of your interests. They can use these to get personalised recommendations based on what you like. Available until{' '}
                          <strong>{formatExpiryDate(inviteExpiry)}</strong>.
                        </p>

                        <details className="qp-details" style={{ marginBottom: 12 }}>
                          <summary>Review answers ({outcome.steps.length})</summary>
                          <ol style={{ margin: '8px 0 4px', paddingLeft: 20, fontSize: 13, lineHeight: 1.55 }}>
                            {outcome.steps.map((s) => (
                              <li key={s.round}>
                                <strong>{s.label}</strong> ({s.costFormatted})
                              </li>
                            ))}
                          </ol>
                        </details>

                        {shareStatus === 'uncertain' && shareError && (
                          <div className="qp-banner warn" role="alert">
                            {shareError}
                          </div>
                        )}

                        <div className="qp-equal-actions">
                          <motion.button
                            type="button"
                            className="qp-btn mint"
                            disabled={shareStatus === 'sending'}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={handleShareChoices}
                          >
                            <Send size={15} />
                            {shareStatus === 'sending'
                              ? 'Sharing…'
                              : shareStatus === 'uncertain'
                                ? 'Retry sharing'
                                : 'Share choices'}
                          </motion.button>

                          <motion.button
                            type="button"
                            className="qp-btn white"
                            disabled={shareStatus === 'sending'}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={handleKeepPrivate}
                          >
                            <Lock size={15} /> Keep private
                          </motion.button>
                        </div>

                        <div style={{ marginTop: 8, textAlign: 'center' }}>
                          <button
                            type="button"
                            className="qp-inline-link"
                            onClick={() => setShowSharingDetails(true)}
                          >
                            <Info size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                            Sharing details & privacy
                          </button>
                        </div>
                      </>
                    ) : shareStatus === 'shared' ? (
                      <>
                        <div className="qp-banner ok">
                          <Check size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                          Choices shared with the person who sent you this quiz.
                        </div>
                        {shareError && <div className="qp-banner error">{shareError}</div>}
                        <div className="qp-equal-actions" style={{ marginTop: 10 }}>
                          {withdrawalToken && (
                            <button
                              type="button"
                              className="qp-btn white"
                              disabled={withdrawing}
                              onClick={handleWithdraw}
                            >
                              <Undo2 size={15} /> {withdrawing ? 'Withdrawing…' : 'Withdraw shared choices'}
                            </button>
                          )}
                          <button
                            type="button"
                            className="qp-btn mint"
                            onClick={() => setShareStatus('done')}
                          >
                            Done
                          </button>
                        </div>
                      </>
                    ) : shareStatus === 'withdrawn' ? (
                      <div className="qp-banner info">
                        Your shared choices were withdrawn and removed from the server.
                      </div>
                    ) : shareStatus === 'private' ? (
                      <div className="qp-banner info">
                        <Lock size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                        Your choices stayed on this device.
                      </div>
                    ) : shareStatus === 'unavailable' ? (
                      <div className="qp-banner warn">{shareError}</div>
                    ) : null}
                  </section>
                )}

                {!ageEligible && inviteToken && (
                  <div className="qp-banner info">
                    <Lock size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    Local-only mode active — your choices stayed on this device.
                  </div>
                )}

                {/* Clean QuizPop Exit Controls */}
                <div className="qp-equal-actions" style={{ marginTop: 14 }}>
                  <motion.button
                    type="button"
                    className="qp-btn white"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => downloadPublicScorecard(outcome)}
                  >
                    <Download size={16} /> Download scorecard
                  </motion.button>

                  <motion.button
                    type="button"
                    className="qp-btn lilac"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={resetLocalRun}
                  >
                    <RotateCcw size={16} /> Play again locally
                  </motion.button>
                </div>
              </motion.article>
            )}
          </AnimatePresence>
        </main>

        {/* Truthful Sharing Details & Privacy Modal (stays within QuizPop) */}
        <AnimatePresence>
          {showSharingDetails && (
            <motion.div
              className="qp-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSharingDetails(false)}
              role="dialog"
              aria-modal="true"
              aria-label="Sharing details"
            >
              <motion.div
                className="qp-modal"
                initial={{ opacity: 0, scale: 0.94, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 12 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <h3 style={{ margin: 0, fontFamily: "'Fraunces', serif", fontSize: 22 }}>
                    Sharing details & privacy
                  </h3>
                  <button
                    type="button"
                    className="qp-modal-close"
                    onClick={() => setShowSharingDetails(false)}
                    aria-label="Close sharing details"
                  >
                    <X size={16} />
                  </button>
                </div>
                <ul style={{ margin: '0 0 14px', paddingLeft: 18, fontSize: 13.5, lineHeight: 1.6, color: 'var(--qp-ink)' }}>
                  <li>
                    <strong>What is shared if you choose Share choices:</strong> only your 15 quiz option choices (no name, email, or account).
                  </li>
                  <li>
                    <strong>Who receives it:</strong> the person who sent you this link can view your choices and an interest summary to get personalised recommendations based on what you like.
                  </li>
                  <li>
                    <strong>If you keep it private:</strong> nothing is transmitted to the server; your result stays only on this device.
                  </li>
                  <li>
                    <strong>Retention & withdrawal:</strong> shared responses automatically expire 30 days after invitation creation ({formatExpiryDate(inviteExpiry)}). You can withdraw your shared choices right after sharing, though withdrawal cannot erase notes someone already saved offline.
                  </li>
                  <li>
                    <strong>Under 18:</strong> choose “Under 18 / local-only play” so no answers or identifiers leave your browser.
                  </li>
                </ul>
                <button
                  type="button"
                  className="qp-btn"
                  onClick={() => setShowSharingDetails(false)}
                >
                  Got it
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
