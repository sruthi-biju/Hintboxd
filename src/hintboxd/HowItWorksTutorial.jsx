import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  EyeOff,
  Gift,
  KeyRound,
  Lock,
  MessageCircle,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { copyTextWithFallback } from '../lib/client-utils.js';

const SUGGESTED_INVITE = 'I just played Broke Club on QuizPop! Think you can beat my score?';

const TUTORIAL_STEPS = [
  {
    num: '01',
    short: 'Sign in & set score',
    eyebrow: 'STEP 01 · YOUR ACCOUNT',
    title: 'Sign in, play once & create your link',
    body: 'Sign in or create a free Hintboxd account with your email and password. Play Broke Club once (~2 minutes) to lock in your own challenger score, add an optional private nickname and INR budget cap, and create your challenge link.',
    bullets: [
      'Your challenger score saves to your account so you can reuse or replay it for future links.',
      'Keep up to 3 active links at a time — revoking or deleting a link frees a slot immediately.',
      'All links, nicknames, budgets, and gift picks sync securely across any device you sign into.',
    ],
    visualTag: 'TWO SEPARATE SURFACES',
    visualLines: [
      { label: 'Send to friend', value: 'QuizPop! challenge link (game only, zero gift copy)', tone: 'rose' },
      { label: 'Keep private', value: 'Hintboxd report in My links (synced to your account)', tone: 'gold' },
    ],
  },
  {
    num: '02',
    short: 'Share challenge',
    eyebrow: 'STEP 02 · SURPRISE PROTECTED',
    title: 'They see your score & try to beat it',
    body: 'Opening your link takes them to QuizPop! — a bright, standalone visual quiz showing your verdict (“Alex got Overdraft Main Character! Find out yours”). Zero Hintboxd branding, no login needed for them, and no gift prompts.',
    bullets: [
      'Feels 100% like a fun head-to-head friend challenge.',
      'No sign-in or typing for your recipient — just 15 quick image taps in ~2 minutes.',
      'Under-18 or privacy-preferring players can always choose Play offline to stay local.',
    ],
    visualTag: 'WHAT THEY EXPERIENCE',
    visualLines: [
      { label: 'Challenge card', value: '“Sruthi got Overdraft Main Character ($0 left)! Find out yours”', tone: 'rose' },
      { label: 'Site look', value: 'Broke Club · QuizPop (bright visual quiz)', tone: 'gold' },
      { label: 'Surprise risk', value: 'Zero Hintboxd or gift references in player bundle', tone: 'mint' },
    ],
    showInviteHelper: true,
  },
  {
    num: '03',
    short: 'Auto-compare',
    eyebrow: 'STEP 03 · SEAMLESS & TRANSPARENT',
    title: 'Accept upfront — results sync on finish',
    body: 'Before playing, 18+ players see a clear challenge notice that their score and choices will be shared with you to compare results. The instant they finish, they see a You vs. Challenger comparison while their choices sync automatically to Hintboxd.',
    bullets: [
      'No extra post-quiz confirmation gate to lose casual players.',
      'Players can still tap Remove my answers right after finishing to withdraw their submission.',
      'Under-18 or offline mode keeps runs strictly on their device with zero server transfer.',
    ],
    visualTag: 'HEAD-TO-HEAD COMPARISON',
    visualLines: [
      { label: 'Instant compare', value: 'You vs. Challenger card shown immediately on finish', tone: 'mint' },
      { label: 'Auto delivery', value: 'Choices sync directly to your Hintboxd report (18+)', tone: 'gold' },
    ],
  },
  {
    num: '04',
    short: 'Pick 1 of 4 gifts',
    eyebrow: 'STEP 04 · CURATED SHORTLIST',
    title: 'Pick from up to four INR-fitted ideas',
    body: 'Open your report in My links from any device to see one strongest gift idea plus up to three distinct alternatives (four total) — each with an INR estimate range, a short reason drawn from their actual choices, and a collapsed Why these? breakdown.',
    bullets: [
      'Tap I’ll pick this to save your choice across devices, or Replace any single slot (Already owns, Too expensive, Wrong taste).',
      'Adjust your INR budget cap anytime without affecting quiz scores.',
      'Delete the report everywhere in one click once you have picked the gift.',
    ],
    visualTag: 'EXAMPLE ₹1,000 SHORTLIST',
    visualLines: [
      { label: 'Strongest idea', value: 'Make a pocket memory album · ₹350–₹700 estimate', tone: 'mint' },
      { label: 'Plus 3 more', value: 'Three distinct backup ideas fitted to your INR cap', tone: 'gold' },
      { label: 'One check', value: 'Confirm you have 6–8 crisp shared photos to print', tone: 'rose' },
    ],
  },
];

