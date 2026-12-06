import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUp, Gift, ShieldCheck } from 'lucide-react';
import { CHALLENGES } from '../lib/challenges-catalog.js';
import { HintboxdLogo } from './HintboxdLogo.jsx';

export function HintboxdFooter({ onNavigateTab, onPreviewChallenge, onOpenPolicy }) {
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
              Send a quick quiz. Get up to three gift ideas from the choices they share — without spoiling the surprise.
            </p>
            <div className="hb-footer-status">
              <span className="hb-status-dot" />
              <span>Broke Club · v2 Live</span>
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
                  Ready quiz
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
                  My links
                </button>
              </li>
            </ul>
          </div>

          <div className="hb-footer-col">
            <h3 className="hb-footer-heading">Quizzes</h3>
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
            <h3 className="hb-footer-heading">Trust & Policies</h3>
            <ul className="hb-footer-list">
              <li>
                <button type="button" className="hb-footer-link" onClick={() => onOpenPolicy?.('privacy')}>
                  <ShieldCheck size={13} style={{ marginRight: 5 }} /> Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" className="hb-footer-link" onClick={() => onOpenPolicy?.('terms')}>
                  Terms of Service
                </button>
              </li>
              <li>
                <button type="button" className="hb-footer-link" onClick={() => onOpenPolicy?.('security')}>
                  Security Practices
                </button>
              </li>
              <li>
                <button type="button" className="hb-footer-link" onClick={() => onOpenPolicy?.('cookies')}>
                  Cookie Notice
                </button>
              </li>
            </ul>
            <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--hb-muted)', lineHeight: 1.45 }}>
              <Gift size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              Separate QuizPop! player route · 30-day auto-expiry · Max 3 active links per account.
            </p>
          </div>
        </div>

        <div className="hb-footer-bottom">
          <span>© {new Date().getFullYear()} Hintboxd · Play first. Pick later.</span>
          <div className="hb-footer-bottom-right">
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
