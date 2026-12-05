import React, { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Play, Sparkles } from 'lucide-react';
import { CHALLENGES, DEFAULT_CHALLENGE_INDEX } from '../lib/challenges-catalog.js';
import { HintboxdLogo } from './HintboxdLogo.jsx';
import { ScrollBackdrop } from './ScrollBackdrop.jsx';
import { ParticleHero } from './ParticleHero.jsx';
import { PosterCarousel3D } from './PosterCarousel3D.jsx';
import { ArcGallery } from './ArcGallery.jsx';
import { HintboxdFooter } from './HintboxdFooter.jsx';
import { PreviewModal } from './PreviewModal.jsx';

export function HintboxdHomeApp() {
  const [tab, setTab] = useState('discover');
  const [activeIndex, setActiveIndex] = useState(DEFAULT_CHALLENGE_INDEX);
  const [previewChallenge, setPreviewChallenge] = useState(null);

  const active = CHALLENGES[activeIndex];

  const openPlay = () => {
    window.location.href = '/play.html';
  };

  const scrollToChallenges = () => {
    document.getElementById('pick-challenge')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="hb-shell">
        <ScrollBackdrop />
        <div className="hb-grain" aria-hidden="true" />
        <div className="hb-content">
          <header className="hb-nav">
            <HintboxdLogo onClick={() => setTab('discover')} />

            <nav className="hb-nav-tabs" aria-label="Main navigation">
              {[
                { id: 'discover', label: 'Discover' },
                { id: 'library', label: 'Quiz library' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`hb-nav-tab ${tab === item.id ? 'active' : ''}`}
                  onClick={() => setTab(item.id)}
                >
                  {item.label}
                  {tab === item.id && (
                    <motion.span
                      layoutId="home-nav-underline"
                      className="hb-nav-underline"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                </button>
              ))}
            </nav>

            <div className="hb-nav-right" />
          </header>

          <AnimatePresence mode="wait">
            {tab === 'discover' ? (
              <motion.main
                key="discover"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
              >
                <ParticleHero
                  eyebrow="INTERACTIVE CHALLENGE DECKS"
                  title="HINTBOXD"
                  hook="Chaotic choice-driven challenges built for bragging rights, wild spending sprees, and unforgettable verdicts. Pick a deck, test your instincts, and see how long you last."
                  ctaLabel="Pick your challenge"
                  onCtaClick={scrollToChallenges}
                />

                <section id="pick-challenge" className="hb-hero">
                  <motion.span
                    className="hb-eyebrow"
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                  >
                    <Sparkles size={13} /> FEATURED DECKS
                  </motion.span>
                  <motion.h2
                    className="hb-title"
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.45 }}
                  >
                    Pick your challenge
                  </motion.h2>

                  <PosterCarousel3D
                    items={CHALLENGES}
                    activeIndex={activeIndex}
                    onChange={setActiveIndex}
                  />

                  <div className="hb-meta-block">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={active.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.24 }}
                      >
                        <p className="hb-tagline">{active.tagline}</p>
                        <p className="hb-submeta">{active.meta}</p>
                        <div className="hb-cta-row">
                          {active.playable ? (
                            <motion.a
                              href="/play.html"
                              className="hb-btn-primary"
                              whileHover={{ scale: 1.04, y: -2 }}
                              whileTap={{ scale: 0.96 }}
                            >
                              <Play size={16} fill="currentColor" /> Play now
                            </motion.a>
                          ) : (
                            <button type="button" className="hb-btn-primary" disabled>
                              Coming soon
                            </button>
                          )}
                          <motion.button
                            type="button"
                            className="hb-link-preview"
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => setPreviewChallenge(active)}
                          >
                            Preview
                          </motion.button>
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </section>

                <ArcGallery
                  title="30 chaotic choices. Zero supervision."
                  subtitle="Hover any card above to peek inside Broke Club. Keep more cash than your rival to claim bragging rights — aura breaks ties, and the loser owes snacks."
                  pillars={[
                    { value: '₹100 Cr', label: 'Starting balance to blow or protect' },
                    { value: '30 Rounds', label: 'Fast taps — no typing or accounts' },
                    { value: '100% Local', label: 'Only shared if you explicitly choose to' },
                  ]}
                  onSelect={() => setPreviewChallenge(CHALLENGES[DEFAULT_CHALLENGE_INDEX])}
                />
              </motion.main>
            ) : (
              <motion.main
                key="library"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.3 }}
              >
                <div style={{ textAlign: 'center', padding: '12px 16px 0' }}>
                  <span className="hb-eyebrow">
                    <Sparkles size={13} /> CHALLENGE ARCHIVE
                  </span>
                  <h1 className="hb-title" style={{ marginTop: 4 }}>
                    Quiz library
                  </h1>
                </div>

                <div className="hb-library-grid">
                  {CHALLENGES.map((item, idx) => (
                    <motion.article
                      key={item.id}
                      className="hb-lib-card"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.06 }}
                      whileHover={{ y: -6 }}
                    >
                      <img src={item.poster} alt={item.title} />
                      <div className="hb-lib-body">
                        <span className="hb-eyebrow">{item.badge}</span>
                        <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: 22 }}>
                          {item.title}
                        </h3>
                        <p style={{ margin: 0, fontSize: 13, color: 'var(--hb-muted)', flex: 1 }}>
                          {item.tagline}
                        </p>
                        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                          {item.playable ? (
                            <a href="/play.html" className="hb-btn-primary" style={{ flex: 1, padding: '9px 12px', fontSize: 13 }}>
                              Play
                            </a>
                          ) : (
                            <button type="button" className="hb-btn-secondary" style={{ flex: 1, padding: '9px 12px', fontSize: 13 }} disabled>
                              Soon
                            </button>
                          )}
                          <button
                            type="button"
                            className="hb-btn-secondary"
                            style={{ padding: '9px 12px', fontSize: 13 }}
                            onClick={() => setPreviewChallenge(item)}
                          >
                            Preview
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </div>
              </motion.main>
            )}
          </AnimatePresence>

          <HintboxdFooter
            mode="public"
            onNavigateTab={setTab}
            onPreviewChallenge={setPreviewChallenge}
          />

          <PreviewModal
            challenge={previewChallenge}
            onClose={() => setPreviewChallenge(null)}
            actionLabel="Play Broke Club →"
            onAction={openPlay}
          />
        </div>
      </div>
    </MotionConfig>
  );
}
