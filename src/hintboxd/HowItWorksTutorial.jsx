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

const SUGGESTED_INVITE = '$10M and zero supervision. How long do you last?';

const TUTORIAL_STEPS = [
  {
    num: '01',
    short: 'Create link',
    eyebrow: 'STEP 01 · UNDER A MINUTE',
    title: 'Pick a quiz & optional INR budget',
    body: 'Click Find a gift, add an optional local nickname and INR budget cap (₹500 to ₹5,000 or Flexible), and create a unique invitation link. No contact details or accounts are needed.',
    bullets: [
      'Nicknames and budget caps stay strictly on your device — never sent to the server.',
      'Your guest session cookie keeps your private report accessible in My links.',
      'Links automatically expire 30 days after creation.',
    ],
    visualTag: 'TWO SEPARATE SURFACES',
    visualLines: [
      { label: 'Send to recipient', value: 'QuizPop! link (game only, zero gift copy)', tone: 'rose' },
      { label: 'Keep private', value: 'Hintboxd report in My links (session-protected)', tone: 'gold' },
    ],
  },
  {
    num: '02',
    short: 'Share quiz',
    eyebrow: 'STEP 02 · SURPRISE PROTECTED',
    title: 'They play an independent QuizPop! challenge',
    body: 'Opening your link takes them to QuizPop! — a bright, standalone visual quiz. No Hintboxd branding, no gift prompts, and zero pre-consent progress pings leave their browser while they play.',
    bullets: [
      'Share just the quiz link with a casual challenge line.',
      'No sign-in, typing, or personal questions — 15 quick image taps in ~2 minutes.',
      'Under-18 or local-only mode keeps every run completely offline on their device.',
    ],
    visualTag: 'WHAT THEY EXPERIENCE',
    visualLines: [
      { label: 'Site look', value: 'Broke Club · QuizPop (bright visual quiz)', tone: 'rose' },
      { label: 'Prompt', value: '“Can you make $10M last longer than me?”', tone: 'gold' },
      { label: 'Surprise risk', value: 'Zero Hintboxd or gift references in player bundle', tone: 'mint' },
    ],
    showInviteHelper: true,
  },
  {
    num: '03',
    short: 'Opt-in share',
    eyebrow: 'STEP 03 · BUILT ON CONSENT',
    title: 'Full result first — sharing is always optional',
    body: 'As soon as they finish, they see their full personality verdict locally. Below it, Share choices and Keep private sit with equal prominence, plus a clear expiry date and a private Withdraw control if they change their mind.',
    bullets: [
      'Verdicts are never locked behind sharing.',
      'If they tap Keep private, nothing leaves their device and your report stays on Waiting.',
      'If they share, they can withdraw their submission cleanly with their private receipt.',
    ],
    visualTag: 'CONSENT & CONTROL',
    visualLines: [
      { label: 'Result first', value: 'Verdict, score & roast visible locally immediately', tone: 'mint' },
      { label: 'Equal choice', value: 'Share choices  ·  Keep private', tone: 'gold' },
    ],
  },
  {
    num: '04',
    short: 'Pick one gift',
    eyebrow: 'STEP 04 · ONE SHORTLIST',
    title: 'Pick from up to three INR-fitted ideas',
    body: 'Open your report in My links to see one strongest gift idea first plus up to two distinct alternatives — each with an INR estimate range, a short reason drawn from their actual choices, and a collapsed Why these? breakdown.',
    bullets: [
      'Tap I’ll pick this to save your choice on this device, or Replace any single slot (Already owns, Too expensive, Wrong taste).',
      'Adjust your INR budget cap anytime without affecting quiz scores.',
      'Delete the report everywhere in one click once you have picked the gift.',
    ],
    visualTag: 'EXAMPLE ₹1,000 SHORTLIST',
    visualLines: [
      { label: 'Strongest idea', value: 'Make a pocket memory album · ₹350–₹700 estimate', tone: 'mint' },
      { label: 'Reason', value: 'They chose a film camera and a golden-hour picnic', tone: 'gold' },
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
          <h3>Session-scoped reports</h3>
          <p>HttpOnly guest sessions isolate your reports; player links can never read host data.</p>
        </div>
        <div className="hb-rule-card">
          <Lock size={18} />
          <h3>Consent & withdrawal</h3>
          <p>Sharing is strictly opt-in after seeing results, with immediate player withdrawal.</p>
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
          View quiz library
        </button>
      </div>
    </motion.main>
  );
}
