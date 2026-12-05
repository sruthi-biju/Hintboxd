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

const SUGGESTED_INVITE =
  'ediii try this 😂 let’s see who goes bankrupt first. Loser owes the other one a snack.';

const TUTORIAL_STEPS = [
  {
    num: '01',
    short: 'Create a disguise',
    eyebrow: 'STEP 01 · PICK YOUR DECOY',
    title: 'Mint a one-person secret link',
    body: 'Choose a playful disguise quiz like Broke Club and click Create. Hintboxd generates two separate cryptographic links: a public player link for your loved one, and a private host dossier URL just for you.',
    bullets: [
      'Create one fresh link per person (and a separate one if you want to play too).',
      'Bookmark your private host URL immediately — no account or password required.',
      'Your host secret never leaves your URL fragment and can never be guessed from the player link.',
    ],
    visualTag: 'TWO SEPARATE LINKS',
    visualLines: [
      { label: 'Send to them', value: '/play.html#a8f2… (QuizPop! decoy)', tone: 'rose' },
      { label: 'Keep private', value: '/host/#91c4… (Your Gift Dossier)', tone: 'gold' },
    ],
  },
  {
    num: '02',
    short: 'Send the decoy',
    eyebrow: 'STEP 02 · KEEP THE SURPRISE',
    title: 'They land on a completely different website',
    body: 'When they open the player link, they never see Hintboxd. They see QuizPop! — a bright, playful BuzzFeed-style quiz about blowing ₹100 crore in 100 days. Zero gift copy, zero wishlists, zero suspicion.',
    bullets: [
      'Frame it as friendly sibling or friend rivalry so tapping through feels effortless.',
      'Even if they inspect the page, there is zero mention of Hintboxd or gift clues in the player bundle.',
      'No typing, sign-up, or personal questions — just 30 rapid, funny tap choices.',
    ],
    visualTag: 'WHAT THEY EXPERIENCE',
    visualLines: [
      { label: 'Site look', value: 'QuizPop! · Bright pastel pop-quiz magazine', tone: 'rose' },
      { label: 'Hook', value: '“₹100 crore. How fast can you go broke?”', tone: 'gold' },
      { label: 'Gift mention', value: 'None — 0% surprise leakage', tone: 'mint' },
    ],
    showInviteHelper: true,
  },
  {
    num: '03',
    short: 'Optional share',
    eyebrow: 'STEP 03 · BUILT ON TRUST',
    title: 'They see their verdict first — sharing is their choice',
    body: 'At the end of the quiz, they immediately get their verdict, remaining cash, aura, biggest bill, and Amma roast locally on their device. Then they can optionally tap Share all choices with challenger, or Play without sharing.',
    bullets: [
      'Scores are never locked behind sharing and nothing is sent silently in the background.',
      'Plain-language disclosure tells them what sharing sends (choices only, no name or account).',
      'Each invite records at most one submission — rematches never overwrite their first run.',
    ],
    visualTag: 'PLAYER CONSENT FLOW',
    visualLines: [
      { label: 'Verdict', value: 'Shown locally before any network request', tone: 'mint' },
      { label: 'Choices', value: 'Share with challenger · OR · Play without sharing', tone: 'gold' },
    ],
  },
  {
    num: '04',
    short: 'Unwrap clues',
    eyebrow: 'STEP 04 · PICK A THOUGHTFUL GIFT',
    title: 'Decode repeated clues, colours & what to check',
    body: 'Open your private host link and tap Refresh results. Hintboxd highlights repeated preference clues across multiple rounds, separates free preference picks from cash-saving strategy picks, and shows every decision in an itemised receipt.',
    bullets: [
      'Every gift idea links back to the exact quiz choices that triggered it.',
      'Flags competing explanations (e.g., “picked because it was the cheapest option”) and checks like “make sure they don’t already own one”.',
      'Once you’ve chosen the gift, delete the dossier permanently in one click.',
    ],
    visualTag: 'EXAMPLE UNWRAPPED CLUE',
    visualLines: [
      { label: 'Strong clue', value: 'Photography & memories (2 free rounds + outing)', tone: 'mint' },
      { label: 'Style cue', value: 'Jet colour: 🌲 Forest green · Flex: 🫶 Someone remembered', tone: 'gold' },
      { label: 'Starting point', value: 'Mini photo album of shared memories or instant film packs', tone: 'rose' },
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
          <Sparkles size={13} /> INTERACTIVE WALKTHROUGH
        </span>
        <h1 className="hb-title" style={{ marginTop: 6 }}>
          How Hintboxd works
        </h1>
        <p className="hb-section-sub">
          Four simple steps to secretly uncover what your loved one actually wants — disguised as a fun quiz they’ll genuinely enjoy playing.
        </p>
      </div>

      {/* Stepper Pill Bar */}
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

      {/* Interactive Tutorial Stage Card */}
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
            {/* Left: Explanation & Tips */}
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
                    <MessageCircle size={12} /> READY-TO-SEND INVITE IDEA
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
                    {copiedInvite ? 'Copied invite message' : 'Copy suggested text'}
                  </button>
                </div>
              )}
            </div>

            {/* Right: Cohesive Dark Atelier Preview Frame */}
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

        {/* Prev / Next Controls */}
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
              <Gift size={15} /> {busy ? 'Creating…' : 'Create secret quiz link'}
            </motion.button>
          )}
        </div>
      </div>

      {/* Golden Rules / Quick Reference Grid */}
      <div className="hb-rules-grid">
        <div className="hb-rule-card">
          <EyeOff size={18} />
          <h3>Complete disguise</h3>
          <p>The player link opens QuizPop! with its own design, wording, and bundle — never referencing Hintboxd.</p>
        </div>
        <div className="hb-rule-card">
          <KeyRound size={18} />
          <h3>Private host key</h3>
          <p>Only your bookmarked host URL can read or delete clues. Player tokens cannot access your report.</p>
        </div>
        <div className="hb-rule-card">
          <Lock size={18} />
          <h3>Consent-first sharing</h3>
          <p>Nothing leaves their device unless they deliberately choose to share their choices at the end.</p>
        </div>
        <div className="hb-rule-card">
          <Trash2 size={18} />
          <h3>Clean up anytime</h3>
          <p>Once you pick the perfect gift, wipe the challenge and all stored answers with one click.</p>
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
          <Send size={16} /> {busy ? 'Creating secret link…' : 'Create your first secret quiz link'}
        </motion.button>
        <button type="button" className="hb-btn-secondary" onClick={onOpenDecks}>
          Browse disguise decks
        </button>
      </div>
    </motion.main>
  );
}
