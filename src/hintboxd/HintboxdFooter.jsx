import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUp, ShieldCheck } from 'lucide-react';
import { CHALLENGES } from '../lib/challenges-catalog.js';
import { HintboxdLogo } from './HintboxdLogo.jsx';

export function HintboxdFooter({
  mode = 'public', // 'public' | 'host'
  onNavigateTab,
  onPreviewChallenge,
}) {
  const scrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToDecks = () => {
    onNavigateTab && onNavigateTab('discover');
    setTimeout(() => {
      document.getElementById('pick-challenge')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  return (
    <motion.footer
      className="hb-footer"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5 }}
    >
      <div className="hb-footer-inner">
        <div className="hb-footer-grid">
          {/* Brand column */}
          <div className="hb-footer-brand">
            <HintboxdLogo onClick={scrollTop} />
            <p className="hb-footer-desc">
              {mode === 'host'
                ? 'Play first. Pick later. Turn playful challenges into thoughtful, evidence-backed clues without spoiling the surprise.'
                : 'Play first. Laugh later. Choice-driven challenges built for bragging rights, wild hypotheticals, and instant verdicts.'}
            </p>
            <div className="hb-footer-status">
              <span className="hb-status-dot" />
              <span>Broke Club v1 · Live</span>
            </div>
          </div>

          {/* Explore column */}
          <div className="hb-footer-col">
            <h3 className="hb-footer-heading">Explore</h3>
            <ul className="hb-footer-list">
              <li>
                <button type="button" className="hb-footer-link" onClick={scrollTop}>
                  Top spotlight
                </button>
              </li>
              <li>
                <button type="button" className="hb-footer-link" onClick={scrollToDecks}>
                  Pick your challenge
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="hb-footer-link"
                  onClick={() => {
                    onNavigateTab && onNavigateTab('library');
                    scrollTop();
                  }}
                >
                  Quiz library
                </button>
              </li>
              {mode === 'host' ? (
                <li>
                  <button
                    type="button"
                    className="hb-footer-link"
                    onClick={() => {
                      onNavigateTab && onNavigateTab('links');
                      scrollTop();
                    }}
                  >
                    My links
                  </button>
                </li>
              ) : (
                <li>
                  <a className="hb-footer-link" href="/play.html">
                    Play Broke Club
                  </a>
                </li>
              )}
            </ul>
          </div>

          {/* Challenges column */}
          <div className="hb-footer-col">
            <h3 className="hb-footer-heading">Decks</h3>
            <ul className="hb-footer-list">
              {CHALLENGES.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="hb-footer-link"
                    onClick={() => onPreviewChallenge && onPreviewChallenge(item)}
                  >
                    {item.title}
                    {!item.playable && <span className="hb-footer-soon">Soon</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Privacy & Principles column */}
          <div className="hb-footer-col">
            <h3 className="hb-footer-heading">Principles</h3>
            <ul className="hb-footer-list hb-footer-notes">
              <li>
                <ShieldCheck size={14} /> Zero accounts or sign-ups required
              </li>
              <li>
                <ShieldCheck size={14} /> Scores stay local until explicit share
              </li>
              <li>
                <ShieldCheck size={14} /> Identical rules for every player
              </li>
              {mode === 'host' && (
                <li>
                  <ShieldCheck size={14} /> One-click permanent report deletion
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="hb-footer-bottom">
          <span>© {new Date().getFullYear()} Hintboxd · All decks frozen & fair.</span>
          <div className="hb-footer-bottom-right">
            <span className="hb-footer-kbd">Tip: Use ← → arrows to browse decks</span>
            <motion.button
              type="button"
              className="hb-back-top"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={scrollTop}
              aria-label="Back to top"
            >
              <ArrowUp size={14} /> Top
            </motion.button>
          </div>
        </div>
      </div>
    </motion.footer>
  );
}