export function HowItWorksTutorial({ onCreateNow, onOpenDecks, busy }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const step = TUTORIAL_STEPS[stepIdx];

  const handleCopyInvite = async () => {
    const res = await copyTextWithFallback(SUGGESTED_INVITE);
    if (res.copied) {
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2400);
    }
  };

  return (
    <motion.main
      key="tutorial-page"
      className="hb-tutorial-wrap"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.3 }}
    >
      <div className="hb-section-head">
        <span className="hb-eyebrow">
          <Sparkles size={13} /> HOW IT WORKS
        </span>
        <h1 className="hb-title" style={{ marginTop: 6 }}>
          Send a quiz. Pick a gift in under a minute.
        </h1>
        <p className="hb-section-sub">
          Four transparent steps that keep the surprise intact for the giver and respect privacy for the player.
        </p>
      </div>

      <div className="hb-stepper" role="tablist" aria-label="Tutorial steps">
        {TUTORIAL_STEPS.map((item, idx) => {
          const active = idx === stepIdx;
          return (
            <button
              key={item.num}
              type="button"
              role="tab"
              aria-selected={active}
              className={`hb-step-pill ${active ? 'active' : ''}`}
              onClick={() => setStepIdx(idx)}
            >
              <span className="hb-step-pill-num">{item.num}</span>
              <span className="hb-step-pill-label">{item.short}</span>
            </button>
          );
        })}
      </div>

      <div className="hb-tutorial-stage">
        <AnimatePresence mode="wait">
          <motion.div
            key={step.num}
            className="hb-tutorial-grid"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
          >
            <div className="hb-tutorial-copy">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                <div className="hb-wax-seal-inline">{step.num}</div>
                <span className="hb-eyebrow" style={{ marginBottom: 0 }}>
                  {step.eyebrow}
                </span>
              </div>

              <h2>{step.title}</h2>
              <p className="hb-tutorial-lead">{step.body}</p>

              <ul className="hb-tutorial-bullets">
                {step.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>

              {step.showInviteHelper && (
                <div className="hb-invite-box">
                  <div className="hb-eyebrow" style={{ marginBottom: 6 }}>
                    <MessageCircle size={12} /> EXAMPLE INVITATION MESSAGE
                  </div>
                  <p style={{ margin: '0 0 10px', fontSize: 13.5, fontStyle: 'italic', color: 'var(--hb-cream)' }}>
                    “{SUGGESTED_INVITE}”
                  </p>
                  <button
                    type="button"
                    className="hb-btn-secondary"
                    style={{ padding: '8px 14px', fontSize: 13 }}
                    onClick={handleCopyInvite}
                  >
                    {copiedInvite ? <Check size={14} /> : <Copy size={14} />}
                    {copiedInvite ? 'Copied invite text' : 'Copy text'}
                  </button>
                </div>
              )}
            </div>

            <div className="hb-tutorial-visual">
              <div className="hb-visual-frame">
                <div className="hb-visual-bar">
                  <span className="hb-visual-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="hb-visual-tag">{step.visualTag}</span>
                </div>

                <div className="hb-visual-rows">
                  {step.visualLines.map((line, i) => (
                    <motion.div
                      key={line.label}
                      className={`hb-visual-row tone-${line.tone}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 + i * 0.08 }}
                    >
                      <span className="hb-visual-label">{line.label}</span>
                      <strong className="hb-visual-value">{line.value}</strong>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="hb-tutorial-nav">
          <button
            type="button"
            className="hb-btn-secondary"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          >
            <ArrowLeft size={15} /> Previous
          </button>

          <span className="hb-tutorial-counter">
            Step {stepIdx + 1} of {TUTORIAL_STEPS.length}
          </span>

          {stepIdx < TUTORIAL_STEPS.length - 1 ? (
            <motion.button
              type="button"
              className="hb-btn-primary"
              style={{ padding: '11px 24px', fontSize: 14 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setStepIdx((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1))}
            >
              Next step <ArrowRight size={15} />
            </motion.button>
          ) : (
            <motion.button
              type="button"
              className="hb-btn-primary"
              style={{ padding: '11px 24px', fontSize: 14 }}
              disabled={busy}
              whileTap={{ scale: 0.96 }}
              onClick={onCreateNow}
            >
              <Gift size={15} /> {busy ? 'Creating…' : 'Find a gift'}
            </motion.button>
          )}
        </div>
      </div>

      <div className="hb-rules-grid">
        <div className="hb-rule-card">
          <EyeOff size={18} />
          <h3>Separate QuizPop! flow</h3>
          <p>Players never see Hintboxd, budgets, or gift ideas — even on error or exit screens.</p>
        </div>
        <div className="hb-rule-card">
          <KeyRound size={18} />
          <h3>Account-scoped &amp; synced</h3>
          <p>Your signed-in account isolates your reports across devices; player links can never read host data.</p>
        </div>
        <div className="hb-rule-card">
          <Lock size={18} />
          <h3>Upfront 18+ notice &amp; undo</h3>
          <p>18+ challengers accept upfront, under-18 players stay offline, and answers can be removed anytime.</p>
        </div>
        <div className="hb-rule-card">
          <Trash2 size={18} />
          <h3>30-day auto-expiry</h3>
          <p>Invitations expire automatically in 30 days, or delete everything immediately anytime.</p>
        </div>
      </div>

      <div className="hb-tutorial-cta">
        <motion.button
          type="button"
          className="hb-btn-primary"
          disabled={busy}
          whileHover={{ scale: 1.03, y: -2 }}
          whileTap={{ scale: 0.96 }}
          onClick={onCreateNow}
        >
          <Send size={16} /> {busy ? 'Creating…' : 'Find a gift'}
        </motion.button>
        <button type="button" className="hb-btn-secondary" onClick={onOpenDecks}>
          View disguise library
        </button>
      </div>
    </motion.main>
  );
}
