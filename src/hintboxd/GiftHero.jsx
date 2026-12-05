import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronsDown, Eye, Gift, Sparkles } from 'lucide-react';

// Champagne gold, warm gift-tag cream, ribbon coral, wax-seal rose, fairy-light lavender
const PALETTE = ['#fdf6ea', '#f4c977', '#ea7256', '#d95878', '#b89eff'];

export function GiftHero({ onCreateNow, onScrollHow, busy }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const pointerRef = useRef({ x: -9999, y: -9999, active: false, burst: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);
  const [previewSide, setPreviewSide] = useState('decoy'); // 'decoy' | 'dossier'

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq) {
      setReducedMotion(mq.matches);
      const handler = (e) => setReducedMotion(e.matches);
      mq.addEventListener?.('change', handler);
      return () => mq.removeEventListener?.('change', handler);
    }
  }, []);

  // Auto-flip the mini magic-trick card every 5s unless user clicks it
  useEffect(() => {
    const timer = setInterval(() => {
      setPreviewSide((s) => (s === 'decoy' ? 'dossier' : 'decoy'));
    }, 4800);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    let animId = 0;
    let particles = [];
    let sparkles = [];
    let width = 0;
    let height = 0;

    function buildParticles() {
      const rect = container.getBoundingClientRect();
      width = Math.max(300, Math.floor(rect.width));
      height = Math.max(125, Math.floor(rect.height));

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const off = document.createElement('canvas');
      off.width = width;
      off.height = height;
      const octx = off.getContext('2d');

      const fontSize = Math.min(Math.max(width * 0.145, 50), 128);
      octx.clearRect(0, 0, width, height);
      octx.fillStyle = '#ffffff';
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.font = `italic 900 ${fontSize}px "Playfair Display", Georgia, serif`;
      octx.fillText('HINTBOXD', width / 2, height / 2 + 4);

      const img = octx.getImageData(0, 0, width, height).data;
      const gap = width < 480 ? 3 : 4;
      const next = [];

      for (let y = 0; y < height; y += gap) {
        for (let x = 0; x < width; x += gap) {
          const alpha = img[(y * width + x) * 4 + 3];
          if (alpha > 110) {
            const normX = x / width;
            const colorIdx =
              normX > 0.74 ? 2 : normX > 0.45 ? 1 : Math.random() > 0.9 ? 3 : 0;
            next.push({
              ox: x,
              oy: y,
              x: x + (Math.random() - 0.5) * 44,
              y: y + (Math.random() - 0.5) * 44,
              vx: 0,
              vy: 0,
              size: gap * (0.56 + Math.random() * 0.34),
              baseColor: PALETTE[colorIdx],
              sparkColor: PALETTE[Math.floor(Math.random() * PALETTE.length)],
              phase: Math.random() * Math.PI * 2,
              energy: 0,
            });
          }
        }
      }
      particles = next;

      sparkles = Array.from({ length: 44 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.3,
        vy: -0.18 - Math.random() * 0.32,
        size: 1.2 + Math.random() * 2,
        alpha: 0.18 + Math.random() * 0.5,
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      }));
    }

    buildParticles();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => buildParticles());
    }

    const onResize = () => buildParticles();
    window.addEventListener('resize', onResize);

    let tick = 0;
    function frame() {
      tick += 0.025;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < sparkles.length; i++) {
        const d = sparkles[i];
        d.x += d.vx;
        d.y += d.vy;
        if (d.y < -4) {
          d.y = height + 4;
          d.x = Math.random() * width;
        }
        if (d.x < -4) d.x = width + 4;
        if (d.x > width + 4) d.x = -4;
        ctx.globalAlpha = d.alpha * (0.65 + 0.35 * Math.sin(tick * 2 + i));
        ctx.fillStyle = d.color;
        ctx.fillRect(d.x, d.y, d.size, d.size);
      }

      const pointer = pointerRef.current;
      const radius = width < 480 ? 64 : 96;
      const radiusSq = radius * radius;
      const isBurst = pointer.burst > 0;
      if (pointer.burst > 0) pointer.burst -= 1;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (pointer.active || isBurst) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          const effRadSq = isBurst ? radiusSq * 3.4 : radiusSq;
          if (distSq < effRadSq && distSq > 0.01) {
            const dist = Math.sqrt(distSq);
            const effRad = isBurst ? radius * 1.85 : radius;
            const force = (effRad - dist) / effRad;
            const swirl = Math.atan2(dy, dx) + 0.45;
            const push = force * (isBurst ? 13 : 6.2);
            p.vx += Math.cos(swirl) * push + (Math.random() - 0.5) * force * 2.4;
            p.vy += Math.sin(swirl) * push + (Math.random() - 0.5) * force * 2.4;
            p.energy = Math.min(1, p.energy + force * 0.78);
          }
        }

        const shimmerX = Math.sin(tick + p.phase) * 0.35;
        const shimmerY = Math.cos(tick * 1.1 + p.phase) * 0.35;
        p.vx += (p.ox + shimmerX - p.x) * 0.085;
        p.vy += (p.oy + shimmerY - p.y) * 0.085;
        p.vx *= 0.82;
        p.vy *= 0.82;
        p.x += p.vx;
        p.y += p.vy;
        p.energy *= 0.93;

        const s = p.size * (1 + p.energy * 0.65);
        ctx.globalAlpha = 0.9 + p.energy * 0.1;
        ctx.fillStyle = p.energy > 0.2 ? p.sparkColor : p.baseColor;
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      }

      ctx.globalAlpha = 1;
      animId = requestAnimationFrame(frame);
    }

    animId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
    };
  }, [reducedMotion]);

  const updatePointer = (clientX, clientY, active) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerRef.current.x = clientX - rect.left;
    pointerRef.current.y = clientY - rect.top;
    pointerRef.current.active = active;
  };

  const triggerBurst = (clientX, clientY) => {
    updatePointer(clientX, clientY, true);
    pointerRef.current.burst = 14;
  };

  return (
    <section className="hb-stage-hero" aria-label="Hintboxd secret gift discovery">
      <div className="hb-hero-beams" aria-hidden="true">
        <div className="hb-beam hb-beam-left" />
        <div className="hb-beam hb-beam-center" />
        <div className="hb-beam hb-beam-right" />
      </div>

      <div className="hb-hero-rail left" aria-hidden="true">
        <span className="hb-rail-dot" />
        <span className="hb-rail-line" />
        <span className="hb-rail-text">SECRET GIFT CLUES</span>
      </div>
      <div className="hb-hero-rail right" aria-hidden="true">
        <span className="hb-rail-text">PLAY FIRST · PICK LATER</span>
        <span className="hb-rail-line" />
        <span className="hb-rail-dot" />
      </div>

      <div className="hb-stage-hero-inner">
        <motion.div
          className="hb-hero-eyebrow"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <Gift size={13} />
          <span>SECRET GIFT DISCOVERY · DISGUISED AS A QUIZ</span>
        </motion.div>

        <div
          ref={containerRef}
          className="hb-dust-stage"
          onMouseMove={(e) => updatePointer(e.clientX, e.clientY, true)}
          onMouseLeave={() => {
            pointerRef.current.active = false;
          }}
          onClick={(e) => triggerBurst(e.clientX, e.clientY)}
          onTouchStart={(e) => {
            const t = e.touches[0];
            if (t) triggerBurst(t.clientX, t.clientY);
          }}
          onTouchMove={(e) => {
            const t = e.touches[0];
            if (t) updatePointer(t.clientX, t.clientY, true);
          }}
          onTouchEnd={() => {
            pointerRef.current.active = false;
          }}
          title="Hover or tap to scatter gold foil dust"
        >
          <h1 className={reducedMotion ? 'hb-dust-fallback' : 'sr-only'}>HINTBOXD</h1>
          {!reducedMotion && <canvas ref={canvasRef} className="hb-dust-canvas" aria-hidden="true" />}
        </div>

        <motion.p
          className="hb-hero-hook"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.12 }}
        >
          A gift discovery platform disguised as fun, shareable quizzes — helping you secretly figure out what someone actually wants without ever spoiling the surprise.
        </motion.p>

        {/* Live Interactive "The Magic Trick" Mini-Toggle Card */}
        <motion.div
          className="hb-trick-card"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.22 }}
        >
          <div className="hb-trick-tabs" role="tablist" aria-label="Compare what they see vs what you unwrap">
            <button
              type="button"
              role="tab"
              aria-selected={previewSide === 'decoy'}
              className={`hb-trick-tab ${previewSide === 'decoy' ? 'active' : ''}`}
              onClick={() => setPreviewSide('decoy')}
            >
              <Eye size={13} /> What they see
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={previewSide === 'dossier'}
              className={`hb-trick-tab ${previewSide === 'dossier' ? 'active' : ''}`}
              onClick={() => setPreviewSide('dossier')}
            >
              <Gift size={13} /> What you unwrap
            </button>
          </div>

          <AnimatePresence mode="wait">
            {previewSide === 'decoy' ? (
              <motion.div
                key="decoy"
                className="hb-trick-body decoy"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
              >
                <span className="hb-trick-badge pink">QuizPop! · Viral Quiz</span>
                <p>
                  <strong>“Pick a free sponsor drop:”</strong> 🎧 Headphones · 📸 Instant camera · 🎒 Crossbody bag
                </p>
                <small>Looks like a totally separate BuzzFeed-style quiz. Zero mention of gifts or Hintboxd.</small>
              </motion.div>
            ) : (
              <motion.div
                key="dossier"
                className="hb-trick-body dossier"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
              >
                <span className="hb-trick-badge gold">
                  <Sparkles size={11} /> Your Secret Hintboxd Report
                </span>
                <p>
                  <strong>Photography & memories (Strong clue):</strong> Instant camera + Picnic & photos → try a printed mini album or film packs.
                </p>
                <small>Backed by exact choices, colour/vibe notes, and what to check before buying.</small>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <motion.div
          className="hb-hero-actions"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <motion.button
            type="button"
            className="hb-btn-primary"
            disabled={busy}
            whileHover={{ scale: 1.04, y: -2 }}
            whileTap={{ scale: 0.96 }}
            onClick={onCreateNow}
          >
            {busy ? 'Wrapping secret link…' : 'Create a secret quiz link'} <ArrowRight size={17} />
          </motion.button>
          <motion.button
            type="button"
            className="hb-btn-secondary"
            whileHover={{ scale: 1.03, y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={onScrollHow}
          >
            See how it works
          </motion.button>
        </motion.div>

        <motion.button
          type="button"
          className="hb-scroll-cue"
          onClick={onScrollHow}
          animate={{ y: [0, 6, 0] }}
          transition={{ repeat: Infinity, duration: 2.1, ease: 'easeInOut' }}
          aria-label="Scroll down"
        >
          <ChevronsDown size={22} />
          <span>Scroll Down</span>
        </motion.button>
      </div>
    </section>
  );
}
