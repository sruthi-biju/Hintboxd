import React from 'react';
import { motion } from 'framer-motion';
import { Gift, Link2, Sparkles } from 'lucide-react';

const STEPS = [
  {
    num: '01',
    icon: Sparkles,
    title: 'Pick a disguise quiz',
    body: 'Choose a funny, low-pressure game like Broke Club and generate one private link per loved one — no sign-up or wishlist needed.',
    tag: 'Takes 5 seconds',
  },
  {
    num: '02',
    icon: Link2,
    title: 'Send only the decoy link',
    body: 'They open QuizPop!, a completely different, bright BuzzFeed-style quiz site. They tap through for laughs, bragging rights, and roasts.',
    tag: 'Zero gift spoilers',
  },
  {
    num: '03',
    icon: Gift,
    title: 'Unwrap evidence-backed clues',
    body: 'If they choose to share their run, your private Hintboxd dossier decodes repeated preferences, colour/vibe cues, and what to check before buying.',
    tag: 'Private & deletable',
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="hb-how-section" aria-label="How Hintboxd works">
      <div className="hb-section-head">
        <span className="hb-eyebrow">
          <Gift size={13} /> HOW THE SURPRISE WORKS
        </span>
        <h2 className="hb-title" style={{ marginTop: 6 }}>
          Ask nothing. Unwrap everything.
        </h2>
        <p className="hb-section-sub">
          Direct wishlists ruin the magic. Hintboxd turns gift hunting into a playful rivalry they actually want to tap through.
        </p>
      </div>

      <div className="hb-how-grid">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          return (
            <motion.article
              key={step.num}
              className="hb-how-card"
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24, delay: idx * 0.08 }}
              whileHover={{ y: -6 }}
            >
              <div className="hb-wax-seal">
                <span>{step.num}</span>
              </div>
              <div className="hb-how-icon">
                <Icon size={20} />
              </div>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
              <span className="hb-how-tag">{step.tag}</span>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}
