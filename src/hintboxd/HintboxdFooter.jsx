import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUp, Gift, ShieldCheck } from 'lucide-react';
import { CHALLENGES } from '../lib/challenges-catalog.js';
import { HintboxdLogo } from './HintboxdLogo.jsx';

export function HintboxdFooter({ onNavigateTab, onPreviewChallenge }) {
  const scrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToSection = (id) => {
    onNavigateTab && onNavigateTab('discover');
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
          <div className="hb-footer-brand">
            <HintboxdLogo onClick={scrollTop} />
            <p className="hb-footer-desc">
              Hintboxd is a gift discovery platform disguised as fun, shareable quizzes — helping you secretly figure out what someone actually wants without spoiling the surprise.
            </p>
            <div className="hb-footer-status">
              <span className="hb-status-dot" />
              <span>Broke Club Disguise · v1 Live</span>
            </div>
          </div>

          <div className="hb-footer-col">
            <h3 className="hb-footer-heading">Platform</h3>
            <ul className="hb-footer-list">
              <li>
                <button
                  type="button"
                  className="hb-footer-link"
                  onClick={() => {
                    onNavigateTab && onNavigateTab('how');
                    scrollTop();
                  }}
                >
                  How it works
                </button>
              </li>
              <li>
                <button type="button" className="hb-footer-link" onClick={() => scrollToSection('pick-challenge')}>
                  Pick a disguise quiz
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
                  Disguise library
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="hb-footer-link"
                  onClick={() => {
                    onNavigateTab && onNavigateTab('links');
                    scrollTop();
                  }}
                >
                  My secret links
                </button>
              </li>
            </ul>
          </div>

          <div className="hb-footer-col">
            <h3 className="hb-footer-heading">Disguise Decks</h3>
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

          <div className="hb-footer-col">
            <h3 className="hb-footer-heading">Trust & Privacy</h3>
            <ul className="hb-footer-list hb-footer-notes">
              <li>
                <Gift size={14} /> Separate BuzzFeed-style player site
              </li>
              <li>
                <ShieldCheck size={14} /> Zero accounts or wishlists required
              </li>
              <li>
                <ShieldCheck size={14} /> Answers shared only if player consents
              </li>
              <li>
                <ShieldCheck size={14} /> One-click permanent report deletion
              </li>
            </ul>
          </div>
        </div>

        <div className="hb-footer-bottom">
          <span>© {new Date().getFullYear()} Hintboxd · Play first. Pick later.</span>
          <div className="hb-footer-bottom-right">
            <span className="hb-footer-kbd">Tip: Use ← → arrows to browse disguise decks</span>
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
